const minute = 60_000;
const holdLength = 15 * minute;
const gatewayHost = {live:'https://payment.zarinpal.com', sandbox:'https://sandbox.zarinpal.com'};
const smsEndpoint = 'https://rest.payamak-panel.com/api/SendSMS/SendSMS';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const authorityPattern = /^[A-Za-z0-9]{36}$/;
export const services = {
  'in-person': {label:'حضوری', minutes:45, amount:8_500_000},
  online: {label:'آنلاین', minutes:45, amount:8_000_000},
  phone: {label:'تلفنی', minutes:45, amount:8_000_000},
  'couples-in-person': {label:'زوج حضوری', minutes:60, amount:12_000_000}
};

const serviceAmounts = Object.fromEntries(Object.entries(services).map(([key, service]) => [key, service.amount]));

export function serviceFor(key) {
  return typeof key === 'string' && Object.hasOwn(services, key) ? services[key] : null;
}

const hour = 60 * minute;
const dayMs = 24 * hour;
const iranOffset = 210 * minute;
const firstStart = 8;
const lastStart = 23;
export const scheduleHorizon = 90 * dayMs;

export function isScheduledStart(start, now) {
  if (!Number.isSafeInteger(start) || start <= now || start > now + scheduleHorizon) return false;
  const iranHour = ((start + iranOffset) % dayMs) / hour;
  return Number.isInteger(iranHour) && iranHour >= firstStart && iranHour <= lastStart;
}

// Materialized starts retain any manager-set limits; other starts follow the hourly schedule.
export function scheduledSlots(now) {
  return `
    WITH RECURSIVE days(day_start) AS (
      SELECT (CAST((${now} + ${iranOffset}) / ${dayMs} AS INTEGER) * ${dayMs}) - ${iranOffset}
      UNION ALL SELECT day_start + ${dayMs} FROM days WHERE day_start + ${dayMs} <= ${now} + ${scheduleHorizon}
    ), hours(hour_of_day) AS (
      VALUES (${firstStart}) UNION ALL SELECT hour_of_day + 1 FROM hours WHERE hour_of_day < ${lastStart}
    ), candidates AS (
      SELECT days.day_start + hours.hour_of_day * ${hour} AS starts_at FROM days CROSS JOIN hours
    ), planned_slots AS (
      SELECT c.starts_at, COALESCE(configured.length_minutes, 60) AS length_minutes
      FROM candidates AS c LEFT JOIN slots AS configured ON configured.starts_at = c.starts_at
      WHERE c.starts_at > ${now} AND c.starts_at <= ${now} + ${scheduleHorizon}
    )`;
}

// Keep the service length for the receipt, but reserve the full hour on the calendar.
export function availableSlot(duration, now, paymentId = 'NULL') {
  return `
    s.length_minutes >= ${duration}
    AND NOT EXISTS (SELECT 1 FROM closed_slots AS closed WHERE closed.starts_at = s.starts_at)
    AND NOT EXISTS (
      SELECT 1 FROM bookings AS b WHERE
        b.slot_start > s.starts_at - ${hour} AND b.slot_start < s.starts_at + ${hour}
    )
    AND NOT EXISTS (
      SELECT 1 FROM payments AS active WHERE active.state IN ('creating','pending') AND active.hold_until > ${now}
        AND active.id IS NOT ${paymentId}
        AND active.starts_at > s.starts_at - ${hour} AND active.starts_at < s.starts_at + ${hour}
    )`;
}
const appointmentDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  timeZone:'Asia/Tehran', dateStyle:'long', timeStyle:'short'
});
const digits = value => String(value ?? '').replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15));

export function iranMobile(value) {
  const clean = digits(value).trim().replace(/[\s()-]/g,'').replace(/^(?:\+98|0098|98)(?=9)/,'0');
  return /^09[0-9]{9}$/.test(clean) ? clean : null;
}

const sharedSmsEndpoint = 'https://console.melipayamak.com/api/send/shared/';

function sharedSmsConfig(env) {
  const apiKey = env.MELI_CONSOLE_API_KEY?.trim() ?? '';
  const bodyId = env.MELI_BOOKING_BODY_ID?.trim() ?? '';
  if (!/^[a-zA-Z0-9_-]+$/.test(apiKey) || !/^[1-9][0-9]*$/.test(bodyId) ||
      !Number.isSafeInteger(Number(bodyId))) return null;
  return {apiKey, bodyId:Number(bodyId)};
}

