import { localized, localePath, languageCode, persianContent, textFor, translation } from './localization.js';
import { iranMobile } from './checkout.js';

export function clean(value) { return typeof value === 'string' ? value.trim() : ''; }
export const validId = /^[a-z0-9-]{1,64}$/;

export const htmlEscape = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[char]);

const eventDates = Object.fromEntries(['fa','en'].map(locale => [locale,
  new Intl.DateTimeFormat(languageCode(locale), {timeZone:'Asia/Tehran',dateStyle:'full',timeStyle:'short'})
]));
export const eventFields = ['title','description','venue'];
export const videoFields = ['title','description'];

export function localizedVideo(video, locale) {
  if (video.id === 'homepage-introduction' && !video.title_en && !video.description_en) {
    return localized({...video,title_en:'Meet Sharareh Vali Zadeh',
      description_en:'An introduction to Sharareh Vali Zadeh, psychologist and counselor in Mashhad. This video is in Persian.'},locale,videoFields);
  }
  return localized(video,locale,videoFields);
}
const emailPattern = /^[a-z0-9_+.%'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
export const videoLimit = 25 * 1024 * 1024;
const videoMime = {mp4:'video/mp4',webm:'video/webm'};

export async function publishedEvents(db, now = Date.now()) {
  const {results} = await db.prepare(
    'SELECT * FROM events WHERE published = 1 AND starts_at > ? ORDER BY starts_at'
  ).bind(now).all();
  return results;
}

export async function saveEvent(db, body) {
  const id = clean(body.id) || crypto.randomUUID();
  const title = clean(body.title);
  const description = clean(body.description);
  const venue = clean(body.venue);
  const englishFields = translation(body,{title:120,description:6000,venue:200});
  if (!englishFields) return {error:'برای نسخه انگلیسی رویداد، هر سه فیلد انگلیسی را کامل کنید.'};
  const format = body.format;
  const start = body.starts_at;
  const now = Date.now();
  if (!validId.test(id) || !title || title.length > 120 || !description || description.length > 6000 ||
      !venue || venue.length > 200 || !['online','in-person'].includes(format) ||
      !Number.isSafeInteger(start) || start <= 0 || !Number.isFinite(new Date(start + 210 * 60_000).getTime()) ||
      (body.published === true && body.registration_open === true && start <= now)) {
    return {error:'عنوان، توضیح، محل یا بستر و زمان رویداد را بررسی کنید. ثبت‌نام برای رویداد گذشته باز نمی‌شود.'};
  }
  await db.prepare(`
    INSERT INTO events (id,title,description,starts_at,format,venue,free,registration_open,published,updated_at,title_en,description_en,venue_en)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,
    starts_at=excluded.starts_at,format=excluded.format,venue=excluded.venue,free=excluded.free,
    registration_open=excluded.registration_open,published=excluded.published,updated_at=excluded.updated_at,
    title_en=excluded.title_en,description_en=excluded.description_en,venue_en=excluded.venue_en
  `).bind(id,title,description,start,format,venue,Number(body.free === true),
    Number(body.registration_open === true),Number(body.published === true),now,...englishFields).run();
  return {id};
}

export async function registerEvent(db, id, body) {
  const first = clean(body.first_name);
  const last = clean(body.last_name);
  const phone = iranMobile(body.phone);
  const email = clean(body.email).toLowerCase();
  if (!validId.test(id) || !first || !last || first.length > 80 || last.length > 80 ||
      !phone || email.length > 254 || !emailPattern.test(email)) {
    return {error:'نام، نام خانوادگی، شماره همراه ایرانی و ایمیل معتبر را وارد کنید.',status:400};
  }
  const now = Date.now();
  const result = await db.prepare(`
    INSERT INTO event_registrations (event_id,first_name,last_name,phone,email,registered_at)
    SELECT id,?,?,?,?,? FROM events WHERE id = ? AND published = 1 AND registration_open = 1 AND starts_at > ?
    ON CONFLICT DO NOTHING
  `).bind(first,last,phone,email,now,id,now).run();
  return result.meta.changes ? {status:201} :
    {status:409,error:'ثبت‌نام انجام نشد. ممکن است قبلاً ثبت‌نام کرده باشید یا ثبت‌نام رویداد بسته شده باشد.'};
}

export function eventCards(events, locale = 'fa') {
  const t = value => textFor(locale,value);
  if (!events.length) return '<div class="board-empty"><p>' + t('فعلاً رویدادی اعلام نشده است.') + '</p></div>';
  return '<div class="event-grid">' + events.map(row => {
    const event = localized(row,locale,eventFields);
    const attrs = persianContent(locale,event);
    return '<article class="event-note"><span class="pin" aria-hidden="true"></span><p class="event-meta">' +
      t(event.format === 'online' ? 'آنلاین' : 'حضوری') + (event.free ? ' · ' + t('رایگان') : '') + '</p><h2' + attrs + '>' +
      htmlEscape(event.title) + '</h2><p>' + htmlEscape(eventDates[locale].format(event.starts_at)) + '</p><p' + attrs + '>' +
      htmlEscape(event.venue) + '</p><a class="quiet" href="' + localePath(locale,'/events/' + encodeURIComponent(event.id)) + '">' +
      t(event.registration_open ? 'جزئیات و ثبت‌نام' : 'جزئیات رویداد') + '</a></article>';
  }).join('') + '</div>';
}

export function eventDetails(event, locale = 'fa') {
  const t = value => textFor(locale,value);
  const attrs = persianContent(locale,event);
  const canRegister = event.registration_open && event.starts_at > Date.now();
  return '<section class="wrap page post event-detail"><a class="quiet" href="' + localePath(locale,'/events') + '">' +
    t('برد رویدادها') + '</a>' + (attrs ? '<p class="notice">This event description is available in Persian.</p>' : '') + '<h1' + attrs + '>' + htmlEscape(event.title) + '</h1><p class="event-meta">' +
    t(event.format === 'online' ? 'آنلاین' : 'حضوری') + (event.free ? ' · ' + t('رایگان') : '') + '</p><p>' +
    htmlEscape(eventDates[locale].format(event.starts_at)) + '</p><p' + attrs + '>' + htmlEscape(event.venue) +
    '</p><p class="body"' + attrs + '>' + htmlEscape(event.description) + '</p>' +
    (canRegister ? `<form id="event-registration" class="panel event-registration" data-event-id="${htmlEscape(event.id)}">
      <h2>${t('ثبت‌نام رویداد')}</h2>
      <label class="field">${t('نام')}<input name="first_name" autocomplete="given-name" maxlength="80" required></label>
      <label class="field">${t('نام خانوادگی')}<input name="last_name" autocomplete="family-name" maxlength="80" required></label>
      <label class="field">${t('شماره همراه ایرانی')}<input name="phone" type="tel" autocomplete="tel" dir="ltr" maxlength="26" required></label>
      <label class="field">${t('ایمیل')}<input name="email" type="email" autocomplete="email" dir="ltr" maxlength="254" required></label>
      <p class="note">${t('اطلاعات تماس برای هماهنگی همین رویداد در اختیار مدیر سایت قرار می‌گیرد.')}</p>
      <button class="btn" type="submit">${t('ثبت‌نام')}</button>
    </form><p id="event-registration-status" class="notice" role="status" hidden></p>` :
    '<p class="notice">' + t('ثبت‌نام این رویداد بسته است.') + '</p>') + '</section>';
}

export async function publishedVideos(db) {
  return (await db.prepare('SELECT * FROM videos WHERE published = 1 ORDER BY updated_at DESC').all()).results;
}

function externalVideo(value) {
  let url;
  try {url = new URL(value);} catch {return null;}
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const host = url.hostname.replace(/^www\./,'');
  if (host === 'aparat.com') {
    const id = url.pathname.match(/^\/v\/([a-z0-9]{3,30})\/?$/i)?.[1];
    if (id) return {provider:'aparat',source:id};
  }
  if (['youtube.com','m.youtube.com','youtu.be'].includes(host)) {
    const id = host === 'youtu.be' ? url.pathname.slice(1) :
      url.searchParams.get('v') ?? url.pathname.match(/^\/(?:shorts|embed)\/([\w-]+)\/?$/)?.[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(id ?? '')) return {provider:'youtube',source:id};
  }
  return null;
}

export function videoPlayer(video) {
  if (video.provider === 'upload') return '<video class="video-player" controls playsinline preload="metadata" src="/media/videos/' +
    encodeURIComponent(video.id) + '"></video>';
  const id = encodeURIComponent(video.source);
  const src = video.provider === 'aparat' ? 'https://www.aparat.com/video/video/embed/videohash/' + id + '/vt/frame' :
    'https://www.youtube-nocookie.com/embed/' + id;
  return '<iframe class="video-player" title="' + htmlEscape(video.title) + '" src="' + src +
    '" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
}

export function sourceLink(video) {
  if (video.provider === 'aparat') return 'https://www.aparat.com/v/' + encodeURIComponent(video.source);
  if (video.provider === 'youtube') return 'https://www.youtube.com/watch?v=' + encodeURIComponent(video.source);
  return '';
}

export async function saveVideo(env, data) {
  const id = clean(data.get('id')) || crypto.randomUUID();
  const title = clean(data.get('title'));
  const description = clean(data.get('description'));
  const url = clean(data.get('url'));
  const published = data.get('published') === 'true';
  const englishFields = translation(Object.fromEntries(data),{title:120,description:6000});
  if (!englishFields) return {error:'برای نسخه انگلیسی ویدیو، عنوان و توضیح انگلیسی را کامل کنید.'};
  const file = data.get('video');
  if (!validId.test(id) || !title || title.length > 120 || !description || description.length > 6000 ||
      (file?.size && url)) return {error:'عنوان و توضیح را وارد کنید و یک فایل یا یک لینک ویدیو انتخاب کنید.'};
  const existing = await env.DB.prepare('SELECT * FROM videos WHERE id = ?').bind(id).first();
  let provider = existing?.provider;
  let source = existing?.source;
  let uploadedKey;
  if (file?.size) {
    if (!env.VIDEOS) return {error:'فضای بارگذاری فعال نیست. از لینک آپارات یا یوتیوب استفاده کنید.'};
    const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer());
    const mp4 = bytes.length >= 12 && String.fromCharCode(...bytes.slice(4,8)) === 'ftyp';
    const webm = bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    if (file.size > videoLimit || (!mp4 && !webm)) return {error:'فایل باید MP4 یا WebM و حداکثر ۲۵ مگابایت باشد.'};
    provider = 'upload';
    source = uploadedKey = id + '/' + crypto.randomUUID() + (mp4 ? '.mp4' : '.webm');
    await env.VIDEOS.put(source, await file.arrayBuffer(), {httpMetadata:{contentType:videoMime[mp4 ? 'mp4':'webm']}});
  } else if (url) {
    const linked = externalVideo(url);
    if (!linked) return {error:'لینک مستقیم یک ویدیوی آپارات یا یوتیوب را وارد کنید.'};
    ({provider,source} = linked);
  }
  if (!provider) return {error:'یک فایل ویدیو یا لینک آپارات یا یوتیوب وارد کنید.'};
  try {
    const now = Math.max(Date.now(), (existing?.updated_at ?? 0) + 1);
    const statement = existing ? env.DB.prepare(`
      UPDATE videos SET title=?,description=?,provider=?,source=?,published=?,updated_at=?,title_en=?,description_en=? WHERE id=? AND updated_at=?
    `).bind(title,description,provider,source,Number(published),now,...englishFields,id,existing.updated_at) :
      env.DB.prepare('INSERT INTO videos (title,description,provider,source,published,updated_at,title_en,description_en,id) VALUES (?,?,?,?,?,?,?,?,?)')
        .bind(title,description,provider,source,Number(published),now,...englishFields,id);
    if (!(await statement.run()).meta.changes) {
      if (uploadedKey) await env.VIDEOS.delete(uploadedKey);
      return {error:'این ویدیو هم‌زمان تغییر کرده است. فهرست را دوباره بارگذاری کنید.'};
    }
  } catch (error) {
    if (uploadedKey) await env.VIDEOS.delete(uploadedKey).catch(() => {});
    throw error;
  }
  if (existing?.provider === 'upload' && existing.source !== source && env.VIDEOS) {
    await env.VIDEOS.delete(existing.source).catch(() => {});
  }
  return {id};
}

