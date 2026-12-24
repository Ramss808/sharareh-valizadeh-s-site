import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { isAbsolute } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import site, {sendDueSurveys,sendWeekly} from '../dist/server/index.js';
import { openDatabase, videoStorage } from './storage.mjs';

const { DATA_DIR, SITE_ORIGIN, ADMIN_INITIAL_PASSWORD } = process.env;
const publicUrl = new URL(SITE_ORIGIN);
if (publicUrl.protocol !== 'https:' || publicUrl.origin !== SITE_ORIGIN) {
  throw new Error('SITE_ORIGIN must be the HTTPS origin without a trailing slash');
}
if (!DATA_DIR || !isAbsolute(DATA_DIR) || !(await stat(DATA_DIR)).isDirectory()) {
  throw new Error('DATA_DIR must be an existing persistent directory');
}

process.umask(0o077);
const DB = await openDatabase(DATA_DIR);
const configuredAdmin = DB.prepare('SELECT id FROM admin_password WHERE id = 1').first();
if (!configuredAdmin) {
  if (!ADMIN_INITIAL_PASSWORD || ADMIN_INITIAL_PASSWORD.length < 14 || ADMIN_INITIAL_PASSWORD.length > 128) {
    throw new Error('Set ADMIN_INITIAL_PASSWORD to a strong password of 14–128 characters for first start');
  }
  const salt = randomBytes(24).toString('hex');
  const digest = pbkdf2Sync(ADMIN_INITIAL_PASSWORD, salt, 100000, 32, 'sha256').toString('hex');
  DB.prepare('INSERT OR IGNORE INTO admin_password (id,salt,digest) VALUES (1,?,?)').bind(salt, digest).run();
}

const { ADMIN_INITIAL_PASSWORD: _initialPassword, ...settings } = process.env;
delete process.env.ADMIN_INITIAL_PASSWORD;
const VIDEOS = videoStorage(DATA_DIR);
const introId = 'homepage-introduction';
if (!DB.prepare('SELECT id FROM videos WHERE id = ?').bind(introId).first()) {
  const source = introId + '/a383125a5becd8e8ee22d5ea07e34eb21345e3f292a4a056e5decf7ab5ceaa68.mp4';
  await VIDEOS.put(source, await readFile(new URL('../assets/home-introduction.mp4', import.meta.url)));
  DB.prepare(`
    INSERT INTO videos (id,title,description,provider,source,published,updated_at,title_en,description_en)
    VALUES (?,?,?,'upload',?,1,?,?,?) ON CONFLICT(id) DO NOTHING
  `).bind(
    introId, 'ویدیوی معرفی شراره ولی زاده', 'ویدیوی معرفی شراره ولی زاده، روان‌شناس و مشاور.',
    source, Date.now(), 'Meet Sharareh Vali Zadeh', 'An introduction to psychologist Sharareh Vali Zadeh.'
  ).run();
}
const env = { ...settings, DB, VIDEOS, ADMIN_IDENTITY_PROVIDER: 'local-password' };
const port = Number(process.env.PORT ?? 3000);

createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(SITE_ORIGIN);
    const target = new URL(incoming.url, 'http://localhost');
    url.pathname = target.pathname;
    url.search = target.search;
    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
    }
    const method = incoming.method;
    const request = new Request(url, {
      method,
      headers,
      ...(!['GET', 'HEAD'].includes(method) && { body: Readable.toWeb(incoming), duplex: 'half' }),
    });
    const ctx = { waitUntil(task) { Promise.resolve(task).catch(error => console.error(error.name)); } };
    const response = await site.fetch(request, env, ctx);
    outgoing.statusCode = response.status;
    for (const [name, value] of response.headers) {
      if (name !== 'set-cookie') outgoing.setHeader(name, value);
    }
    const cookies = response.headers.getSetCookie();
    if (cookies.length) outgoing.setHeader('Set-Cookie', cookies);
    if (method === 'HEAD' || !response.body) outgoing.end();
    else await pipeline(Readable.fromWeb(response.body), outgoing);
  } catch {
    if (outgoing.headersSent || outgoing.destroyed) outgoing.destroy();
    else outgoing.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('درخواست انجام نشد.');
  }
}).listen(port, '0.0.0.0');

// Persistent queue survives deploys and runs even with the admin dashboard closed.
async function surveyTick() {
  try { await Promise.all([sendDueSurveys(env),sendWeekly(env)]); }
  catch { console.error('Survey queue unavailable'); }
  finally { setTimeout(surveyTick, 30000).unref(); }
}
void surveyTick();