function smsReady(env) {
  if (!iranMobile(env.MANAGER_SMS_PHONE)) return false;
  if (env.MELI_CONSOLE_API_KEY !== undefined || env.MELI_BOOKING_BODY_ID !== undefined) {
    return Boolean(sharedSmsConfig(env));
  }
  return Boolean(env.MELI_WEB_USERNAME && env.MELI_WEB_PASSWORD && /^[0-9]{4,24}$/.test(env.MELI_SMS_FROM ?? ''));
}

export function checkoutConfig(env, pathOrigin, isOwner, noPayment = false) {
  const mode = env.ZARINPAL_MODE;
  const liveReady = mode === 'live' && env.BOOKING_LIVE === 'true' && env.SITE_ORIGIN === pathOrigin && smsReady(env);
  const sandboxReady = mode === 'sandbox' && isOwner;
  const enabled = noPayment || Boolean((liveReady || sandboxReady) && uuid.test(env.ZARINPAL_MERCHANT_ID ?? ''));
  return {enabled, noPayment, sandbox:mode === 'sandbox', services, amounts:enabled && !noPayment ? serviceAmounts : null};
}

class GatewayError extends Error {
  constructor(diagnostic) {
    super('Zarinpal request failed');
    this.diagnostic = diagnostic;
  }
}

async function gatewayCall(mode, action, body) {
  const host = gatewayHost[mode];
  let response;
  try {
    response = await fetch(host + '/pg/v4/payment/' + action + '.json', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(10_000),
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify(body)
    });
  } catch (error) {
    const code = error?.cause?.code;
    if (error?.name === 'TimeoutError' || code === 'ETIMEDOUT' || code === 'UND_ERR_CONNECT_TIMEOUT') {
      throw new GatewayError('ZP-TIMEOUT');
    }
    if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') throw new GatewayError('ZP-DNS');
    throw new GatewayError('ZP-CONNECTION');
  }

  const result = await response.json().catch(() => null);
  const providerCode = result?.errors?.code ?? result?.data?.code;
  if (/^-[0-9]{1,4}$/.test(String(providerCode))) throw new GatewayError('ZP' + providerCode);
  if (!response.ok) throw new GatewayError('ZP-HTTP-' + response.status);
  if (!result?.data) throw new GatewayError('ZP-RESPONSE');
  return result.data;
}

export async function beginCheckout(env, url, isOwner, body, noPayment = false) {
  const config = checkoutConfig(env, url.origin, isOwner, noPayment);
  if (!config.enabled) return {status:503,error:'نوبت‌گیری پس از راه‌اندازی پرداخت فعال می‌شود.'};
  const {starts_at, modality} = body;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = iranMobile(body.phone);
  const service = serviceFor(modality);
  const now = Date.now();
  if (!isScheduledStart(starts_at, now) || !service ||
      !phone || name.length < 2 || name.length > 100) {
    return {status:400,error:'زمان، نوع جلسه، نام و شماره همراه ایرانی را بررسی کنید.'};
  }

  const {amount, minutes} = service;
  const id = crypto.randomUUID();
  const mode = env.ZARINPAL_MODE;
  const db = env.DB;
  const ensureSlot = db.prepare(`
    INSERT INTO slots (starts_at,length_minutes)
    SELECT ?1,60 WHERE NOT EXISTS (SELECT 1 FROM closed_slots WHERE starts_at = ?1)
    ON CONFLICT(starts_at) DO NOTHING
  `).bind(starts_at);
  const unavailable = {status:409,error:'این وقت دیگر آزاد نیست. زمان دیگری انتخاب کنید.'};
  if (noPayment) {
    const [, booking] = await db.batch([
      ensureSlot,
      db.prepare(`
        INSERT INTO bookings (slot_start,reference,modality,name,phone,duration_minutes,is_test)
        SELECT s.starts_at,?1,?2,?3,?4,?5,1 FROM slots AS s
        WHERE s.starts_at = ?6 AND s.starts_at > ?7 AND ${availableSlot('?5', '?7')}
      `).bind(id, modality, name, phone, minutes, starts_at, now),
    ]);
    return booking.meta.changes ? {status:201, reference:id} : unavailable;
  }
  const [, held] = await db.batch([
    ensureSlot,
    db.prepare(`
    INSERT INTO payments (id,starts_at,modality,name,phone,amount_rial,mode,state,created_at,hold_until,duration_minutes)
    SELECT ?1,s.starts_at,?2,?3,?4,?5,?6,'creating',?7,?8,?9 FROM slots AS s
    WHERE s.starts_at = ?10 AND s.starts_at > ?7 AND ${availableSlot('?9', '?7')}
  `).bind(id, modality, name, phone, amount, mode, now, Math.min(now + holdLength, starts_at),
    minutes, starts_at)
  ]);
  if (!held.meta.changes) return unavailable;

  const callback = new URL(body.locale === 'en' ? '/en/booking/return' : '/booking/return', url.origin);
  callback.searchParams.set('ref',id);
  try {
    const data = await gatewayCall(mode, 'request', {
      merchant_id:env.ZARINPAL_MERCHANT_ID, amount, currency:'IRR',
      description:'پرداخت نوبت • ' + id, callback_url:callback.href
    });
    if (Number(data.code) !== 100 || !authorityPattern.test(data.authority ?? '')) throw new GatewayError('ZP-RESPONSE');
    const changed = await db.prepare("UPDATE payments SET authority = ?, state = 'pending' WHERE id = ? AND state = 'creating' AND hold_until > ?")
      .bind(data.authority, id, Date.now()).run();
    if (!changed.meta.changes) throw new GatewayError('ZP-HOLD');
    return {status:201, redirect:gatewayHost[mode] + '/pg/StartPay/' + data.authority};
  } catch (error) {
    await db.prepare("UPDATE payments SET state = 'failed' WHERE id = ? AND state = 'creating'").bind(id).run();
    const diagnostic = error instanceof GatewayError ? error.diagnostic : 'ZP-INTERNAL';
    console.warn('Checkout request failed', diagnostic);
    const message = diagnostic === 'ZP-HOLD'
      ? 'مهلت رزرو تمام شد. دوباره زمان نوبت را انتخاب کنید.'
      : 'شروع پرداخت ممکن نشد. اگر مشکل تکرار شد، کد خطا را به پشتیبانی بدهید.';
    return {status:diagnostic === 'ZP-HOLD' ? 409 : 502,error:message + ' (' + diagnostic + ')'};
  }
}

