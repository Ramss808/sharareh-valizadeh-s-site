import { assets } from './assets.generated.js';

const MINUTE = 60_000;
const DURATION = 50 * MINUTE;
const MAX_AHEAD = 90 * 24 * 60 * MINUTE;
const samples = [
  {
    id: 'first-session', category: 'آشنایی با مشاوره', title: 'در جلسه اول مشاوره چه می‌گذرد؟',
    summary: 'چند سؤال برای آماده شدن و شناختن روند جلسه اول.',
    body: 'جلسه اول فرصتی برای آشنایی و صحبت درباره چیزی است که شما را به مشاوره رسانده است. می‌توانید با آنچه فعلاً برایتان مهم‌تر است شروع کنید.\n\nاگر از قبل سؤالی دارید، یادداشتش کنید. برای نمونه درباره محرمانگی، روند جلسات، مدت و هزینه یا شیوه تغییر نوبت بپرسید. می‌توانید با درمانگر درباره آنچه دوست دارید در طول جلسات تغییر کند گفت‌وگو کنید.'
  },
  {
    id: 'patterns-in-relationships', category: 'روابط', title: 'وقتی یک گفت‌وگو بارها تکرار می‌شود',
    summary: 'راهی برای مشاهده الگوهای تکرارشونده در گفت‌وگوهای روزمره.',
    body: 'گاهی موضوع اختلاف تغییر می‌کند اما واکنش‌ها شبیه گفت‌وگوهای قبلی است. در یک لحظه آرام، به این فکر کنید که گفت‌وگو از کجا شروع شد، چه احساسی داشتید و کدام نیاز برایتان مهم بود.\n\nهنگام صحبت از عبارتی استفاده کنید که تجربه خودتان را بیان کند. مثلاً بگویید «وقتی جوابم را نمی‌گیرم نگران می‌شوم» و مشخص کنید چه درخواستی دارید. اگر احساس امنیت نمی‌کنید، از یک فرد مطمئن یا متخصص کمک بگیرید.'
  }
];

const responseHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'SAMEORIGIN'
};

function json(data, status = 200) {
  return Response.json(data, {status, headers: {...responseHeaders, 'Cache-Control': 'no-store'}});
}

function failure(error, status = 400) {
  return json({error}, status);
}

function isAdmin(request, env) {
  const email = request.headers.get('oai-authenticated-user-email');
  return Boolean(env.ADMIN_EMAIL && request.headers.get('oai-authenticated-user-id') &&
    email?.toLowerCase() === env.ADMIN_EMAIL.trim().toLowerCase());
}

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let data = '';
  let size = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32_000) {
      await reader.cancel();
      return null;
    }
    data += decoder.decode(value, {stream:true});
  }
  try {
    const parsed = JSON.parse(data + decoder.decode());
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch { return null; }
}

function clean(value) { return typeof value === 'string' ? value.trim() : ''; }
function asciiDigits(value) { return value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15)); }
const validId = /^[a-z0-9-]{1,64}$/;

