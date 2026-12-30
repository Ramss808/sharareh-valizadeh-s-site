import site from '../dist/server/index.js';
import {openDatabase} from '../parspack/storage.mjs';
import {mkdtemp} from 'node:fs/promises';
import assert from 'node:assert/strict';

const DB = await openDatabase(await mkdtemp('/tmp/search-'));
const origin = 'https://shararehvalizadeh.com';
const env = {DB, SITE_ORIGIN:origin, SEO_PUBLIC:'false'};
const get = (path, method='GET') => site.fetch(new Request(new URL(path,origin),{method}),env,{});
assert.match(await (await get('/robots.txt')).text(), /Disallow: \/\s*$/);
assert.equal((await get('/sitemap.xml')).status,404);
assert.match((await get('/')).headers.get('X-Robots-Tag'),/^noindex/);
env.SEO_PUBLIC='true';
assert.ok((await (await get('/robots.txt')).text()).includes('Sitemap: '+origin+'/sitemap.xml'));
for (const path of ['/survey','/manage','/therapy-room','/en/therapy-room','/api/booking-options','/missing']) {
  assert.match((await get(path)).headers.get('X-Robots-Tag'),/^noindex/,path);
}
assert.equal((await get('/services/')).headers.get('location'), origin+'/services');
const xml = await (await get('/sitemap.xml')).text();
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
assert.ok(urls.includes(origin+'/') && urls.includes(origin+'/en') && urls.includes(origin+'/services'));
assert.equal(new Set(urls).size,urls.length);
let guides=0;
const links=new Set();
for (const url of urls) {
  const page = await get(url);
  assert.equal(page.status,200,url);
  assert.match(page.headers.get('X-Robots-Tag'),/^index, follow/,url);
  const html=await page.text();
  assert.ok(html.includes('rel="canonical" href="'+url+'"'),url);
  assert.equal([...html.matchAll(/<h1\b/g)].length,1,url);
  if (url === origin + '/services' || url === origin + '/articles/first-session') {
    for (const mode of ['in-person','online','phone','couples-in-person']) {
      assert.ok(html.includes('href="/booking#' + mode + '"'), url);
    }
  }
  if (url === origin + '/articles/guide-couples-therapy') {
    assert.match(html, /<title>زوج‌درمانی در مشهد/);
    assert.ok(html.includes('href="/booking#couples-in-person"'));
    assert.ok(html.includes('وقتی یکی اصرار'));
  }
  for (const [slug,phrase] of Object.entries({
    'couples-therapy':'همسرم نمی‌خواهد',
    'marriage-counseling':'مسئولیت‌ها مشترک است',
    'anxiety-stress-depression':'نگرانی شبانه'
  })) {
    if(url.endsWith('/articles/guide-'+slug)){
      assert.equal(html.includes(phrase),!url.includes('/en/'),url);
      assert.ok(html.includes('href="/booking#in-person"') || url.includes('/en/'),url);
    }
  }
  const graph=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  const person=graph.find(x=>x['@type']==='Person');
  assert.deepEqual(person.sameAs,[
    'https://my.pcoiran.ir/member/62374/79ee1c0c-0889-46ea-a16c-fa9aad6f01b1/',
    'https://ravandarman.com/doctor/80721-sharareh-valizadeh',
    'https://www.instagram.com/valizadeh_psychologist/'
  ]);
  assert.equal(person.hasCredential.url,person.sameAs[0]);
  if(url===origin+'/' || url===origin+'/en'){
    assert.equal(person.hasCredential.recognizedBy.name,'سازمان نظام روان‌شناسی و مشاوره ایران');
    assert.ok(html.includes('href="#visit"') && html.includes('id="visit"'));
    assert.ok(html.includes('href="'+(url===origin+'/'?'':'/en')+'/booking#couples-in-person"'));
    for(const link of person.sameAs) assert.ok(html.includes('href="'+link+'"'),url);
    assert.ok(html.includes(url===origin+'/'?'استعلام پروانه ۲۲۴۵۴':'Verify license 22454'));
  }
  if(url.includes('/articles/guide-')){
    guides++;
    const record=graph.find(x=>x['@type']==='Article');
    assert.equal(graph.find(x=>x['@type']==='WebPage').mainEntity['@id'],record['@id']);
    const root = url.includes("/en/") ? "/en" : "/";
    for (const id of ["about","visit"]) assert.ok(html.includes(`href="${root}#${id}"`),url);
    assert.ok(record.citation.length>0,url);
    for(const ref of record.citation) assert.ok(html.includes('href="'+ref.url+'"'),url);
    assert.ok(html.includes(url.includes('/en/')?'Related reading':'مطالعه مرتبط'),url);
    assert.ok(!html.includes('doi.org/10.1037/a0012584'));
  }
  if(url===origin+'/en') assert.ok(html.includes('<h1>Sharareh Valizadeh<br><em>Psychologist in Mashhad</em></h1>'));
  const pageInfo=graph.find(x=>x['@type']==='WebPage');
  assert.equal(pageInfo.url,url);
  assert.equal(pageInfo.isPartOf['@id'],origin+'/#website');
  assert.match(html,/<meta name="robots" content="index,follow">/);
  const office=graph.find(x=>x['@type']==='LocalBusiness');
  if (office) {
    assert.equal(office.hasMap,'https://nshn.ir/af_b1VS1yJFtav');
    assert.deepEqual(office.geo,{'@type':'GeoCoordinates',latitude:36.30851647,longitude:59.55739096});
    if(!url.endsWith('/booking')){
      assert.ok(html.includes('href="'+office.hasMap+'"'),url);
      assert.ok(html.includes('maps/dir/?api=1&amp;destination=36.30851647,59.55739096'),url);
    }
  }
  if(url.endsWith('/booking')){
    const english=url.endsWith('/en/booking');
    assert.ok(html.includes('id="visit-link" href="'+(english?'/en':'/')+'#visit"'));
    assert.ok(pageInfo.name.includes(english?'Mashhad':'مشهد'));
    const practice=graph.find(x=>x['@type']==='LocalBusiness');
    assert.ok(practice.address.streetAddress);
    assert.ok(pageInfo.about.some(x=>x['@id']===practice['@id']));
  }
  if(url===origin+'/services'){
    assert.ok(html.includes("جلسه فردی بگیرم یا زوج‌درمانی؟") && html.includes('href="#visit"'));
    assert.ok(html.includes('برای جلسه اول'));
    assert.equal(graph.find(x=>x['@type']==='BreadcrumbList').itemListElement.at(-1).item,url);
  }
  if(url===origin+'/') {
    assert.ok(graph.some(x=>x['@type']==='LocalBusiness' && x.address.addressLocality==='مشهد' && !x.founder));
    assert.match(html, /<title>شراره ولی زاده .*مشهد/);
    assert.ok(html.includes('<h1>شراره ولی زاده<br><em>روانشناس در مشهد</em></h1>'));
    assert.ok(html.includes('شراره ولیزاده') && html.includes('روانشناس در مشهد'));
  }
  for(const [,target] of html.matchAll(/<a [^>]*href="(\/[^"]*)"/g)) links.add(target.split('#')[0]);
}
assert.equal(guides,26);
for(const id of ['emotional-affair','emotional-dependence','after-breakup','self-esteem','schema-therapy']){
  const path='/articles/'+id;
  assert.ok(urls.includes(origin+path));
  const html=await (await get(path)).text();
  for(const key of ['article-sources','/booking#in-person','/booking#online']) assert.ok(html.includes(key),id);
}
for(const link of links) assert.ok((await get(link,'HEAD')).status<400,link);
await DB.prepare("UPDATE articles SET published=0 WHERE service_id='couples-therapy'").run();
const remaining=await (await get('/articles/guide-marriage-counseling')).text();
assert.ok(!remaining.includes('/articles/guide-couples-therapy'));
console.log(urls.length,'indexable pages and',links.size,'internal links passed');