async function sendSharedSms(config, target, args) {
  const response = await fetch(sharedSmsEndpoint + encodeURIComponent(config.apiKey), {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(10_000),
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({bodyId:config.bodyId, to:target, args})
  });
  if (!response.ok) return {state:'uncertain'};
  const data = await response.json();
  const receipt = String(data?.recId ?? '');
  if (/^[1-9][0-9]*$/.test(receipt)) return {state:'submitted', providerRef:receipt};
  return {state:/^(?:0|-[0-9]+)$/.test(receipt) ? 'failed' : 'uncertain'};
}

async function sendSms(env, row) {
  if (!smsReady(env)) return {state:'failed'};
  const target = row.recipient === 'customer' ? row.phone : iranMobile(env.MANAGER_SMS_PHONE);
  const date = appointmentDate.format(row.starts_at);
  const text = (row.recipient === 'customer' ? 'نوبت شما با شراره ولی زاده قطعی شد.' : 'نوبت جدید قطعی شد.') +
    '\n' + services[row.modality].label + '، ' + row.duration_minutes + ' دقیقه، ' + date + '\nکد پیگیری: ' + row.booking_ref;
  try {
    const shared = sharedSmsConfig(env);
    if (shared) return await sendSharedSms(shared, target, [date, row.booking_ref]);
    const response = await fetch(smsEndpoint, {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(10_000),
      body:new URLSearchParams({
        username:env.MELI_WEB_USERNAME, password:env.MELI_WEB_PASSWORD, to:target,
        from:env.MELI_SMS_FROM, text, isFlash:'false'
      })
    });
    if (!response.ok) return {state:'uncertain'};
    const data = await response.json();
    if (Number(data.RetStatus) === 1 && /^[0-9]+$/.test(String(data.Value))) {
      return {state:'submitted', providerRef:String(data.Value)};
    }
    return {state:Number.isInteger(Number(data.RetStatus)) && Number(data.RetStatus) !== 1 ? 'failed' : 'uncertain'};
  } catch { return {state:'uncertain'}; }
}