async function api(request, env, url) {
  const path = url.pathname;
  const db = env.DB;
  const method = request.method;
  if (!db) return failure('اتصال به پایگاه داده برقرار نیست.', 503);
  if (method === 'GET') {
    if (path === '/api/slots') {
      const {results} = await db.prepare(
        'SELECT starts_at FROM slots LEFT JOIN bookings ON starts_at = slot_start WHERE slot_start IS NULL AND starts_at > ? ORDER BY starts_at LIMIT 200'
      ).bind(Date.now()).all();
      return json(results);
    }
    if (path === '/api/articles') {
      const {results} = await db.prepare(
        'SELECT id, title, category, summary FROM articles WHERE published = 1 ORDER BY updated_at DESC'
      ).all();
      return json([...results, ...samples.map(({id,title,category,summary}) => ({id,title,category,summary}))]);
    }
    if (path.startsWith('/api/articles/')) {
      const id = path.split('/').at(-1);
      const article = samples.find(sample => sample.id === id) ?? await db.prepare(
        'SELECT id, title, category, summary, body FROM articles WHERE id = ? AND published = 1'
      ).bind(id).first();
      return article ? json(article) : failure('این مطلب در دسترس نیست.', 404);
    }
    if (path === '/api/admin') {
      if (!isAdmin(request, env)) return failure('دسترسی به پنل برای حساب مدیر سایت است.', 403);
      const [slots, articles] = await db.batch([
        db.prepare('SELECT starts_at, modality, name, phone, reference FROM slots LEFT JOIN bookings ON starts_at = slot_start WHERE starts_at > ? OR slot_start IS NOT NULL ORDER BY starts_at DESC').bind(Date.now()),
        db.prepare('SELECT * FROM articles ORDER BY updated_at DESC')
      ]);
      return json({slots:slots.results, articles:articles.results});
    }
    return failure('صفحه پیدا نشد.', 404);
  }
  if (method !== 'POST') return failure('روش درخواست پشتیبانی نمی‌شود.', 405);
  if (request.headers.get('Origin') !== url.origin || !request.headers.get('Content-Type')?.startsWith('application/json')) {
    return failure('درخواست معتبر نیست.', 403);
  }
  const adminRoute = path.startsWith('/api/admin/');
  if (adminRoute && !isAdmin(request, env)) return failure('دسترسی به پنل برای حساب مدیر سایت است.', 403);
  if (!adminRoute && path !== '/api/bookings') return failure('صفحه پیدا نشد.', 404);
  const body = await readBody(request);
  if (!body) return failure('اطلاعات درخواست معتبر نیست.');
  const start = body.starts_at;
  const now = Date.now();
  if (path === '/api/bookings') {
    const modality = body.modality;
    const name = clean(body.name);
    const phone = asciiDigits(clean(body.phone)).replace(/[\s()-]/g, '');
    if (!Number.isSafeInteger(start) || start <= now || !['online','in-person'].includes(modality) ||
        name.length < 2 || name.length > 100 || !/^\+?[0-9]{8,15}$/.test(phone)) {
      return failure('زمان، نوع جلسه، نام و شماره تماس را بررسی کنید.');
    }
    const reference = crypto.randomUUID();
    const result = await db.prepare(
      'INSERT INTO bookings (slot_start, reference, modality, name, phone) SELECT starts_at, ?, ?, ?, ? FROM slots WHERE starts_at = ? AND starts_at > ? ON CONFLICT(slot_start) DO NOTHING'
    ).bind(reference, modality, name, phone, start, now).run();
    return result.meta.changes === 1 ? json({reference, start, modality}, 201) :
      failure('این وقت دیگر آزاد نیست. لطفاً زمان دیگری انتخاب کنید.', 409);
  }
  if (path === '/api/admin/slots') {
    if (!Number.isSafeInteger(start) || start % MINUTE || start <= now || start > now + MAX_AHEAD) {
      return failure('یک زمان معتبر تا ۹۰ روز آینده انتخاب کنید.');
    }
    const result = await db.prepare(
      'INSERT INTO slots (starts_at) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM slots WHERE starts_at > ? AND starts_at < ?)'
    ).bind(start, start - DURATION, start + DURATION).run();
    return result.meta.changes === 1 ? json({ok:true}, 201) :
      failure('این وقت با یک جلسه ۵۰ دقیقه‌ای دیگر هم‌پوشانی دارد.', 409);
  }
  if (path === '/api/admin/slots/remove') {
    if (!Number.isSafeInteger(start)) return failure('زمان معتبر نیست.');
    const result = await db.prepare(
      'DELETE FROM slots WHERE starts_at = ? AND NOT EXISTS (SELECT 1 FROM bookings WHERE slot_start = ?)'
    ).bind(start, start).run();
    return result.meta.changes ? json({ok:true}) : failure('این زمان حذف نشد. ممکن است رزرو شده باشد.', 409);
  }
  if (path === '/api/admin/bookings/cancel') {
    if (!validId.test(clean(body.reference))) return failure('کد پیگیری معتبر نیست.');
    const result = await db.prepare('DELETE FROM bookings WHERE reference = ?').bind(body.reference).run();
    return result.meta.changes ? json({ok:true}) : failure('این رزرو در تقویم موجود نیست.', 409);
  }
  if (path === '/api/admin/articles') {
    const title = clean(body.title);
    const category = clean(body.category);
    const summary = clean(body.summary);
    const articleBody = clean(body.body);
    const id = clean(body.id) || crypto.randomUUID();
    if (!validId.test(id) || samples.some(sample => sample.id === id) || !title || title.length > 120 ||
        !category || category.length > 40 || !summary || summary.length > 350 || !articleBody || articleBody.length > 14_000) {
      return failure('عنوان، دسته، خلاصه و متن مطلب را با طول مجاز وارد کنید.');
    }
    await db.prepare(
      'INSERT INTO articles (id,title,category,summary,body,published,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,category=excluded.category,summary=excluded.summary,body=excluded.body,published=excluded.published,updated_at=excluded.updated_at'
    ).bind(id,title,category,summary,articleBody,body.published === true ? 1 : 0,now).run();
    return json({id});
  }
  return failure('صفحه پیدا نشد.', 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(request, env, url); }
      catch { return failure('در حال حاضر انجام درخواست ممکن نیست. دوباره تلاش کنید.', 500); }
    }
    const asset = assets[url.pathname];
    if (asset && Object.hasOwn(assets, url.pathname)) {
      return new Response(Uint8Array.from(atob(asset.data), char => char.charCodeAt(0)), {
        headers: {...responseHeaders, 'Content-Type':asset.type, 'Cache-Control':'public, max-age=3600'}
      });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return failure('روش درخواست پشتیبانی نمی‌شود.', 405);
    const known = ['/', '/articles', '/booking', '/manage'].includes(url.pathname) || /^\/articles\/[a-z0-9-]+$/.test(url.pathname);
    return new Response(request.method === 'HEAD' ? null : Uint8Array.from(atob(assets['/'].data), char => char.charCodeAt(0)), {
      status:known ? 200 : 404,
      headers:{...responseHeaders,'Content-Type':'text/html; charset=utf-8',
        'Content-Security-Policy':"default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'self'",
        'Cache-Control':'no-cache'}
    });
  }
};
