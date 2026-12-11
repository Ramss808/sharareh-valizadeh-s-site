import { standaloneAdmin } from './access.js';
import { beginCheckout, checkoutConfig, completeCheckout, dispatchBookingSms, reconcilePayment, availableSlot, serviceFor, isScheduledStart, scheduledSlots } from './checkout.js';
import { assets } from './assets.generated.js';

const MINUTE = 60_000;
const receiptDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {timeZone:'Asia/Tehran', dateStyle:'full', timeStyle:'short'});
const receiptNumber = new Intl.NumberFormat('fa-IR');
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

async function adminIdentity(request, env) {
  if (env.ADMIN_IDENTITY_PROVIDER === 'cloudflare-access') return standaloneAdmin(request, env);
  const email = request.headers.get('oai-authenticated-user-email');
  return env.ADMIN_EMAIL && email?.toLowerCase() === env.ADMIN_EMAIL.trim().toLowerCase() ?
    request.headers.get('oai-authenticated-user-id') : null;
}

const sessionName = '__Host-vali-admin';
const sessionAge = 8 * 60 * 60;
const encoder = new TextEncoder();
const toHex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');

async function passwordDigest(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return toHex(await crypto.subtle.deriveBits({
    name:'PBKDF2', hash:'SHA-256', iterations:100_000, salt:encoder.encode(salt)
  }, key, 256));
}

function equalDigests(first, second) {
  if (first.length !== second.length) return false;
  let different = 0;
  for (let i = 0; i < first.length; i++) different |= first.charCodeAt(i) ^ second.charCodeAt(i);
  return different === 0;
}

async function tokenDigest(token) {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(token)));
}

function sessionToken(request) {
  const cookie = (request.headers.get('Cookie') ?? '').split('; ').find(item => item.startsWith(sessionName + '='));
  const token = cookie?.slice(sessionName.length + 1);
  return /^[a-f0-9]{64}$/.test(token ?? '') ? token : null;
}

async function isAdmin(request, env) {
  const identity = await adminIdentity(request, env);
  const token = sessionToken(request);
  return Boolean(identity && token && await env.DB.prepare(
    'SELECT 1 FROM admin_sessions WHERE token_digest = ? AND identity = ? AND expires_at > ?'
  ).bind(await tokenDigest(token), identity, Date.now()).first());
}

function sessionResponse(token, age) {
  const response = json({ok:true});
  response.headers.append('Set-Cookie', sessionName + '=' + token + '; Path=/; Max-Age=' + age + '; HttpOnly; Secure; SameSite=Strict');
  return response;
}

async function adminSession(request, env, action, password) {
  const identity = await adminIdentity(request, env);
  if (!identity) return failure('ابتدا با حساب کاربری مدیر سایت وارد شوید.', 403);
  const db = env.DB;
  const now = Date.now();
  if (action === 'logout') {
    const token = sessionToken(request);
    if (token) await db.prepare('DELETE FROM admin_sessions WHERE token_digest = ? AND identity = ?')
      .bind(await tokenDigest(token), identity).run();
    return sessionResponse('', 0);
  }
  if (typeof password !== 'string' || password.length < 14 || password.length > 128) {
    return failure('رمز باید بین ۱۴ تا ۱۲۸ نویسه باشد.');
  }
  const attempt = await db.prepare(
    'INSERT INTO admin_login_limits (id,attempts,until_at) VALUES (1,1,?) ON CONFLICT(id) DO UPDATE SET attempts = CASE WHEN until_at <= ? THEN 1 ELSE attempts + 1 END, until_at = CASE WHEN until_at <= ? THEN excluded.until_at ELSE until_at END WHERE until_at <= ? OR attempts < 8 RETURNING attempts'
  ).bind(now + 15 * MINUTE, now, now, now).first();
  if (!attempt) return failure('تعداد تلاش‌ها زیاد است. تا ۱۵ دقیقه دیگر دوباره تلاش کنید.', 429);
  const stored = await db.prepare('SELECT salt,digest FROM admin_password WHERE id = 1').first();
  if (action === 'setup') {
    if (stored) return failure('رمز مدیر قبلاً تعیین شده است.', 409);
    const salt = toHex(crypto.getRandomValues(new Uint8Array(24)));
    const digest = await passwordDigest(password, salt);
    const result = await db.prepare('INSERT INTO admin_password (id,salt,digest) VALUES (1,?,?) ON CONFLICT(id) DO NOTHING')
      .bind(salt, digest).run();
    if (!result.meta.changes) return failure('رمز مدیر قبلاً تعیین شده است.', 409);
  } else {
    if (!stored || !equalDigests(await passwordDigest(password, stored.salt), stored.digest)) {
      return failure('رمز پنل درست نیست.', 401);
    }
  }
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  await db.batch([
    db.prepare('DELETE FROM admin_login_limits WHERE id = 1'),
    db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(now),
    db.prepare('INSERT INTO admin_sessions (token_digest, identity, expires_at) VALUES (?,?,?)')
      .bind(await tokenDigest(token), identity, now + sessionAge * 1000)
  ]);
  return sessionResponse(token, sessionAge);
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
const validId = /^[a-z0-9-]{1,64}$/;

const htmlEscape = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[char]);