export async function dispatchBookingSms(env, paymentId, retry = false) {
  const db = env.DB;
  const {results} = await db.prepare(`
    SELECT s.booking_ref,s.recipient,b.slot_start AS starts_at,b.modality,b.phone,b.duration_minutes
    FROM booking_sms AS s JOIN bookings AS b ON b.reference = s.booking_ref
    WHERE s.booking_ref = ? AND s.state IN ('queued', ?)
  `).bind(paymentId, retry ? 'failed' : 'queued').all();
  await Promise.all(results.map(async row => {
    const claimed = await db.prepare(`
      UPDATE booking_sms SET state = 'sending', updated_at = ?
      WHERE booking_ref = ? AND recipient = ? AND state IN ('queued', ?)
    `).bind(Date.now(), paymentId, row.recipient, retry ? 'failed' : 'queued').run();
    if (!claimed.meta.changes) return;
    const result = await sendSms(env, row);
    await db.prepare("UPDATE booking_sms SET state = ?, provider_ref = ?, updated_at = ? WHERE booking_ref = ? AND recipient = ? AND state = 'sending'")
      .bind(result.state, result.providerRef ?? null, Date.now(), paymentId, row.recipient).run();
  }));
}

export async function completeCheckout(env, url, ctx) {
  const id = url.searchParams.get('ref');
  const authority = url.searchParams.get('Authority');
  if (!uuid.test(id ?? '') || !authorityPattern.test(authority ?? '')) return {state:'invalid'};
  const db = env.DB;
  const payment = await db.prepare('SELECT * FROM payments WHERE id = ? AND authority = ?').bind(id, authority).first();
  if (!payment || !['pending','paid','review'].includes(payment.state)) return {state:'invalid'};
  if (payment.state === 'paid') {
    if (payment.mode === 'live') ctx.waitUntil(dispatchBookingSms(env, id));
    return confirmedAppointment(payment);
  }
  if (payment.state === 'review') return {state:'review', id};
  if (url.searchParams.get('Status') !== 'OK') return {state:'cancelled'};

  return verifyPayment(env, payment, ctx);
}

export async function reconcilePayment(env, id, ctx) {
  if (!uuid.test(id ?? '')) return {state:'invalid'};
  const payment = await env.DB.prepare("SELECT * FROM payments WHERE id = ? AND state = 'pending'").bind(id).first();
  return payment ? verifyPayment(env, payment, ctx) : {state:'invalid'};
}

function confirmedAppointment(payment) {
  return {state:'paid', id:payment.id, mode:payment.mode,
    startsAt:payment.starts_at, modality:payment.modality, duration:payment.duration_minutes};
}

async function verifyPayment(env, payment, ctx) {
  const {id,authority} = payment;
  const db = env.DB;
  let gatewayRef;
  try {
    const data = await gatewayCall(payment.mode, 'verify', {
      merchant_id:env.ZARINPAL_MERCHANT_ID, amount:payment.amount_rial, authority
    });
    if (![100,101].includes(Number(data.code)) || !/^[0-9]+$/.test(String(data.ref_id ?? ''))) return {state:'pending'};
    gatewayRef = String(data.ref_id);
  } catch { return {state:'pending'}; }

  const now = Date.now();
  const statements = [
    db.prepare(`
      INSERT INTO bookings (slot_start,reference,modality,name,phone,duration_minutes)
      SELECT p.starts_at,p.id,p.modality,p.name,p.phone,p.duration_minutes FROM payments AS p
      JOIN slots AS s ON s.starts_at = p.starts_at
      WHERE p.id = ?1 AND p.state = 'pending' AND p.hold_until > ?2 AND p.starts_at > ?2
        AND ${availableSlot('p.duration_minutes', '?2', 'p.id')}
      ON CONFLICT(slot_start) DO NOTHING
    `).bind(id, now),
    db.prepare(`
      UPDATE payments SET state = CASE
        WHEN EXISTS (SELECT 1 FROM bookings WHERE reference = payments.id) THEN 'paid'
        ELSE 'review' END, gateway_ref = ?
      WHERE id = ? AND state = 'pending'
    `).bind(gatewayRef, id),
  ];
  if (payment.mode === 'live') {
    for (const recipient of ['customer','manager']) {
      statements.push(db.prepare(`
        INSERT INTO booking_sms (booking_ref,recipient,state,updated_at)
        SELECT id,?,'queued',? FROM payments WHERE id = ? AND state = 'paid'
        ON CONFLICT(booking_ref,recipient) DO NOTHING
      `).bind(recipient,now,id));
    }
  }
  const results = await db.batch([...statements, db.prepare('SELECT state FROM payments WHERE id = ?').bind(id)]);
  const state = results.at(-1).results[0].state;
  if (state === 'paid' && payment.mode === 'live') ctx.waitUntil(dispatchBookingSms(env, id));
  return state === 'paid' ? confirmedAppointment(payment) : {state,id};
}