export async function serveVideo(request, env, id) {
  const missing = () => new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  if (!env.VIDEOS || !validId.test(id)) return missing();
  const item = await env.DB.prepare("SELECT source FROM videos WHERE id = ? AND published = 1 AND provider = 'upload'").bind(id).first();
  if (!item) return missing();
  const entry = await env.VIDEOS.head(item.source);
  if (!entry) return missing();
  const headers = new Headers({'Content-Type':entry.httpMetadata?.contentType ?? 'video/mp4',
    'Accept-Ranges':'bytes','Cache-Control':'no-cache','ETag':entry.httpEtag,
    'X-Content-Type-Options':'nosniff'});
  const requestRange = request.headers.get('Range');
  let range;
  if (requestRange) {
    const match = requestRange.match(/^bytes=(\d*)-(\d*)$/);
    if (match && (match[1] || match[2])) {
      const first = match[1] ? Number(match[1]) : Math.max(0,entry.size - Number(match[2]));
      const last = match[1] && match[2] ? Math.min(Number(match[2]),entry.size-1) : entry.size-1;
      if (Number.isSafeInteger(first) && Number.isSafeInteger(last) && first <= last && first < entry.size) range = {offset:first,length:last-first+1};
    }
    if (!range) {
      headers.set('Content-Range','bytes */' + entry.size);
      return new Response(null,{status:416,headers});
    }
    headers.set('Content-Range','bytes ' + range.offset + '-' + (range.offset + range.length - 1) + '/' + entry.size);
  }
  headers.set('Content-Length',String(range?.length ?? entry.size));
  if (request.method === 'HEAD') return new Response(null,{status:range ? 206 : 200,headers});
  const object = await env.VIDEOS.get(item.source,range ? {range} : undefined);
  return object ? new Response(object.body,{status:range ? 206 : 200,headers}) : missing();
}
