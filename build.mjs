import { localizeShell } from './localize-shell.mjs';
import { access, cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const entries = [
  ['/', 'index.html', 'text/html; charset=utf-8'],
  ['/style.css', 'style.css', 'text/css; charset=utf-8'],
  ['/app.js', 'app.js', 'text/javascript; charset=utf-8'],
  ['/vazirmatn.woff2', 'assets/vazirmatn.woff2', 'font/woff2'],
  ['/localization.js', 'localization.js', 'text/javascript; charset=utf-8'],
  ['/calendar.js', 'calendar.js', 'text/javascript; charset=utf-8'],
  ['/home-video-poster.webp', 'assets/home-video-poster.webp', 'image/webp'],
  ['/content-admin.js', 'content-admin.js', 'text/javascript; charset=utf-8'],
  ['/vali-zadeh-mark.svg', 'assets/vali-zadeh-mark.svg', 'image/svg+xml'],
  ['/sharareh-valizadeh-logo.webp', 'assets/sharareh-valizadeh-logo.webp', 'image/webp'],
];

const portrait = 'assets/sharareh-vali-zadeh.jpg';
const hasPortrait = await access(portrait).then(() => true, error => {
  if (error.code === 'ENOENT') return false;
  throw error;
});
if (hasPortrait) entries.push(['/sharareh-vali-zadeh.jpg', portrait, 'image/jpeg']);

const assets = Object.fromEntries(await Promise.all(entries.map(async ([url,path,type]) =>
  [url, {type, data:(await readFile(path)).toString('base64')}]
)));
const page = Buffer.from(assets['/'].data, 'base64').toString('utf8');
assets['/'].data = Buffer.from(hasPortrait ? page.replace('<!-- hero-portrait -->',
  '<figure class="hero-photo portrait"><img src="/sharareh-vali-zadeh.jpg" alt="شراره ولی زاده" width="870" height="1080" fetchpriority="high"></figure>') :
  page.replace('class="wrap hero-grid"', 'class="wrap hero-grid no-portrait"')).toString('base64');

const englishPage = localizeShell(Buffer.from(assets['/'].data,'base64').toString('utf8'));
const englishShellData = Buffer.from(englishPage).toString('base64');

await mkdir('dist/server', {recursive:true});
await mkdir('dist/.openai', {recursive:true});
const specialties = (await readFile('services.js','utf8')).replace(/^export /gm, '');
const localeModule = (await readFile('localization.js','utf8')).replace(/^export /gm, '');
const adminAccess = (await readFile('access.js','utf8')).replace(/^export /gm, '');
const publishing = (await readFile('publishing.js','utf8')).replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
const checkout = (await readFile('checkout.js','utf8')).replace(/^export /gm, '');
const worker = (await readFile('worker.js','utf8')).replace(
  /^import \{ .* \} from '\.\/services\.js';/m, () => specialties
).replace(
  /^import \{ .* \} from '\.\/localization\.js';/m, () => localeModule
).replace(
  /^import \{ .* \} from '\.\/publishing\.js';/m, () => publishing
).replace(
  /^import \{ .* \} from '\.\/checkout\.js';/m, () => checkout
).replace(
  /^import \{ standaloneAdmin \} from '\.\/access\.js';/m, () => adminAccess
).replace(
  "import { assets } from './assets.generated.js';", 'const assets = ' + JSON.stringify(assets) + ';\nconst englishShellData = ' + JSON.stringify(englishShellData) + ';'
);
await writeFile('dist/server/index.js', worker);
await cp('.openai/hosting.json','dist/.openai/hosting.json');
await cp('drizzle','dist/drizzle',{recursive:true});
