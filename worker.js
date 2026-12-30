import { guideSection, specialtyDescription, specialtiesPage, specialtiesMenu, specialtyTopics } from './services.js';
import { languageCode, localePath, textFor, localized, persianContent, translation } from './localization.js';
import { clean, validId, htmlEscape, publishedEvents, saveEvent, registerEvent, eventCards, eventDetails, publishedVideos, videoPlayer, sourceLink, saveVideo, serveVideo, videoLimit, localizedVideo, eventFields } from './publishing.js';
import { standaloneAdmin } from './access.js';
import { reserveAppointment, bookingWarnings, dispatchBookingSms, services, availableSlot, serviceFor, isScheduledStart, scheduledSlots } from './booking.js';
import { assets } from './assets.generated.js';

const MINUTE = 60_000;
const receiptDates = Object.fromEntries(['fa','en'].map(locale => [locale,
  new Intl.DateTimeFormat(languageCode(locale), {timeZone:'Asia/Tehran',dateStyle:'full',timeStyle:'short'})
]));
const receiptNumbers = Object.fromEntries(['fa','en'].map(locale => [locale,new Intl.NumberFormat(languageCode(locale))]));
const articleFields = ['title','category','summary','body'];
const samples = [
  {
    id: 'first-session', category: 'آشنایی با مشاوره', title: 'در جلسه اول مشاوره چه می‌گذرد؟',
    title_en:'What happens in a first counseling session?', category_en:'Getting started',
    summary_en:'Questions to help you prepare and understand what to expect.',
    body_en:'The first session is a chance to meet and talk about what brought you to counseling. Start with whatever feels most important right now.\n\nIf you have questions, write them down. You might ask about confidentiality, how sessions work, the duration and cost, or how to reschedule. You can also talk with your therapist about what you hope will change.',
    summary: 'چند سؤال برای آماده شدن و شناختن روند جلسه اول.',
    body: 'جلسه اول فرصتی برای آشنایی و صحبت درباره چیزی است که شما را به مشاوره رسانده است. می‌توانید با آنچه فعلاً برایتان مهم‌تر است شروع کنید.\n\nاگر از قبل سؤالی دارید، یادداشتش کنید. برای نمونه درباره محرمانگی، روند جلسات، مدت و هزینه یا شیوه تغییر نوبت بپرسید. می‌توانید با درمانگر درباره آنچه دوست دارید در طول جلسات تغییر کند گفت‌وگو کنید.'
  },
  {
    id: 'patterns-in-relationships', category: 'روابط', title: 'وقتی یک گفت‌وگو بارها تکرار می‌شود',
    title_en:'When the same conversation keeps repeating', category_en:'Relationships',
    summary_en:'A way to notice recurring patterns in everyday conversations.',
    body_en:'Sometimes the subject of a disagreement changes, but the reactions feel familiar. In a calm moment, think about how the conversation began, how you felt and which need mattered to you.\n\nDescribe your own experience when you talk. For example, say “I feel worried when I don’t hear back” and make your request clear. If you feel unsafe, reach out to a trusted person or a qualified professional.',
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
  return Response.json(data, {status, headers: {...responseHeaders, 'Cache-Control': 'no-store', 'X-Robots-Tag':'noindex, nofollow'}});
}

function failure(error, status = 400) {
  return json({error}, status);
}

async function adminIdentity(request, env) {
  if (env.ADMIN_IDENTITY_PROVIDER === 'local-password') return 'local-admin';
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

async function readBody(request, limit = 32_000) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let data = '';
  let size = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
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

async function publishedArticles(db) {
  const {results} = await db.prepare(
    'SELECT id,title,category,summary,updated_at,title_en,category_en,summary_en,body_en FROM articles WHERE published = 1 ORDER BY updated_at DESC'
  ).all();
  return [...results, ...samples];
}

async function publishedArticle(db, id) {
  return samples.find(sample => sample.id === id) ?? await db.prepare(
    'SELECT * FROM articles WHERE id = ? AND published = 1'
  ).bind(id).first();
}

function sourceEntries(raw, locale) {
  let sources;
  try { sources = JSON.parse(raw ?? '[]'); }
  catch { return []; }
  if (!Array.isArray(sources)) return [];
  return sources.flatMap(source => {
    if (!Array.isArray(source)) return [];
    const [fa, en, address] = source;
    const label = locale === 'en' ? en : fa;
    if (!label || typeof label !== 'string' || typeof address !== 'string' || !address.startsWith('https://')) return [];
    const url = address === 'https://doi.org/10.1037/a0012584' ? 'https://pubmed.ncbi.nlm.nih.gov/18837590/' : address;
    return [{label,url}];
  });
}

function articleSources(entries, locale) {
  const english = locale === 'en';
  const links = entries.map(({label,url}) =>
    '<li><a class="quiet" href="' + htmlEscape(url) + '">' + htmlEscape(label) + '</a></li>');
  return links.length ? '<section aria-labelledby="article-sources"><h2 class="article-title" id="article-sources">' +
    (english ? 'Sources' : 'منابع') + '</h2><ul>' + links.join('') + '</ul></section>' : '';
}

function articleCards(articles, locale) {
  const t = value => textFor(locale,value);
  if (!articles.length) return '<p class="notice">' + t('مقاله‌ای در این دسته منتشر نشده است.') + '</p>';
  return '<div class="cards">' + articles.map(post => {
    const attrs = persianContent(locale,post);
    return '<article class="card"><p class="eyebrow"' + attrs + '>' + htmlEscape(post.category) + '</p><h2 class="article-title"' + attrs + '>' +
      htmlEscape(post.title) + '</h2><p' + attrs + '>' + htmlEscape(post.summary) + '</p><a class="quiet" href="' +
      localePath(locale,'/articles/' + encodeURIComponent(post.id)) + '">' + t('خواندن مقاله') + '</a></article>';
  }).join('') + '</div>';
}

const serviceTopics = specialtyTopics();
const publicPages = ['/', '/services', '/booking', '/articles', '/videos', '/events'];
const siteName = 'شراره ولی زاده';
const therapyRoom = '/therapy-room';
const guestTokenPattern = /^[a-f0-9]{64}$/;
const meetCodePattern = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;
const homeTitle = 'شراره ولی زاده | روانشناس در مشهد، مشاوره فردی و زوج‌درمانی';
const homeDescription = 'شراره ولی‌زاده، روان‌شناس با رویکرد طرحواره‌درمانی و پروانه ۲۲۴۵۴. مشاوره فردی و زوج‌درمانی در بلوار خیام مشهد، جلسات آنلاین و تلفنی و رزرو نوبت.';
const street = {
  fa:'بلوار خیام، خیام جنوبی ۱۱، حاشیه خیابان ریس، پلاک ۵۶، طبقه همکف',
  en:'Ground floor, No. 56, Reis Street, Khayyam Jonubi 11, Khayyam Boulevard'
};

const profiles = {
  license: 'https://my.pcoiran.ir/member/62374/79ee1c0c-0889-46ea-a16c-fa9aad6f01b1/',
  ravandarman: 'https://ravandarman.com/doctor/80721-sharareh-valizadeh',
  instagram: 'https://www.instagram.com/valizadeh_psychologist/'
};

function profileLinks(locale) {
  const labels = locale === 'en'
    ? ['Verify license 22454', 'Ravandarman', 'Instagram']
    : ['استعلام پروانه ۲۲۴۵۴', 'روان‌درمان', 'اینستاگرام'];
  return '<div class="actions">' + Object.values(profiles).map((url,i) =>
    '<a class="quiet" rel="me noreferrer" href="' + url + '">' + labels[i] + '</a>'
  ).join('') + '</div>';
}

const officePin = {latitude:36.30851647, longitude:59.55739096};
const neshanMap = 'https://nshn.ir/af_b1VS1yJFtav';
const googleDirections = 'https://www.google.com/maps/dir/?api=1&destination=' +
  officePin.latitude + ',' + officePin.longitude;

function visitSection(locale) {
  const en = locale === 'en';
  const address = en ? street.en + ', Mashhad' : 'مشهد، ' + street.fa;
  const duration = key => new Intl.NumberFormat(languageCode(locale)).format(services[key].minutes);
  return `<section class="visit" id="visit"><div class="wrap visit-grid">
    <div><p class="eyebrow"><span></span>${en ? 'Plan your visit' : 'راهنمای مراجعه'}</p>
    <h2>${en ? 'In-person counseling in Mashhad' : 'مشاوره حضوری در مشهد'}</h2>
    <address>${address}</address>
    <div class="actions"><a class="quiet" href="${neshanMap}">${en ? 'Open in Neshan' : 'مسیریابی با نشان'}</a>
    <a class="quiet" href="${htmlEscape(googleDirections)}">${en ? 'Directions in Google Maps' : 'مسیریابی با گوگل‌مپ'}</a>
    <a class="quiet" href="tel:+989151163782"><bdi dir="ltr">${en ? '+98 915 116 3782' : '۰۹۱۵۱۱۶۳۷۸۲'}</bdi></a></div></div>
    <div><p>${en ? `Individual appointments last ${duration('in-person')} minutes and are available in person, online or by phone. In-person couples sessions last ${duration('couples-in-person')} minutes. After you select a time, the practice will call to confirm.` :
    `جلسه فردی ${duration('in-person')} دقیقه است و می‌توانید حضوری، آنلاین یا تلفنی با شراره ولی‌زاده گفت‌وگو کنید. جلسه زوج‌درمانی حضوری ${duration('couples-in-person')} دقیقه است. بعد از ثبت درخواست، برای تأیید نهایی با شما تماس می‌گیریم.`}</p>
    <details><summary>${en ? 'What should I bring to my first session?' : 'برای جلسه اول چه چیزی آماده کنم؟'}</summary>
    <p>${en ? 'You can start with one recent situation that led you to seek support. Think about what happened, how you felt and what you would like to change. You do not need a diagnosis before booking.' : 'می‌توانید با یک اتفاق اخیر شروع کنید که باعث شد به فکر مشاوره بیفتید. چه اتفاقی افتاد، چه احساسی داشتید و دوست دارید چه چیزی تغییر کند؟ برای گرفتن نوبت لازم نیست از قبل نام مشکلتان را بدانید.'}</p></details>
    <div class="actions"><a class="btn" href="${localePath(locale,'/booking')}">${en ? 'View fees and availability' : 'مشاهده تعرفه و وقت‌های آزاد'}</a></div></div>
    </div></section>`;
}

const decodeAsset = asset => Uint8Array.from(atob(asset.data), char => char.charCodeAt(0));
const shell = new TextDecoder().decode(decodeAsset(assets['/']));
const englishShell = new TextDecoder().decode(decodeAsset({data:englishShellData}));

function canonicalOrigin(env) {
  try {
    const url = new URL(env.SITE_ORIGIN);
    return url.protocol === 'https:' && url.href === url.origin + '/' ? url.origin : null;
  } catch { return null; }
}

// Keep displayed fees and the calendar on the same service definitions.
function sessionChoices(keys) {
  const format = receiptNumbers.fa.format;
  const labels = {'in-person':'مشاوره فردی حضوری',online:'مشاوره آنلاین',phone:'مشاوره تلفنی','couples-in-person':'زوج‌درمانی حضوری'};
  return '<ul>' + keys.map(key => {
    const {minutes,amount} = services[key];
    return `<li><a class="quiet" href="/booking#${key}">${labels[key]}</a> · ${format(minutes)} دقیقه · ${format(amount / 10)} تومان</li>`;
  }).join('') + '</ul>';
}

function bookingGuide(article) {
  if (['emotional-affair','emotional-dependence','after-breakup','self-esteem','schema-therapy'].includes(article.id)) {
    return '<h2 class="article-title">اگر مایلید جلسه فردی داشته باشید</h2><p>برای مشاهده زمان‌های آزاد، جلسه حضوری در خیام مشهد یا جلسه آنلاین را انتخاب کنید. پس از ثبت درخواست، برای تأیید نهایی با شما تماس می‌گیریم.</p>' + sessionChoices(['in-person','online']);
  }
  const pair = ['guide-couples-therapy','guide-marriage-counseling'].includes(article.id);
  if (pair) {
    const example = article.id === 'guide-couples-therapy'
      ? '<h2 class="article-title">وقتی یکی اصرار می‌کند و دیگری سکوت می‌کند</h2><p>فرض کنید یکی می‌گوید «چرا جوابم را نمی‌دهی؟» و دیگری از اتاق بیرون می‌رود. برای جلسه اول می‌توانید به‌جای مرور تمام اختلاف‌ها، همین چند دقیقه را تعریف کنید. قبل از سکوت چه اتفاقی افتاد؟ هر کدام چه برداشتی از رفتار دیگری داشتید؟ دوست داشتید دفعه بعد چه چیزی فرق کند؟</p>'
      : '<h2 class="article-title">یک سؤال برای پیش از ازدواج درباره خانواده‌ها</h2><p>فرض کنید هر دو خانواده برای یک شب تعطیل دعوتتان کرده‌اند و یکی از شما نیاز به استراحت دارد. هر نفر جداگانه بنویسد چه تصمیمی می‌گیرد و چه کسی آن را به خانواده‌ها می‌گوید. اگر پاسخ‌ها متفاوت بود، در جلسه می‌توانید درباره انتظارتان از همراهی و مرزبندی صحبت کنید.</p>';
    return example + `<h2 class="article-title">برای جلسه دونفره در مشهد چه زمانی بگیریم؟</h2>
    <p>اگر هر دو می‌خواهید در جلسه شرکت کنید، برای هر دو نفر یک وقت زوج‌درمانی در خیام مشهد انتخاب کنید. اگر می‌خواهید ابتدا به‌تنهایی درباره رابطه صحبت کنید، می‌توانید جلسه فردی بگیرید.</p>
    ${sessionChoices(['couples-in-person','in-person'])}`;
  }
  if (article.id === 'first-session') return '<h2 class="article-title">هزینه و مدت جلسه مشاوره در مشهد و آنلاین</h2>' + sessionChoices(Object.keys(services));
  if (article.id === 'guide-anxiety-stress-depression') return '<h2 class="article-title">جلسه فردی در مشهد یا آنلاین؟</h2><p>اگر در خانه فضای خصوصی ندارید، مطب خیام می‌تواند برای گفت‌وگو راحت‌تر باشد. اگر رفت‌وآمد دشوار است، برای جلسه آنلاین جایی انتخاب کنید که بتوانید با خیال راحت حرف بزنید.</p>' + sessionChoices(['in-person','online']);
  return '';
}

function pageHtml({title, description, main, origin, path, indexable, article, event, locale, alternate, query, contactEmail, contactTelegram}) {
  const h = value => htmlEscape(value);
  const t = value => textFor(locale,value);
  const urlPath = localePath(locale,path);
  const profileName = t(siteName);
  const meta = [
    '<meta name="robots" content="' + (indexable ? 'index,follow' : 'noindex,nofollow') + '">',
    '<meta property="og:locale" content="' + languageCode(locale).replace('-','_') + '">',
    '<meta property="og:type" content="' + (article ? 'article' : 'website') + '">',
    '<meta property="og:site_name" content="' + h(profileName) + '">',
    '<meta property="og:title" content="' + htmlEscape(title) + '">',
    '<meta property="og:description" content="' + htmlEscape(description) + '">'
  ];
  if (origin && indexable) {
    const canonical = h(origin + urlPath);
    if (alternate) for (const language of ['fa','en','x-default']) {
      const target = localePath(language === 'en' ? 'en' : 'fa',path);
      meta.push('<link rel="alternate" hreflang="' + language + '" href="' + h(origin + target) + '">');
    }
    meta.push('<link rel="canonical" href="' + canonical + '">', '<meta property="og:url" content="' + canonical + '">');
    const portrait = assets['/sharareh-vali-zadeh.jpg'] ? origin + '/sharareh-vali-zadeh.jpg' : null;
    if (portrait) meta.push('<meta name="twitter:card" content="summary_large_image">','<meta property="og:image:alt" content="' + h(profileName) + '">','<meta property="og:image" content="' + htmlEscape(portrait) + '">');
    const person = {'@type':'Person', '@id':origin + '/#sharareh', name:profileName, url:origin + localePath(locale,'/'), jobTitle:t('روان‌شناس'), alternateName:['Sharareh Valizadeh','Sharareh Valizade','شراره ولیزاده','شراره ولی‌زاده'],
      knowsAbout:locale === 'en' ? ['Schema therapy','Couples therapy','Individual counseling'] : ['طرحواره‌درمانی','زوج‌درمانی','مشاوره فردی'],
      sameAs:Object.values(profiles),
      hasCredential:{url:profiles.license,'@type':'EducationalOccupationalCredential',identifier:'22454',
        credentialCategory:locale === 'en' ? 'Professional license' : 'پروانه اشتغال تخصصی',
        recognizedBy:{'@type':'Organization',name:'سازمان نظام روان‌شناسی و مشاوره ایران'},
        name:locale === 'en' ? 'Professional practice license No. 22454' : 'پروانه اشتغال تخصصی شماره ۲۲۴۵۴'}};
    if (portrait) person.image = portrait;
    const practice = {'@type':'LocalBusiness', '@id':origin + '/#practice', name:profileName + ' | ' + t('مشاوره روان‌شناسی'),
      url:origin + '/', telephone:'+989151163782', address:{'@type':'PostalAddress', addressCountry:'IR',
        addressRegion:locale === 'en' ? 'Razavi Khorasan' : 'خراسان رضوی',addressLocality:locale === 'en' ? 'Mashhad' : 'مشهد',
        streetAddress:street[locale]},
      areaServed:{'@type':'City',name:locale === 'en' ? 'Mashhad' : 'مشهد'}};
    if (portrait) practice.image = portrait;
    const website = {'@type':'WebSite','@id':origin + '/#website',name:siteName,url:origin + '/',
      alternateName:['شراره ولیزاده','Sharareh Valizadeh'],inLanguage:['fa-IR','en'],publisher:{'@id':person['@id']}};
    const page = {'@type':'WebPage','@id':origin + urlPath + '#page',url:origin + urlPath,
      name:title,description,inLanguage:languageCode(locale),isPartOf:{'@id':website['@id']}};
    if (path === '/') page.mainEntity = {'@id':person['@id']};
    if (path === '/services') page.mainEntity = {'@id':origin + '/services#counseling'};
    const structured = [website,person,page];
    if (publicPages.includes(path) && path !== '/') {
      structured.push({'@type':'BreadcrumbList',itemListElement:[
        {'@type':'ListItem',position:1,name:profileName,item:origin + localePath(locale,'/')},
        {'@type':'ListItem',position:2,name:title.split(' | ')[0],item:page.url}
      ]});
    }
    if (path === '/' || path === '/services' || path === '/booking') {
      person.workLocation = {'@id':practice['@id']};
      page.about = [{'@id':person['@id']},{'@id':practice['@id']}];
      practice.hasMap = neshanMap;
      practice.geo = {'@type':'GeoCoordinates', ...officePin};
      structured.push(practice, {
        '@type':'Service','@id':origin + '/services#counseling',url:origin + localePath(locale,'/services'),
        name:locale === 'en' ? 'Individual and couples counseling in Mashhad' : 'مشاوره فردی و زوج‌درمانی در مشهد',
        provider:{'@id':person['@id']},areaServed:practice.areaServed,
        availableChannel:{'@type':'ServiceChannel',serviceUrl:origin + localePath(locale,'/booking')}
      });
    }
    const parent = '/' + path.split('/')[1];
    if (path !== parent && ['/articles','/events','/videos'].includes(parent)) {
      const section = {'/articles':t('مقالات روان‌شناسی'),'/events':t('برد رویدادها'),'/videos':t('ویدیوهای روان‌شناسی')}[parent];
      structured.push({'@type':'BreadcrumbList',itemListElement:[
        {'@type':'ListItem',position:1,name:profileName,item:origin + localePath(locale,'/')},
        {'@type':'ListItem',position:2,name:section,item:origin + localePath(locale,parent)},
        {'@type':'ListItem',position:3,name:title.split(' | ')[0],item:origin + urlPath}
      ]});
    }
    if (article) {
      const record = {'@type':'Article', headline:article.title, description:article.summary,
        inLanguage:languageCode(locale), mainEntityOfPage:origin + urlPath, articleSection:article.category,
        publisher:{'@id':person['@id']}};
      if (portrait) record.image = portrait;
      page.mainEntity = {'@id':origin + urlPath + '#article'};
      record['@id'] = page.mainEntity['@id'];
      if (article.entries.length) record.citation = article.entries.map(({url,label}) =>
        ({'@type':'CreativeWork',name:label,url}));
      if (article.updated_at) record.dateModified = new Date(article.updated_at).toISOString();
      structured.push(record);
    }
    if (event) {
      const room = event.format === 'online' ? {'@type':'VirtualLocation',url:origin + urlPath} :
        {'@type':'Place',name:event.venue};
      const record = {'@type':'Event',name:event.title,description:event.description,
        startDate:new Date(event.starts_at + 210 * MINUTE).toISOString().replace('Z','+03:30'),
        eventAttendanceMode:'https://schema.org/' + (event.format === 'online' ? 'OnlineEventAttendanceMode' : 'OfflineEventAttendanceMode'),
        location:room, url:origin + urlPath, organizer:{'@id':person['@id']}};
      if (event.free) record.isAccessibleForFree = true;
      structured.push(record);
    }
    meta.push('<script type="application/ld+json">' + JSON.stringify({'@context':'https://schema.org','@graph':structured})
      .replace(/</g, '\\u003c') + '</script>');
  }
  const swap = locale === 'en' ? 'fa' : 'en';
  const switchPath = localePath(swap,path === '/manage' ? '/' : path) + query;
  const languageLink = classes => '<a class="' + classes + '" href="' + h(switchPath) + '" lang="' + swap +
    '" hreflang="' + swap + '">' + (swap === 'en' ? 'English' : 'فارسی') + '</a>';
  const doc = (locale === 'en' ? englishShell : shell).replace(/<title>.*?<\/title>/, () => '<title>' + htmlEscape(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="' + htmlEscape(description) + '">')
    .replace('<!-- page-metadata -->', () => meta.join('\n'))
    .replace('<!-- language-switch -->', () => languageLink('language-link'))
    .replace('<!-- mobile-language-switch -->', () => languageLink('mobile-language-link'));
  const channels = [];
  if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(contactEmail ?? '')) {
    const email = htmlEscape(contactEmail);
    channels.push('<li><a href="mailto:' + email + '"><strong>' + t('ایمیل') + '</strong><bdi dir="ltr">' + email + '</bdi></a></li>');
  }
  if (/^[a-z][a-z0-9_]{3,30}[a-z0-9]$/i.test(contactTelegram ?? '')) {
    channels.push('<li><a href="https://t.me/' + contactTelegram + '"><strong>' + t('تلگرام') + '</strong><span>' + t('ارسال پیام') + '</span></a></li>');
  }
  const withContacts = doc.replace('<!-- additional-contact-channels -->', () => channels.join(''));
  return main ? withContacts.replace(/<main id="main">[\s\S]*?<\/main>/, () => '<main id="main">' + main + '</main>') : withContacts;
}

async function renderPage(request, env, url, ctx) {
  const locale = url.pathname === '/en' || url.pathname.startsWith('/en/') ? 'en' : 'fa';
  const path = locale === 'en' ? (url.pathname.slice(3) || '/') : url.pathname;
  if (locale === 'en' && (url.pathname === '/en/' || path === '/manage')) {
    return Response.redirect(new URL(path === '/manage' ? '/manage' : '/en',url),302);
  }
  const route = fragment => localePath(locale,fragment);
  const t = value => textFor(locale,value);
  const name = t(siteName);
  const tagged = item => persianContent(locale,item);
  const note = item => locale === 'en' && !item.hasEnglish ? '<p class="notice">This content is available in Persian.</p>' : '';
  const origin = canonicalOrigin(env);
  const allowIndex = origin && env.SEO_PUBLIC === 'true';
  const requestedService = path === '/articles' && url.searchParams.has('service');
  const serviceLinks = new Map();
  if (env.DB && (request.method !== 'HEAD' || requestedService)) {
    const {results} = await env.DB.prepare(
      'SELECT service_id,id FROM articles WHERE published = 1 AND service_id IS NOT NULL'
    ).all();
    for (const row of results) serviceLinks.set(row.service_id, row.id);
  }
  let title = locale === 'en' ? 'Sharareh Vali Zadeh | Psychologist in Mashhad and Online Counseling' : homeTitle;
  let description = locale === 'en' ? 'Sharareh Vali Zadeh, psychologist in Mashhad. Individual and couples counseling in person, online and by phone.' : homeDescription;
  let main = '';
  let article;
  let event;
  let alternate = true;
  let homeContent = null;
  let status = publicPages.includes(path) || path === '/manage' || path === therapyRoom ? 200 : 404;
  if (path === '/') {
    const [posts, events, video] = env.DB ? await Promise.all([
      publishedArticles(env.DB), publishedEvents(env.DB),
      env.DB.prepare("SELECT * FROM videos WHERE id = 'homepage-introduction' AND published = 1 AND provider = 'upload'").first()
    ]) : [samples, [], null];
    const reviews=env.DB ? (await env.DB.prepare("SELECT rating,comment FROM session_reviews WHERE consent=1 AND visibility='public' AND state='answered' ORDER BY answered_at DESC LIMIT 6").all()).results : [];
    homeContent = {posts,events,video,reviews};
  } else if (path === '/services') {
    title = (locale === 'en' ? 'Specialist counseling services in Mashhad and online' : 'مشاوره فردی و زوج‌درمانی در مشهد') + ' | ' + name;
    description = specialtyDescription(locale);
    main = specialtiesPage(locale, serviceLinks, locale === 'fa' ?
      '<h2>هزینه مشاوره در مشهد چقدر است؟</h2><p>برای دیدن وقت‌های آزاد روی نوع جلسه بزنید. انتخاب نوع جلسه قابل تغییر است.</p>' +
      sessionChoices(Object.keys(services)) + '<p>پس از ثبت درخواست، برای تأیید نهایی با شما تماس می‌گیریم.</p>' : '') + visitSection(locale);
  } else if (path === '/survey') {
    status=200;
    title='نظرسنجی خصوصی';
    description='فقط با دعوت‌نامه شخصی';
    main='<section class="wrap page"><h1>نظرسنجی خصوصی</h1></section>';
  } else if (path === therapyRoom) {
    const english = locale === 'en';
    const heading = english ? 'Therapy room' : 'اتاق درمان';
    title = heading + ' | ' + name;
    description = english ? 'Join a scheduled online therapy session.' : 'ورود به جلسه آنلاین مشاوره در وقت تعیین‌شده.';
    main = '<section class="wrap page" id="therapy-room"><h1>' + heading + '</h1><p>' +
      (english ? 'Open the private invitation sent by the practice. The session link becomes available at your scheduled time.' :
        'لینک خصوصی ارسالی از طرف مطب را باز کنید. لینک جلسه در ساعت نوبت در دسترس قرار می‌گیرد.') +
      '</p><div class="actions"><button type="button" class="btn" id="room-check" hidden>' +
      (english ? 'Check session access' : 'بررسی دسترسی به جلسه') +
      '</button></div><p class="note" id="room-status" role="status"></p></section>';
  } else if (path === '/booking' || path === '/manage') {
    const heading = path === '/booking' ? (locale === 'en' ? 'Book counseling in Mashhad or online' : 'رزرو نوبت مشاوره در مشهد و آنلاین') : 'پنل مدیریت';
    title = heading + ' | ' + name;
    description = path === '/booking' ? (locale === 'en' ? 'Check fees and availability for in-person counseling on Khayyam Boulevard in Mashhad, online sessions or phone appointments with Sharareh Valizadeh.' : 'تعرفه و وقت‌های آزاد شراره ولیزاده را ببینید و برای مشاوره حضوری در بلوار خیام مشهد، جلسه آنلاین یا تلفنی درخواست نوبت ثبت کنید.') : 'پنل مدیریت سایت شراره ولی زاده.';
    const directions = '<a class="quiet" id="visit-link" href="' + route('/') + '#visit">' +
      (locale === 'en' ? 'Address and directions to the Mashhad practice' : 'نشانی و نقشه مطب در خیام مشهد') + '</a>';
    const fallback = path === '/booking' ? directions + '<ul>' + Object.values(services).map(service =>
      '<li>' + htmlEscape(t(service.label)) + ' · ' + receiptNumbers[locale].format(service.minutes) + ' ' +
      (locale === 'en' ? 'minutes' : 'دقیقه') + ' · ' + receiptNumbers[locale].format(service.amount / 10) + ' ' + t('تومان') + '</li>'
    ).join('') + '</ul><p>' + (locale === 'en' ? 'Enable JavaScript to choose a time or ' : 'برای انتخاب ساعت، جاوااسکریپت را فعال کنید یا ') +
      '<a class="quiet" href="tel:+989151163782">' + (locale === 'en' ? 'call the practice.' : 'با مطب تماس بگیرید.') + '</a></p>' : '';
    main = '<section class="wrap page"><h1>' + heading + '</h1><p>' + description + '</p>' + fallback + '</section>';
  } else if (path === '/events') {
    title = t('برد رویدادها و کارگاه‌های روان‌شناسی') + ' | ' + name;
    description = t('رویدادها، کارگاه‌ها و نشست‌های حضوری و آنلاین شراره ولی زاده.');
    main = '<section class="wrap page"><h1>' + t('برد رویدادها') + '</h1><p>' + description + '</p><div class="event-board">' +
      eventCards(await publishedEvents(env.DB),locale) + '</div></section>';
  } else if (/^\/events\/[a-z0-9-]+$/.test(path)) {
    const row = await env.DB.prepare('SELECT * FROM events WHERE id = ? AND published = 1').bind(path.split('/').at(-1)).first();
    if (row) {
      status = 200;
      event = localized(row,locale,eventFields);
      alternate = event.hasEnglish;
      title = event.title + ' | ' + name;
      description = event.description.slice(0,160);
      main = eventDetails(event,locale);
    }
  } else if (path === '/videos') {
    title = t('ویدیوهای روان‌شناسی') + ' | ' + name;
    description = t('ویدیوهای آموزشی شراره ولی زاده درباره روان‌شناسی و مشاوره.');
    const videos = (await publishedVideos(env.DB)).map(row => localizedVideo(row,locale));
    main = '<section class="wrap page"><h1>' + t('ویدیوهای روان‌شناسی') + '</h1><p>' + description + '</p>' +
      (videos.length ? '<div class="cards">' + videos.map(video => '<article class="card"><h2 class="article-title"' + tagged(video) + '>' +
        htmlEscape(video.title) + '</h2><p' + tagged(video) + '>' + htmlEscape(video.description.slice(0,160)) +
        '</p><a class="quiet" href="' + route('/videos/' + encodeURIComponent(video.id)) + '">' + t('مشاهده ویدیو') + '</a></article>').join('') +
        '</div>' : '<p class="notice">' + t('فعلاً ویدیویی منتشر نشده است.') + '</p>') + '</section>';
  } else if (/^\/videos\/[a-z0-9-]+$/.test(path)) {
    const row = await env.DB.prepare('SELECT * FROM videos WHERE id = ? AND published = 1').bind(path.split('/').at(-1)).first();
    if (row) {
      status = 200;
      const video = localizedVideo(row,locale);
      alternate = video.hasEnglish;
      title = video.title + ' | ' + name;
      description = video.description.slice(0,160);
      const source = sourceLink(video);
      main = '<section class="wrap page post"><a class="quiet" href="' + route('/videos') + '">' + t('همه ویدیوها') + '</a>' + note(video) +
        '<h1' + tagged(video) + '>' + htmlEscape(video.title) + '</h1>' + videoPlayer(video) +
        '<p class="body"' + tagged(video) + '>' + htmlEscape(video.description) + '</p>' +
        (source ? '<a class="quiet" href="' + htmlEscape(source) + '">' + t('مشاهده در سرویس ویدیو') + '</a>' : '') + '</section>';
    }
  } else if (requestedService) {
    const topic = serviceTopics.find(item => item.id === url.searchParams.get('service'));
    if (topic) {
      const articleId = serviceLinks.get(topic.id);
      if (articleId) return Response.redirect(new URL(route('/articles/' + encodeURIComponent(articleId)), url), 302);
      const topicTitle = locale === 'en' ? topic.english : topic.name;
      title = topicTitle + ' | ' + name;
      description = locale === 'en' ? 'An article on this service has not been published yet.' : 'مقالهٔ این خدمت هنوز منتشر نشده است.';
      main = '<section class="wrap page"><h1>' + htmlEscape(topicTitle) + '</h1><p>' + description +
        '</p><div class="actions"><a class="quiet" href="' + route('/services') + '">' +
        (locale === 'en' ? 'Back to services' : 'بازگشت به خدمات') + '</a><a class="quiet" href="' + route('/articles') +
        '">' + t('همه مقالات') + '</a></div></section>';
    } else status = 404;
  } else if (path === '/articles') {
    title = t('مقالات روان‌شناسی') + ' | ' + name;
    description = t('مطالب آموزشی درباره مشاوره، احساسات و رابطه‌ها.');
    const articles = (await publishedArticles(env.DB)).map(post => localized(post,locale,articleFields));
    const category = url.searchParams.get('category');
    const categories = [...new Set(articles.map(post => post.category))];
    const filters = '<nav class="category-nav" aria-label="' + t('دسته‌بندی مقالات') + '">' +
      '<a href="' + route('/articles') + '"' + (category ? '' : ' aria-current="page"') + '>' + t('همه مقالات') + '</a>' +
      categories.map(key => '<a href="' + route('/articles?category=' + encodeURIComponent(key)) + '"' +
        (key === category ? ' aria-current="page"' : '') + '><bdi>' + htmlEscape(key) + '</bdi></a>').join('') + '</nav>';
    main = '<section class="wrap page"><h1>' + t('مقالات روان‌شناسی') + '</h1><p>' + description + '</p>' + filters +
      articleCards(category ? articles.filter(post => post.category === category) : articles,locale) + '</section>';
  } else if (/^\/articles\/[a-z0-9-]+$/.test(path)) {
    const row = await publishedArticle(env.DB, path.split('/').at(-1));
    if (row) {
      status = 200;
      article = localized(row,locale,articleFields);
      article.entries = sourceEntries(row.sources_json,locale);
      alternate = article.hasEnglish;
      const localTitles = new Map([
        ['guide-anxiety-stress-depression','اضطراب و نگرانی شبانه | مشاوره فردی در مشهد و آنلاین'],
        ['guide-couples-therapy','زوج‌درمانی در مشهد | جلسه اول، هزینه و نوبت'],
        ['guide-marriage-counseling','مشاوره پیش از ازدواج در مشهد | پرسش‌های جلسه اول'],
        ['first-session','اولین جلسه مشاوره در مشهد | آمادگی، هزینه و مدت جلسه']
      ]);
      title = (locale === 'fa' && localTitles.get(article.id) || article.title) + ' | ' + name;
      const guide = locale === 'fa' ? bookingGuide(article) : '';
      description = article.summary;
      main = '<section class="wrap page" data-rendered="true">' + note(article) + '<h1' + tagged(article) + '>' + htmlEscape(article.title) +
        '</h1><article class="post"><a class="quiet" href="' + route('/articles') + '">' + t('همه مطالب') + '</a><p class="eyebrow">' +
        '<a href="' + route('/articles?category=' + encodeURIComponent(article.category)) + '"' + tagged(article) + '>' + htmlEscape(article.category) +
        '</a></p><p class="lead"' + tagged(article) + '>' + htmlEscape(article.summary) + '</p><p class="body"' + tagged(article) + '>' +
        htmlEscape(article.body) + '</p>' + guideSection(article,locale,serviceLinks) + articleSources(article.entries,locale) +
        '<p class="notice">' + (locale === 'en' ? 'This article is educational and cannot replace a personal assessment.' :
        'این مطلب برای آگاهی عمومی است و جای ارزیابی فردی توسط متخصص را نمی‌گیرد.') +
        '</p>' + guide + '<p><a class="quiet" href="' + route('/') + '#about">' +
        (locale === 'en' ? 'About Sharareh Vali Zadeh, psychologist in Mashhad' : 'درباره شراره ولی‌زاده، روانشناس در مشهد') +
        '</a> · <a class="quiet" href="' + route('/') + '#visit">' +
        (locale === 'en' ? 'Office directions' : 'مسیر مطب در خیام') +
        '</a></p><div class="actions"><a class="btn" href="' + route('/booking') + (locale === 'fa' && article.id === 'guide-couples-therapy' ? '#couples-in-person' : '') + '">' +
        (locale === 'fa' ? (article.id === 'guide-couples-therapy' ? 'مشاهده وقت‌های زوج‌درمانی' : 'مشاهده هزینه و وقت‌های آزاد') : t('گرفتن نوبت مشاوره')) +
        '</a><a class="quiet" href="' + route('/services') + '">' + (locale === 'en' ? 'Counseling services' : 'خدمات مشاوره در مشهد و آنلاین') + '</a></div></article></section>';
    }
  }
  if (status === 404) {
    title = t('صفحه پیدا نشد') + ' | ' + name;
    description = t('نشانی در سایت پیدا نشد.');
    main = '<section class="wrap page" data-rendered="true"><h1>' + t('صفحه پیدا نشد') + '</h1><a class="quiet" href="' +
      route('/') + '">' + t('صفحه اصلی') + '</a></section>';
  }
  const indexable = allowIndex && path !== '/survey' && !requestedService && status === 200 && path !== therapyRoom && path !== '/manage' && (locale === 'fa' || alternate);
  let html = null;
  if (request.method !== 'HEAD') {
    html = pageHtml({title,description,main,origin,path,indexable,article,event,locale,alternate,query:requestedService ? url.search : '',
      contactEmail:env.PUBLIC_CONTACT_EMAIL ?? 'sharareh.valizadeh3782@gmail.com',contactTelegram:env.PUBLIC_CONTACT_TELEGRAM})
      .replace('<!-- specialties-menu -->', () => specialtiesMenu(locale, serviceLinks));
    if (homeContent) {
      if(homeContent.reviews.length) {
        const cards=homeContent.reviews.map(r=>'<blockquote class="card" dir="auto"><b>'+r.rating+' / 5</b><p>'+htmlEscape(r.comment)+'</p></blockquote>').join('');
        html=html.replace('<!-- practice-visit -->',()=>'<section class="wrap section feedback"><h2>'+(locale==='en'?'Client feedback':'نظر مراجعان')+'</h2><div class="cards">'+cards+'</div></section><!-- practice-visit -->');
      }
      html = html.replace('<!-- profile-guide -->', () => '<a class="quiet" href="#visit">' +
        (locale === 'en' ? 'Address and directions to the Khayyam office' : 'آدرس و مسیر دسترسی به مطب خیام') + '</a>');
      html = html.replace('<!-- professional-profiles -->', () => profileLinks(locale));
      html = html.replace('<!-- practice-visit -->', () => visitSection(locale));
      const feature = homeContent.video && env.VIDEOS ? '<section class="wrap section home-video" aria-label="' +
        htmlEscape(localizedVideo(homeContent.video,locale).title) + '">' +
        '<video class="video-player" controls playsinline preload="none" width="1024" height="576" ' +
        'poster="/home-video-poster.webp" src="/media/videos/' + encodeURIComponent(homeContent.video.id) + '"></video></section>' : '';
      html = html.replace('<!-- home-articles -->', () => articleCards(homeContent.posts.slice(0,3).map(post => localized(post,locale,articleFields)),locale))
        .replace('<!-- home-events -->', () => eventCards(homeContent.events.slice(0,3),locale))
        .replace('<!-- homepage-video -->', () => feature);
    }
  }
  return new Response(html, {
    status,
    headers:{...responseHeaders,'Content-Type':'text/html; charset=utf-8','Content-Language':locale,
      'Content-Security-Policy':"default-src 'self'; frame-src https://www.aparat.com https://www.youtube-nocookie.com; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'self'",
      'Cache-Control':path === '/survey' || path === therapyRoom || path === '/manage' ? 'no-store' : 'no-cache', 'X-Robots-Tag':indexable ? 'index, follow' : 'noindex, nofollow'}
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
  const [articles, videos, events] = await Promise.all([publishedArticles(env.DB),publishedVideos(env.DB),publishedEvents(env.DB)]);
  const published = [
    ...publicPages.map(page => ({path:page,alternate:true})),
    ...articles.map(post => ({path:'/articles/' + encodeURIComponent(post.id), updated:post.updated_at,alternate:localized(post,'fa',articleFields).hasEnglish})),
    ...videos.map(video => ({path:'/videos/' + encodeURIComponent(video.id),updated:video.updated_at,alternate:localizedVideo(video,'fa').hasEnglish})),
    ...events.map(event => ({path:'/events/' + encodeURIComponent(event.id),updated:event.updated_at,alternate:localized(event,'fa',eventFields).hasEnglish}))
  ];
  const locations = published.flatMap(entry => entry.alternate ? [entry,{...entry,path:localePath('en',entry.path)}] : [entry]);
  const xml = locations.map(entry => '<url><loc>' + htmlEscape(origin + entry.path) + '</loc>' +
    (entry.updated ? '<lastmod>' + new Date(entry.updated).toISOString() + '</lastmod>' : '') + '</url>').join('');
  return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + xml + '</urlset>',
    {headers:{'Content-Type':'application/xml; charset=utf-8'}});
}

const metricDay = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date());
async function incrementMetric(db,event) {
  await db.prepare('INSERT INTO daily_metrics(day,event,total) VALUES(?,?,1) ON CONFLICT(day,event) DO UPDATE SET total=total+1')
    .bind(metricDay(),event).run();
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
        SELECT s.starts_at FROM planned_slots AS s WHERE ${availableSlot('?2')}
        ORDER BY s.starts_at
      `).bind(now, service.minutes).all();
      return json(results);
    }
    if (path === '/api/booking-options') return json({services});
    if (path === '/api/articles') return json((await publishedArticles(db)).map(({id,title,category,summary,updated_at}) =>
      ({id,title,category,summary,updated_at})));
    if (path.startsWith('/api/articles/')) {
      const article = await publishedArticle(db, path.split('/').at(-1));
      return article ? json(article) : failure('این مطلب در دسترس نیست.', 404);
    }
    if (path === '/api/admin/content' || /^\/api\/admin\/events\/[a-z0-9-]+\/registrations$/.test(path)) {
      if (!await isAdmin(request, env)) return failure('برای دسترسی، پنل را با رمز باز کنید.',403);
      if (path === '/api/admin/content') {
        const [videos, events] = await db.batch([
          db.prepare('SELECT * FROM videos ORDER BY updated_at DESC'),
          db.prepare('SELECT e.*,(SELECT COUNT(*) FROM event_registrations AS r WHERE r.event_id = e.id) AS registration_count FROM events AS e ORDER BY e.starts_at DESC')
        ]);
        return json({videos:videos.results, events:events.results, uploadEnabled:Boolean(env.VIDEOS)});
      }
      const id = path.split('/')[4];
      const registrations = await db.prepare(
        'SELECT first_name,last_name,phone,email,registered_at FROM event_registrations WHERE event_id = ? ORDER BY registered_at DESC LIMIT 100 OFFSET ?'
      ).bind(id, Math.min(100000, Math.max(0, Number.parseInt(url.searchParams.get('offset')) || 0))).all();
      return json(registrations.results);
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
      const [slots, articles, sms, closed] = await db.batch([
        db.prepare(`
          SELECT s.starts_at,s.length_minutes,b.duration_minutes,b.modality,b.name,b.phone,b.reference,b.is_test,b.manual,b.coordination,r.meet_code,r.guest_token
          FROM slots AS s LEFT JOIN bookings AS b ON s.starts_at = b.slot_start
          LEFT JOIN therapy_rooms AS r ON b.reference = r.booking_ref
          WHERE s.starts_at + COALESCE(b.duration_minutes, 0) * 60000 > ? ORDER BY s.starts_at DESC
        `).bind(now),
        db.prepare('SELECT * FROM articles ORDER BY updated_at DESC'),
        db.prepare("SELECT booking_ref,recipient,CASE WHEN state = 'sending' AND updated_at < ? THEN 'uncertain' ELSE state END AS state FROM booking_notifications")
          .bind(now - MINUTE),
        db.prepare('SELECT starts_at FROM closed_slots WHERE starts_at > ? ORDER BY starts_at').bind(now)
      ]);
      const today=metricDay();
      const {results:rows}=await db.prepare("SELECT day,event,total FROM daily_metrics WHERE day>=date(?,'-89 days')").bind(today).all();
      return json({metrics:{today,rows},slots:slots.results, articles:articles.results, sms:sms.results, closed:closed.results,
        survey:await surveyAdmin(env,now), services:serviceTopics, warnings:bookingWarnings(env)});
    }
    return failure('صفحه پیدا نشد.', 404);
  }
  if (method !== 'POST') return failure('روش درخواست پشتیبانی نمی‌شود.', 405);
  if (request.headers.get('Origin') !== url.origin) return failure('درخواست معتبر نیست.',403);
  if(path==='/api/metrics'){
    const payload=await readBody(request,80);
    if(!['direct','google','click','calendar'].includes(payload?.event)) return failure('درخواست معتبر نیست.',400);
    await incrementMetric(db,payload.event);
    return json({ok:true});
  }
  const adminRoute = path.startsWith('/api/admin/');
  const sessionAction = path.match(/^\/api\/admin\/session\/(setup|login|logout)$/)?.[1];
  if (adminRoute && !sessionAction && !await isAdmin(request, env)) return failure('برای دسترسی، پنل را با رمز باز کنید.',403);
  if (path === '/api/admin/videos') {
    const contentType = request.headers.get('Content-Type');
    if (!contentType?.startsWith('multipart/form-data;') || !request.body) return failure('فایل یا لینک ویدیو را از پنل ارسال کنید.');
    const limit = videoLimit + 128 * 1024;
    if (Number(request.headers.get('Content-Length')) > limit) return failure('حداکثر حجم فایل ۲۵ مگابایت است.',413);
    let received = 0;
    const stream = request.body.pipeThrough(new TransformStream({transform(chunk, controller) {
      received += chunk.length;
      if (received > limit) throw new RangeError();
      controller.enqueue(chunk);
    }}));
    let form;
    try {form = await new Response(stream,{headers:{'Content-Type':contentType}}).formData();}
    catch {return failure('فایل ویدیو معتبر نیست یا حجم آن بیشتر از حد مجاز است.',400);}
    const result = await saveVideo(env, form);
    return result.error ? failure(result.error) : json(result);
  }
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return failure('درخواست معتبر نیست.',403);
  const eventRegistration = path.match(/^\/api\/events\/([a-z0-9-]+)\/register$/);
  if (!adminRoute && path !== '/api/survey' && path !== '/api/survey/check' && path !== '/api/bookings' && path !== '/api/therapy-room' && !eventRegistration) return failure('صفحه پیدا نشد.',404);
  const limit = path === '/api/admin/articles' ? 200_000 : path === '/api/admin/events' ? 100_000 : undefined;
  const body = await readBody(request,limit);
  if (!body) return failure('اطلاعات درخواست معتبر نیست.');
  if (['/api/admin/attendance','/api/admin/reviews','/api/survey','/api/survey/check'].includes(path))
    return surveyAction(env,path,body);
  if (sessionAction) return adminSession(request, env, sessionAction, body.password);
  if (path === '/api/therapy-room') {
    if (!guestTokenPattern.test(body.token ?? '')) return json({state:'unavailable'}, 404);
    const room = await db.prepare(`
      SELECT r.meet_code, b.slot_start, b.duration_minutes
      FROM therapy_rooms AS r JOIN bookings AS b ON r.booking_ref = b.reference WHERE r.guest_token = ?
    `).bind(body.token).first();
    if (!room) return json({state:'unavailable'}, 404);
    const now = Date.now();
    if (now < room.slot_start) return json({state:'waiting', starts_at:room.slot_start});
    if (now >= room.slot_start + room.duration_minutes * MINUTE) return json({state:'ended'}, 410);
    return json({state:'ready', url:'https://meet.google.com/' + room.meet_code});
  }
  if (path === '/api/admin/therapy-room') {
    const input = typeof body.meetUrl === 'string' ? body.meetUrl.trim() : '';
    const meetCode = input.match(/^https:\/\/meet\.google\.com\/([a-z-]+)\/?(?:\?[^#]*)?$/)?.[1];
    if (!validId.test(clean(body.reference)) || !meetCodePattern.test(meetCode ?? '')) {
      return failure('لینک مستقیم جلسه گوگل میت را وارد کنید.');
    }
    const now = Date.now();
    const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
    const result = await db.prepare(`
      INSERT INTO therapy_rooms (booking_ref,meet_code,guest_token)
      SELECT reference,?2,?3 FROM bookings WHERE reference = ?1 AND modality = 'online'
        AND slot_start + duration_minutes * 60000 > ?4
        AND NOT EXISTS (SELECT 1 FROM therapy_rooms WHERE meet_code = ?2 AND booking_ref <> ?1)
      ON CONFLICT(booking_ref) DO UPDATE SET meet_code = excluded.meet_code, guest_token = excluded.guest_token
      WHERE therapy_rooms.meet_code <> excluded.meet_code
    `).bind(body.reference, meetCode, token, now).run();
    if (result.meta.changes) return json({ok:true});
    const existing = await db.prepare('SELECT 1 FROM therapy_rooms WHERE booking_ref = ? AND meet_code = ?')
      .bind(body.reference,meetCode).first();
    return existing ? json({ok:true}) : failure('نوبت آنلاین فعال نیست یا این لینک برای نوبت دیگری ثبت شده است.', 409);
  }
  if (eventRegistration) {
    const result = await registerEvent(db,eventRegistration[1],body);
    return result.error ? failure(result.error,result.status) : json({ok:true},result.status);
  }
  if (path === '/api/admin/events') {
    const result = await saveEvent(db,body);
    return result.error ? failure(result.error) : json(result);
  }
  const start = body.starts_at;
  const now = Date.now();
  if(path==='/api/admin/weekly') return weeklyAction(env,body);
  if (path === '/api/bookings' || path === '/api/admin/bookings') {
    const {status, error, reference} = await reserveAppointment(env, body, ctx, path==='/api/admin/bookings');
    if(status===201 && path==='/api/bookings') {
      await incrementMetric(db,'booking').catch(()=>console.warn('Booking metric unavailable'));
    }
    return error ? failure(error, status) : json({reference}, status);
  }
  if (path === '/api/admin/sms/retry') {
    if (!validId.test(clean(body.reference))) return failure('کد پیگیری معتبر نیست.');
    await dispatchBookingSms(env, body.reference, true);
    return json({ok:true});
  }
  if (path === '/api/admin/slots') {
    const length = body.length_minutes ?? 60;
    if (![45,60].includes(length) || !isScheduledStart(start, now)) {
      return failure('یک ساعت شروع بین ۸:۰۰ تا ۲۳:۰۰ در ۹۰ روز آینده انتخاب کنید.');
    }
    const result = await db.prepare(`
      INSERT INTO slots (starts_at,length_minutes)
      SELECT ?1,?2 WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE slot_start = ?1)
      ON CONFLICT(starts_at) DO UPDATE SET length_minutes = excluded.length_minutes
    `).bind(start, length).run();
    return result.meta.changes ? json({ok:true}) : failure('این زمان رزرو شده است.', 409);
  }
  if (path === '/api/admin/slots/remove') {
    if (!isScheduledStart(start, now)) return failure('یک ساعت شروع معتبر انتخاب کنید.');
    const result = await db.prepare(`
      INSERT INTO closed_slots (starts_at)
      SELECT ?1 WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE slot_start = ?1)
      ON CONFLICT(starts_at) DO NOTHING
    `).bind(start).run();
    return result.meta.changes ? json({ok:true}) : failure('این ساعت بسته یا رزرو شده است.', 409);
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
    `).bind(body.reference).run();
    return result.meta.changes ? json({ok:true}) : failure('رزرو پیدا نشد.', 409);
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
    const englishFields = translation(body,{title:120,category:40,summary:350,body:14000});
    if (!englishFields) return failure('برای نسخه انگلیسی مقاله، همه فیلدهای انگلیسی را کامل کنید.');
    if (body.service_id && !serviceTopics.some(topic => topic.id === body.service_id)) {
      return failure('موضوع خدمت معتبر نیست.');
    }
    const serviceId = Object.hasOwn(body,'service_id') ? body.service_id || null :
      (await db.prepare('SELECT service_id FROM articles WHERE id = ?').bind(id).first())?.service_id ?? null;
    const published = body.published === true ? 1 : 0;
    const result = await db.prepare(`
      INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id)
      SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12
      WHERE ?6 = 0 OR ?12 IS NULL OR NOT EXISTS (
        SELECT 1 FROM articles WHERE published = 1 AND service_id = ?12 AND id <> ?1
      )
      ON CONFLICT(id) DO UPDATE SET title=excluded.title,category=excluded.category,
        summary=excluded.summary,body=excluded.body,published=excluded.published,updated_at=excluded.updated_at,
        title_en=excluded.title_en,category_en=excluded.category_en,summary_en=excluded.summary_en,body_en=excluded.body_en,
        service_id=excluded.service_id
    `).bind(id,title,category,summary,articleBody,published,now,...englishFields,serviceId).run();
    return result.meta.changes ? json({id}) : failure('برای این خدمت یک مقاله منتشر شده است. همان مقاله را ویرایش کنید یا پیوند آن را بردارید.', 409);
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
      if (url.pathname.startsWith('/media/videos/')) return await serveVideo(request,env,url.pathname.split('/').at(-1));
      if (['/robots.txt', '/sitemap.xml'].includes(url.pathname)) {
        const response = await crawlerFile(env,url.pathname);
        response.headers.set('Cache-Control','no-cache');
        return request.method === 'HEAD' ? new Response(null,response) : response;
      }
      if (url.pathname.length > 1 && url.pathname.endsWith('/') && !url.pathname.startsWith('//')) {
        url.pathname = url.pathname.replace(/\/+$/, '');
        return Response.redirect(url,308);
      }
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

// Attendance is an explicit decision. Time passing alone never creates an invitation.
const surveyDay = 86400000;
function surveyConfig(env) {
  const apiKey = env.MELI_CONSOLE_API_KEY?.trim();
  const id = env.MELI_SURVEY_BODY_ID?.trim();
  if (!apiKey || !/^[a-zA-Z0-9_-]+$/.test(apiKey) || !id || !/^[1-9]\d{0,9}$/.test(id) ||
      [env.MELI_BOOKING_BODY_ID,env.MELI_MANAGER_BODY_ID,env.MELI_STAFF_BODY_ID].some(v=>v?.trim()===id) ||
      canonicalOrigin(env)!=='https://shararehvalizadeh.com') return null;
  return {apiKey,bodyId:Number(id)};
}

export async function sendDueSurveys(env) {
  const config = surveyConfig(env);
  if (!config) return;
  const db = env.DB;
  const {results} = await db.prepare(`
    SELECT r.id,b.phone FROM session_reviews r JOIN bookings b ON b.reference=r.booking
    WHERE b.is_test=0 AND r.state='queued' AND r.due<=? AND r.due>?
    ORDER BY r.due LIMIT 12`).bind(Date.now(),Date.now()-surveyDay).all();
  for (const row of results) {
    const token = toHex(crypto.getRandomValues(new Uint8Array(10)));
    const claim = await db.prepare(`UPDATE session_reviews SET state='sending',digest=?,expires=?
      WHERE id=? AND state='queued'`).bind(await tokenDigest(token),Date.now()+7*surveyDay,row.id).run();
    if (!claim.meta.changes) continue;
    // Do not automatically retry ambiguous responses: the SMS may already be on the phone.
    let state = 'uncertain';
    try { state = (await sendSharedSms(config,row.phone,[token])).state; } catch {}
    await db.prepare("UPDATE session_reviews SET state=?,digest=CASE WHEN ?='failed' THEN NULL ELSE digest END WHERE id=? AND state='sending'")
      .bind(state,state,row.id).run();
  }
}

async function surveyAdmin(env,now) {
  const db=env.DB;
  const sessions=await db.prepare(`SELECT b.reference,b.name,b.slot_start,b.manual,r.due,w.state AS weekly,
    CASE WHEN r.state='sending' AND r.expires<? THEN 'uncertain' ELSE r.state END AS state
    FROM bookings b LEFT JOIN session_reviews r ON b.reference=r.booking LEFT JOIN weekly_followups w ON w.booking=b.reference
    WHERE b.is_test=0 AND b.slot_start+60000*b.duration_minutes<=? AND b.slot_start>?
    ORDER BY b.slot_start DESC`).bind(now+7*surveyDay-60000,now,now-surveyDay).all();
  const reviews=await db.prepare(`SELECT id,rating,comment,consent,visibility FROM session_reviews
    WHERE state='answered' ORDER BY answered_at DESC`).all();
  const weekly=await db.prepare(`SELECT b.name,w.booking,w.due,w.state FROM weekly_followups w JOIN bookings b ON b.reference=w.booking
    WHERE w.state='queued' OR w.updated>? ORDER BY w.due`).bind(now-surveyDay).all();
  return {weekly:weekly.results,weeklyReady:Boolean(weeklyConfig(env)),ready:Boolean(surveyConfig(env)),sessions:sessions.results,reviews:reviews.results};
}

async function surveyAction(env,path,body) {
  const db=env.DB, now=Date.now();
  if (path==='/api/admin/attendance') {
    if (!['queued','skipped'].includes(body.state) || typeof body.reference!=='string') return failure('درخواست نامعتبر است.');
    const saved=await db.prepare(`INSERT INTO session_reviews(id,booking,state,due)
      SELECT ?,reference,?,slot_start+7200000 FROM bookings
      WHERE reference=? AND is_test=0 AND slot_start+duration_minutes*60000<=? AND slot_start>?
      ON CONFLICT(booking) DO UPDATE SET state=excluded.state WHERE state IN ('queued','skipped','failed')`)
      .bind(crypto.randomUUID(),body.state,body.reference,now,now-surveyDay).run();
    return saved.meta.changes ? json({ok:true}) : failure('جلسه هنوز تمام نشده یا مهلت تغییر وضعیت گذشته است.',409);
  }
  if(path==='/api/admin/reviews'){
    if(!['public','hidden'].includes(body.visibility) || typeof body.id!=='string') return failure('درخواست نامعتبر است.');
    const result=await db.prepare(`UPDATE session_reviews SET visibility=? WHERE id=? AND state='answered'
      AND (consent=1 OR ?='hidden')`).bind(body.visibility,body.id,body.visibility).run();
    return result.meta.changes ? json({ok:true}) : failure('اجازه انتشار وجود ندارد.',403);
  }
  const invalid=()=>failure('کد معتبر نیست، قبلاً استفاده شده یا مهلت آن گذشته است.',404);
  if(typeof body.token!=='string'|| !/^(?:[a-f0-9]{20}|[a-f0-9]{32})$/.test(body.token)) return invalid();
  const hash=await tokenDigest(body.token);
  const valid="digest=? AND expires>? AND due<=? AND state IN ('submitted','sending','uncertain')";
  if(path==='/api/survey/check') return await db.prepare('SELECT id FROM session_reviews WHERE '+valid)
    .bind(hash,now,now).first() ? json({ok:true}) : invalid();
  const comment=typeof body.comment==='string'?body.comment.trim():'';
  if(!Number.isInteger(body.rating)||body.rating<1||body.rating>5||!comment||comment.length>1200)
    return failure('امتیاز و متن نظر را بررسی کنید.');
  const saved=await db.prepare(`UPDATE session_reviews SET state='answered',digest=NULL,answered_at=?,rating=?,comment=?,consent=?
    WHERE ${valid}`).bind(now,body.rating,comment,body.consent===true?1:0,hash,now,now).run();
  return saved.meta.changes ? json({ok:true}) : invalid();
}

function weeklyConfig(env) {
  const id=env.MELI_FOLLOWUP_BODY_ID?.trim();
  const apiKey=env.MELI_CONSOLE_API_KEY?.trim();
  if (!id || !/^[1-9]\d{0,9}$/.test(id) || !apiKey || !/^[a-zA-Z0-9_-]+$/.test(apiKey) ||
      canonicalOrigin(env)!=='https://shararehvalizadeh.com' ||
      [env.MELI_BOOKING_BODY_ID,env.MELI_MANAGER_BODY_ID,env.MELI_STAFF_BODY_ID,env.MELI_SURVEY_BODY_ID].some(v=>v?.trim()===id)) return null;
  return {apiKey,bodyId:Number(id)};
}

async function weeklyAction(env,body) {
  const now=Date.now();
  if(typeof body.reference!=='string') return failure('نوبت نامعتبر است.');
  if(body.cancel===true){
    const changed=await env.DB.prepare("UPDATE weekly_followups SET state='cancelled',updated=? WHERE booking=? AND state='queued'")
      .bind(now,body.reference).run();
    return changed.meta.changes ? json({ok:true}) : failure('یادآوری در صف نیست.',409);
  }
  if(body.attendedWithConsent!==true || !weeklyConfig(env)) return failure('حضور، رضایت و تنظیم الگو الزامی است.');
  const result=await env.DB.prepare(`INSERT INTO weekly_followups(booking,due,state,updated)
    SELECT reference,slot_start+?,'queued',? FROM bookings
    WHERE reference=? AND is_test=0 AND slot_start+duration_minutes*60000<=? AND slot_start>?
    ON CONFLICT(booking) DO UPDATE SET state='queued',updated=excluded.updated WHERE state='cancelled'`)
    .bind(7*surveyDay,now,body.reference,now,now-surveyDay).run();
  return result.meta.changes ? json({ok:true}) : failure('جلسه در بازه مجاز نیست یا یادآوری قبلاً ثبت شده است.',409);
}

export async function sendWeekly(env) {
  const db=env.DB, now=Date.now();
  const config=weeklyConfig(env);
  // Never send stale reminders after an outage or repeat an ambiguous provider request.
  await db.prepare("UPDATE weekly_followups SET state='uncertain' WHERE state='sending' AND updated<?").bind(now-60000).run();
  await db.prepare("UPDATE weekly_followups SET state='cancelled' WHERE state='queued' AND due<?").bind(now-3600000).run();
  if(!config) return;
  const {results}=await db.prepare(`SELECT w.booking,b.phone,b.slot_start FROM weekly_followups w
    JOIN bookings b ON b.reference=w.booking WHERE w.state='queued' AND w.due<=? AND b.is_test=0 ORDER BY w.due LIMIT 20`).bind(now).all();
  for(const row of results){
    const claimed=await db.prepare(`UPDATE weekly_followups SET updated=?,state=CASE WHEN EXISTS(
      SELECT 1 FROM bookings WHERE phone=? AND slot_start>? AND is_test=0
    ) THEN 'superseded' ELSE 'sending' END WHERE booking=? AND state='queued' RETURNING state`)
      .bind(Date.now(),row.phone,row.slot_start,row.booking).first();
    if(claimed?.state!=='sending') continue;
    let state='uncertain';
    try { state=(await sendSharedSms(config,row.phone,[appointmentDate.format(row.slot_start)])).state; } catch {}
    await db.prepare("UPDATE weekly_followups SET state=?,updated=? WHERE booking=? AND state='sending'")
      .bind(state,Date.now(),row.booking).run();
  }
}