async function publishedArticles(db) {
  const {results} = await db.prepare(
    'SELECT id, title, category, summary, updated_at FROM articles WHERE published = 1 ORDER BY updated_at DESC'
  ).all();
  return [...results, ...samples.map(({id,title,category,summary}) => ({id,title,category,summary}))];
}

async function publishedArticle(db, id) {
  return samples.find(sample => sample.id === id) ?? await db.prepare(
    'SELECT id, title, category, summary, body, updated_at FROM articles WHERE id = ? AND published = 1'
  ).bind(id).first();
}

const publicPages = ['/', '/booking', '/articles'];
const siteName = 'شراره ولی زاده';
const homeTitle = siteName + ' | مشاوره روان‌شناسی حضوری، آنلاین و تلفنی';
const homeDescription = 'معرفی شراره ولی زاده، مطالب روان‌شناسی و دریافت نوبت مشاوره روان‌شناسی حضوری، آنلاین و تلفنی.';
const decodeAsset = asset => Uint8Array.from(atob(asset.data), char => char.charCodeAt(0));
const shell = new TextDecoder().decode(decodeAsset(assets['/']));

function canonicalOrigin(env) {
  try {
    const url = new URL(env.SITE_ORIGIN);
    return url.protocol === 'https:' && url.href === url.origin + '/' ? url.origin : null;
  } catch { return null; }
}

