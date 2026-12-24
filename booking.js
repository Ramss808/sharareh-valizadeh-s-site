const minute = 60_000;
export const services = {
  'in-person': {label:'حضوری', minutes:45, amount:8_500_000},
  online: {label:'آنلاین', minutes:45, amount:8_000_000},
  phone: {label:'تلفنی', minutes:45, amount:8_000_000},
  'couples-in-person': {label:'زوج حضوری', minutes:60, amount:12_000_000}
};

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

// Every session occupies its entire start hour.
export function availableSlot(duration) {
  return `
    s.length_minutes >= ${duration}
    AND NOT EXISTS (SELECT 1 FROM closed_slots AS closed WHERE closed.starts_at = s.starts_at)
    AND NOT EXISTS (
      SELECT 1 FROM bookings AS b WHERE
        b.slot_start > s.starts_at - ${hour} AND b.slot_start < s.starts_at + ${hour}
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


function sharedSmsConfig(env, recipient) {
  const apiKey = env.MELI_CONSOLE_API_KEY?.trim() ?? '';
  const customerId = env.MELI_BOOKING_BODY_ID?.trim();
  const staffId = env.MELI_STAFF_BODY_ID?.trim() || customerId;
  const managerId = env.MELI_MANAGER_BODY_ID?.trim();
  const includeContact = recipient === 'manager' && Boolean(managerId);
  if (includeContact && (managerId === customerId || managerId === staffId)) return null;
  const bodyId = includeContact ? managerId : recipient === 'customer' ? customerId : staffId;
  if (!bodyId) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(apiKey) || !/^[1-9][0-9]*$/.test(bodyId) ||
      !Number.isSafeInteger(Number(bodyId))) return null;
  return {apiKey, bodyId:Number(bodyId), includeContact};
}


function staffNumbers(env) {
  return {
    manager:iranMobile(env.MANAGER_SMS_PHONE),
    counselor:iranMobile(env.COUNSELOR_SMS_PHONE)
  };
}

export function bookingWarnings(env) {
  const issues = [];
  if (!sharedSmsConfig(env, 'customer')) issues.push('کلید ملی‌پیامک و الگوی جدید ثبت درخواست را بررسی کنید.');
  if (!env.MELI_MANAGER_BODY_ID?.trim()) issues.push('برای دریافت نام و تلفن مراجع در پیامک مدیر، MELI_MANAGER_BODY_ID را تنظیم کنید.');
  else if (!sharedSmsConfig(env, 'manager')) issues.push('کد الگوی اختصاصی مدیر و کلید ملی‌پیامک را بررسی کنید.');
  if (!sharedSmsConfig(env, 'counselor') && env.MELI_STAFF_BODY_ID) issues.push('شناسه الگوی کارکنان را بررسی کنید.');
  const {manager,counselor} = staffNumbers(env);
  if (!manager) issues.push('شماره مدیر را تنظیم کنید.');
  if (!counselor) issues.push('شماره مشاور را تنظیم کنید.');
  if (manager && counselor === manager) issues.push('مدیر و مشاور یک شماره دارند و یک پیامک دریافت می‌کنند.');
  return issues;
}

export async function reserveAppointment(env, body, ctx, manual=false) {
  const {starts_at, modality} = body;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = iranMobile(body.phone);
  const service = serviceFor(modality);
  const now = Date.now();
  if (!isScheduledStart(starts_at, now) || !service ||
      !phone || name.length < 2 || name.length > 100) {
    return {status:400,error:'زمان، نوع جلسه، نام و شماره همراه ایرانی را بررسی کنید.'};
  }

  const coordination=manual && typeof body.coordination==='string' ? body.coordination.trim() : '';
  if(coordination.length>300) return {status:400,error:'یادداشت بیش از ۳۰۰ نویسه است.'};
  const {minutes} = service;
  const id = crypto.randomUUID();
  const db = env.DB;
  const ensureSlot = db.prepare(`
    INSERT INTO slots (starts_at,length_minutes)
    SELECT ?1,60 WHERE NOT EXISTS (SELECT 1 FROM closed_slots WHERE starts_at = ?1)
    ON CONFLICT(starts_at) DO NOTHING
  `).bind(starts_at);
  const unavailable = {status:409,error:'این وقت دیگر آزاد نیست. زمان دیگری انتخاب کنید.'};
  const recipients = ['customer','manager'];
  const {manager,counselor} = staffNumbers(env);
  if (!manager || manager !== counselor) recipients.push('counselor');
  const notifications = recipients.map(recipient => db.prepare(`
    INSERT INTO booking_notifications (booking_ref,recipient,state,updated_at)
    SELECT reference, ?, 'queued', ? FROM bookings WHERE reference = ?
  `).bind(recipient, now, id));
  // Check inside the same transaction so parallel requests cannot flood a phone.
  const recent = db.prepare('SELECT count(*) AS total FROM bookings WHERE phone = ? AND reserved_at > ?')
    .bind(phone, now - 10 * minute);
  const [, booking, counts] = await db.batch([
    ensureSlot,
    db.prepare(`
      INSERT INTO bookings (slot_start,reference,modality,name,phone,duration_minutes,reserved_at,manual,coordination)
      SELECT s.starts_at,?1,?2,?3,?4,?5,?7,?9,?10 FROM slots AS s
      WHERE s.starts_at = ?6 AND s.starts_at > ?7 AND ${availableSlot('?5')}
        AND (?9=1 OR (SELECT count(*) FROM bookings WHERE phone = ?4 AND reserved_at > ?8) < 3)
    `).bind(id, modality, name, phone, minutes, starts_at, now, now - 10 * minute, manual?1:0, coordination),
    recent,
    ...notifications
  ]);
  if (!manual && !booking.meta.changes && counts.results[0].total >= 3) {
    return {status:429,error:'تعداد درخواست‌ها زیاد است. ده دقیقه دیگر دوباره تلاش کنید.'};
  }
  if (!booking.meta.changes) return unavailable;
  ctx.waitUntil(dispatchBookingSms(env, id));
  return {status:201, reference:id};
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
  const config = sharedSmsConfig(env, row.recipient);
  const target = row.recipient === 'customer' ? row.phone : staffNumbers(env)[row.recipient];
  if (!config || !target) return {state:'failed'};
  try {
    const when = appointmentDate.format(row.starts_at);
    const args = config.includeContact
      ? [row.name.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\s]+/gu, ' ').trim(), row.phone, when]
      : [when, row.booking_ref];
    return await sendSharedSms(config, target, args);
  } catch {
    return {state:'uncertain'};
  }
}

export async function dispatchBookingSms(env, reference, retry = false) {
  const db = env.DB;
  const {results} = await db.prepare(`
    SELECT s.booking_ref,s.recipient,b.slot_start AS starts_at,b.phone,b.name
    FROM booking_notifications AS s JOIN bookings AS b ON b.reference = s.booking_ref
    WHERE s.booking_ref = ? AND s.state IN ('queued', ?)
  `).bind(reference, retry ? 'failed' : 'queued').all();
  await Promise.all(results.map(async row => {
    const claimed = await db.prepare(`
      UPDATE booking_notifications SET state = 'sending', updated_at = ?
      WHERE booking_ref = ? AND recipient = ? AND state IN ('queued', ?)
    `).bind(Date.now(), reference, row.recipient, retry ? 'failed' : 'queued').run();
    if (!claimed.meta.changes) return;
    const result = await sendSms(env, row);
    await db.prepare("UPDATE booking_notifications SET state = ?, provider_ref = ?, updated_at = ? WHERE booking_ref = ? AND recipient = ? AND state = 'sending'")
      .bind(result.state, result.providerRef ?? null, Date.now(), reference, row.recipient).run();
  }));
}
