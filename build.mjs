import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const entries = [
  ['/', 'index.html', 'text/html; charset=utf-8'],
  ['/style.css', 'style.css', 'text/css; charset=utf-8'],
  ['/app.js', 'app.js', 'text/javascript; charset=utf-8'],
  ['/vazirmatn.woff2', 'assets/vazirmatn.woff2', 'font/woff2'],
  ['/consulting-room.jpg', 'assets/consulting-room.jpg', 'image/jpeg'],
];

const assets = Object.fromEntries(await Promise.all(entries.map(async ([url,path,type]) =>
  [url, {type, data:(await readFile(path)).toString('base64')}]
)));
await mkdir('dist/server', {recursive:true});
await mkdir('dist/.openai', {recursive:true});
const worker = (await readFile('worker.js','utf8')).replace(
  "import { assets } from './assets.generated.js';", 'const assets = ' + JSON.stringify(assets) + ';'
);
await writeFile('dist/server/index.js', worker);
await cp('.openai/hosting.json','dist/.openai/hosting.json');
await cp('drizzle','dist/drizzle',{recursive:true});