function pageHtml({title, description, main, origin, path, indexable, article, contactEmail, contactTelegram}) {
  const meta = [
    '<meta name="robots" content="' + (indexable ? 'index,follow' : 'noindex,nofollow') + '">',
    '<meta property="og:locale" content="fa_IR">',
    '<meta property="og:type" content="' + (article ? 'article' : 'website') + '">',
    '<meta property="og:site_name" content="' + htmlEscape(siteName) + '">',
    '<meta property="og:title" content="' + htmlEscape(title) + '">',
    '<meta property="og:description" content="' + htmlEscape(description) + '">'
  ];
  if (origin && indexable) {
    const canonical = htmlEscape(origin + path);
    meta.push('<link rel="canonical" href="' + canonical + '">', '<meta property="og:url" content="' + canonical + '">');
    const portrait = assets['/sharareh-vali-zadeh.jpg'] ? origin + '/sharareh-vali-zadeh.jpg' : null;
    if (portrait) meta.push('<meta property="og:image" content="' + htmlEscape(portrait) + '">');
    const person = {'@type':'Person', '@id':origin + '/#sharareh', name:siteName, url:origin + '/', jobTitle:'روان‌شناس'};
    if (portrait) person.image = portrait;
    const structured = [{'@type':'WebSite', '@id':origin + '/#website', name:siteName, url:origin + '/', inLanguage:'fa-IR'}, person];
    if (article) {
      const record = {'@type':'Article', headline:article.title, description:article.summary,
        inLanguage:'fa-IR', mainEntityOfPage:origin + path, publisher:{'@id':person['@id']}};
      if (article.updated_at) record.dateModified = new Date(article.updated_at).toISOString();
      structured.push(record);
    }
    meta.push('<script type="application/ld+json">' + JSON.stringify({'@context':'https://schema.org','@graph':structured})
      .replace(/</g, '\\u003c') + '</script>');
  }
  const doc = shell.replace(/<title>.*?<\/title>/, () => '<title>' + htmlEscape(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="' + htmlEscape(description) + '">')
    .replace('<!-- page-metadata -->', () => meta.join('\n'));
  const channels = [];
  if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(contactEmail ?? '')) {
    const email = htmlEscape(contactEmail);
    channels.push('<li><a href="mailto:' + email + '"><strong>ایمیل</strong><bdi dir="ltr">' + email + '</bdi></a></li>');
  }
  if (/^[a-z][a-z0-9_]{3,30}[a-z0-9]$/i.test(contactTelegram ?? '')) {
    channels.push('<li><a href="https://t.me/' + contactTelegram + '"><strong>تلگرام</strong><span>ارسال پیام</span></a></li>');
  }
  const withContacts = doc.replace('<!-- additional-contact-channels -->', () => channels.join(''));
  return main ? withContacts.replace(/<main id="main">[\s\S]*?<\/main>/, () => '<main id="main">' + main + '</main>') : withContacts;
}

async function renderPage(request, env, url, ctx) {
  const path = url.pathname;
  const origin = canonicalOrigin(env);
  const allowIndex = origin && env.SEO_PUBLIC === 'true';
  let title = homeTitle;
  let description = homeDescription;
  let main = '';
  let article;
  let status = publicPages.includes(path) || path === '/manage' ? 200 : 404;
  if (path === '/booking' || path === '/manage') {
    const heading = path === '/booking' ? 'گرفتن نوبت مشاوره' : 'پنل مدیریت';
    title = heading + ' | ' + siteName;
    description = path === '/booking' ? 'تقویم شمسی نوبت‌های مشاوره روان‌شناسی حضوری، آنلاین و تلفنی با شراره ولی زاده.' : 'پنل مدیریت سایت شراره ولی زاده.';
    main = '<section class="wrap page"><h1>' + heading + '</h1><p>' + description + '</p></section>';
  } else if (path === '/booking/return') {
    status = 200;
    title = 'نتیجه پرداخت | ' + siteName;
    description = 'وضعیت پرداخت و نوبت مشاوره.';
    const result = request.method === 'HEAD' ? {state:'invalid'} : await completeCheckout(env, url, ctx);
    const messages = {
      paid:result.mode === 'sandbox' ? 'پرداخت آزمایشی تأیید شد و نوبت آزمایشی ثبت شد.' : 'پرداخت تأیید شد و نوبت شما قطعی است.',
      review:'پرداخت تأیید شد اما وقت قطعی نشد. کد زیر را برای پیگیری نگه دارید.',
      pending:'تأیید پرداخت هنوز انجام نشده است. اگر پرداخت کرده‌اید، همین صفحه را دوباره بررسی کنید.',
      cancelled:'پرداخت تکمیل نشد. وقت پس از پایان مهلت پرداخت دوباره آزاد می‌شود.',
      invalid:'درخواست پرداخت پیدا نشد.'
    };
    const reference = result.id ? '<p>کد پیگیری <bdi dir="ltr">' + htmlEscape(result.id) + '</bdi></p>' : '';
    const appointment = result.state === 'paid' ? '<p class="notice"><strong>' + htmlEscape(receiptDate.format(result.startsAt)) +
      '</strong><br>' + htmlEscape(serviceFor(result.modality).label + ' · ' + receiptNumber.format(result.duration) + ' دقیقه') + '</p>' : '';
    main = '<section class="wrap page"><h1>نتیجه پرداخت</h1><p>' + messages[result.state] + '</p>' + appointment + reference +
      (result.state === 'pending' ? '<p><a class="quiet" href="' + htmlEscape(url.pathname + url.search) + '">بررسی دوباره پرداخت</a></p>' : '') +
      '<a class="quiet" href="/booking">بازگشت به تقویم</a></section>';
  } else if (path === '/articles') {
    title = 'مطالب روان‌شناسی | ' + siteName;
    description = 'مطالب آموزشی درباره مشاوره، احساسات و رابطه‌ها.';
    const articles = await publishedArticles(env.DB);
    main = '<section class="wrap page" data-rendered="true"><h1>مطالب روان‌شناسی</h1><p>' + description + '</p><div class="cards">' +
      articles.map(post => '<article class="card"><p class="eyebrow">' + htmlEscape(post.category) + '</p><h2 class="article-title">' +
        htmlEscape(post.title) + '</h2><p>' + htmlEscape(post.summary) + '</p><a class="quiet" href="/articles/' +
        encodeURIComponent(post.id) + '">خواندن مطلب</a></article>').join('') + '</div></section>';
  } else if (/^\/articles\/[a-z0-9-]+$/.test(path)) {
    article = await publishedArticle(env.DB, path.split('/').at(-1));
    if (article) {
      status = 200;
      title = article.title + ' | ' + siteName;
      description = article.summary;
      main = '<section class="wrap page" data-rendered="true"><h1>' + htmlEscape(article.title) +
        '</h1><article class="post"><a class="quiet" href="/articles">همه مطالب</a><p class="eyebrow">' +
        htmlEscape(article.category) + '</p><p class="lead">' + htmlEscape(article.summary) + '</p><p class="body">' +
        htmlEscape(article.body) + '</p></article></section>';
    }
  }
  if (status === 404) {
    title = 'صفحه پیدا نشد | ' + siteName;
    description = 'نشانی در سایت پیدا نشد.';
    main = '<section class="wrap page" data-rendered="true"><h1>صفحه پیدا نشد</h1><a class="quiet" href="/">صفحه اصلی</a></section>';
  }
  const indexable = allowIndex && status === 200 && path !== '/manage' && path !== '/booking/return';
  return new Response(request.method === 'HEAD' ? null : pageHtml({title,description,main,origin,path,indexable,article,
      contactEmail:env.PUBLIC_CONTACT_EMAIL ?? 'sharareh.valizadeh3782@gmail.com',contactTelegram:env.PUBLIC_CONTACT_TELEGRAM}), {
    status,
    headers:{...responseHeaders,'Content-Type':'text/html; charset=utf-8',
      'Content-Security-Policy':"default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'self'",
      'Cache-Control':path === '/booking/return' ? 'no-store' : 'no-cache', 'X-Robots-Tag':indexable ? 'index, follow' : 'noindex, nofollow'}
  });
}

async function crawlerFile(env, path) {
  const origin = canonicalOrigin(env);
  const enabled = origin && env.SEO_PUBLIC === 'true';
  if (path === '/robots.txt') {
    return new Response(enabled ?
      'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ' + origin + '/sitemap.xml\n' :
      'User-agent: *\nDisallow: /\n', {headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
  if (!enabled) return new Response('Not found', {status:404});
  const locations = [
    ...publicPages.map(page => ({path:page})),
    ...(await publishedArticles(env.DB)).map(post => ({path:'/articles/' + encodeURIComponent(post.id), updated:post.updated_at}))
  ];
  const xml = locations.map(entry => '<url><loc>' + htmlEscape(origin + entry.path) + '</loc>' +
    (entry.updated ? '<lastmod>' + new Date(entry.updated).toISOString() + '</lastmod>' : '') + '</url>').join('');
  return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + xml + '</urlset>',
    {headers:{'Content-Type':'application/xml; charset=utf-8'}});
}

async function api(request, env, url, ctx) {
  const path = url.pathname;
  const db = env.DB;
  const method = request.method;
  if (!db) return failure('اتصال به پایگاه داده برقرار نیست.', 503);
  if (method === 'GET') {
    if (path === '/api/slots') {
      const service = serviceFor(url.searchParams.get('modality') ?? 'in-person');
      if (!service) return failure('نوع جلسه معتبر نیست.');
      const now = Date.now();
      const {results} = await db.prepare(`
        ${scheduledSlots('?1')}
        SELECT s.starts_at FROM planned_slots AS s WHERE ${availableSlot('?2', '?1')}
        ORDER BY s.starts_at
      `).bind(now, service.minutes).all();
      return json(results);
    }
    if (path === '/api/checkout') return json(checkoutConfig(env, url.origin, env.ZARINPAL_MODE === 'sandbox' && Boolean(await adminIdentity(request, env))));
    if (path === '/api/articles') return json(await publishedArticles(db));
    if (path.startsWith('/api/articles/')) {
      const article = await publishedArticle(db, path.split('/').at(-1));
      return article ? json(article) : failure('این مطلب در دسترس نیست.', 404);
    }
    if (path === '/api/admin/access') {
      if (!await adminIdentity(request, env)) return json({state:env.ADMIN_IDENTITY_PROVIDER === 'cloudflare-access' ? 'access-denied' : 'sign-in'});
      if (await isAdmin(request, env)) return json({state:'unlocked'});
      const stored = await db.prepare('SELECT 1 FROM admin_password WHERE id = 1').first();
      return json({state:stored ? 'login' : 'setup'});
    }
    if (path === '/api/admin') {
      if (!await isAdmin(request, env)) return failure('برای دسترسی، پنل را با رمز باز کنید.', 403);
      const now = Date.now();
      const [slots, articles, reviews, sms, pending, bookingsReady, closed] = await db.batch([
        db.prepare(`
          SELECT s.starts_at,s.length_minutes,b.duration_minutes,b.modality,b.name,b.phone,b.reference,p.mode,p.gateway_ref,
            EXISTS (SELECT 1 FROM payments AS hold WHERE hold.starts_at = s.starts_at
              AND hold.state IN ('creating','pending') AND hold.hold_until > ?) AS held
          FROM slots AS s LEFT JOIN bookings AS b ON s.starts_at = b.slot_start
          LEFT JOIN payments AS p ON b.reference = p.id
          WHERE s.starts_at > ? OR b.slot_start IS NOT NULL ORDER BY s.starts_at DESC
        `).bind(now, now),
        db.prepare('SELECT * FROM articles ORDER BY updated_at DESC'),
        db.prepare("SELECT id,starts_at,name,phone,amount_rial,gateway_ref FROM payments WHERE state = 'review' AND mode = 'live' ORDER BY created_at DESC"),
        db.prepare("SELECT booking_ref,recipient,CASE WHEN state = 'sending' AND updated_at < ? THEN 'uncertain' ELSE state END AS state FROM booking_sms")
          .bind(now - MINUTE),
        db.prepare("SELECT id,starts_at,amount_rial,mode,hold_until FROM payments WHERE state = 'pending' ORDER BY created_at DESC LIMIT 50"),
        db.prepare(`
          ${scheduledSlots('?1')}
          SELECT COUNT(*) AS available45, COALESCE(SUM(CASE WHEN ${availableSlot('60','?1')} THEN 1 ELSE 0 END),0) AS available60
          FROM planned_slots AS s WHERE ${availableSlot('45','?1')}
        `).bind(now),
        db.prepare('SELECT starts_at FROM closed_slots WHERE starts_at > ? ORDER BY starts_at').bind(now)
      ]);
      const {enabled,sandbox} = checkoutConfig(env, url.origin, true);
      const readiness = {enabled,sandbox,...bookingsReady.results[0]};
      return json({slots:slots.results, articles:articles.results, reviews:reviews.results, sms:sms.results, pending:pending.results,closed:closed.results,readiness});
    }
    return failure('صفحه پیدا نشد.', 404);
  }
  if (method !== 'POST') return failure('روش درخواست پشتیبانی نمی‌شود.', 405);
  if (request.headers.get('Origin') !== url.origin || !request.headers.get('Content-Type')?.startsWith('application/json')) {
    return failure('درخواست معتبر نیست.', 403);
  }
  const adminRoute = path.startsWith('/api/admin/');
  const sessionAction = path.match(/^\/api\/admin\/session\/(setup|login|logout)$/)?.[1];
  if (adminRoute && !sessionAction && !await isAdmin(request, env)) return failure('برای دسترسی، پنل را با رمز باز کنید.', 403);
  if (!adminRoute && path !== '/api/bookings') return failure('صفحه پیدا نشد.', 404);
  const body = await readBody(request);
  if (!body) return failure('اطلاعات درخواست معتبر نیست.');
  if (sessionAction) return adminSession(request, env, sessionAction, body.password);
  const start = body.starts_at;
  const now = Date.now();
  if (path === '/api/bookings') {
    const {status, error, redirect} = await beginCheckout(env, url, env.ZARINPAL_MODE === 'sandbox' && Boolean(await adminIdentity(request, env)), body);
    return error ? failure(error, status) : json({redirect}, status);
  }
  if (path === '/api/admin/payments/reconcile') {
    const result = await reconcilePayment(env, clean(body.reference), ctx);
    if (result.state === 'invalid') return failure('پرداخت در انتظار تأیید پیدا نشد.', 404);
    return json({state:result.state});
  }
  if (path === '/api/admin/sms/retry') {
    if (!validId.test(clean(body.reference))) return failure('کد پیگیری معتبر نیست.');
    await dispatchBookingSms(env, body.reference, true);
    return json({ok:true});
  }
  if (path === '/api/admin/slots') {
    const length = body.length_minutes ?? 60;
    if (![45,60].includes(length) || !isScheduledStart(start, now)) {
      return failure('یک ساعت شروع بین ۸:۰۰ تا ۲۲:۰۰ در ۹۰ روز آینده انتخاب کنید.');
    }
    const result = await db.prepare(`
      INSERT INTO slots (starts_at,length_minutes)
      SELECT ?1,?2 WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE slot_start = ?1)
        AND NOT EXISTS (SELECT 1 FROM payments WHERE starts_at = ?1 AND state IN ('creating','pending') AND hold_until > ?3)
      ON CONFLICT(starts_at) DO UPDATE SET length_minutes = excluded.length_minutes
    `).bind(start, length, now).run();
    return result.meta.changes ? json({ok:true}) : failure('این زمان رزرو شده یا پرداخت آن در جریان است.', 409);
  }
  if (path === '/api/admin/slots/remove') {
    if (!isScheduledStart(start, now)) return failure('یک ساعت شروع معتبر انتخاب کنید.');
    const result = await db.prepare(`
      INSERT INTO closed_slots (starts_at)
      SELECT ?1 WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE slot_start = ?1)
        AND NOT EXISTS (SELECT 1 FROM payments WHERE starts_at = ?1 AND state IN ('creating','pending') AND hold_until > ?2)
      ON CONFLICT(starts_at) DO NOTHING
    `).bind(start, now).run();
    return result.meta.changes ? json({ok:true}) : failure('این ساعت بسته است، رزرو شده یا پرداخت آن در جریان است.', 409);
  }
  if (path === '/api/admin/slots/reopen') {
    if (!isScheduledStart(start, now)) return failure('یک ساعت شروع معتبر انتخاب کنید.');
    await db.prepare('DELETE FROM closed_slots WHERE starts_at = ?').bind(start).run();
    return json({ok:true});
  }
  if (path === '/api/admin/bookings/cancel') {
    if (!validId.test(clean(body.reference))) return failure('کد پیگیری معتبر نیست.');
    const result = await db.prepare(`
      DELETE FROM bookings WHERE reference = ?
      AND NOT EXISTS (SELECT 1 FROM payments WHERE id = bookings.reference AND mode = 'live' AND state = 'paid')
    `).bind(body.reference).run();
    return result.meta.changes ? json({ok:true}) : failure('رزرو پیدا نشد یا پرداخت قطعی دارد و نیازمند رسیدگی مالی است.', 409);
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
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(request, env, url, ctx); }
      catch { return failure('در حال حاضر انجام درخواست ممکن نیست. دوباره تلاش کنید.', 500); }
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return failure('روش درخواست پشتیبانی نمی‌شود.', 405);
    try {
      if (['/robots.txt', '/sitemap.xml'].includes(url.pathname)) return await crawlerFile(env, url.pathname);
      if (url.pathname !== '/' && Object.hasOwn(assets, url.pathname)) {
        const asset = assets[url.pathname];
        return new Response(request.method === 'HEAD' ? null : decodeAsset(asset), {
          headers: {...responseHeaders, 'Content-Type':asset.type, 'Cache-Control':'public, max-age=3600'}
        });
      }
      return await renderPage(request, env, url, ctx);
    } catch { return failure('در حال حاضر انجام درخواست ممکن نیست. دوباره تلاش کنید.', 503); }
  }
};
