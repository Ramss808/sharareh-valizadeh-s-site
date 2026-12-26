import site,{sendDueSurveys} from '../dist/server/index.js';
import {openDatabase} from '../parspack/storage.mjs';
import {mkdtemp} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const DB=await openDatabase(await mkdtemp('/tmp/survey-'));
const origin='https://shararehvalizadeh.com';
const env={DB,SITE_ORIGIN:origin,SEO_PUBLIC:'true',ADMIN_IDENTITY_PROVIDER:'local-password',
  MELI_CONSOLE_API_KEY:'fake',MELI_SURVEY_BODY_ID:'123456'};
const start=Date.parse('2027-01-01T20:00:00+03:30');
let now=start;
Date.now=()=>now;
const token='a'.repeat(64);
await DB.prepare('INSERT INTO admin_sessions(token_digest,identity,expires_at) VALUES (?,?,?)')
.bind(createHash('sha256').update(token).digest('hex'),'local-admin',start+864000000).run();
function request(path,data,admin=false){
  const headers={Origin:origin,'Content-Type':'application/json'};
  if(admin) headers.Cookie='__Host-vali-admin='+token;
  return site.fetch(new Request(origin+path,{method:data?'POST':'GET',headers,body:JSON.stringify(data)}),env,{});
}
const calls=[];
globalThis.fetch=async (url,options)=>{
  calls.push(JSON.parse(options.body));
  return Response.json({recId:12345678});
};
async function book(index){
  const t=start-index*3600000;
  await DB.prepare('INSERT INTO slots(starts_at,length_minutes) VALUES (?,60)').bind(t).run();
  await DB.prepare("INSERT INTO bookings(slot_start,reference,modality,name,phone,duration_minutes) VALUES (?,?,'online','Test','09111111111',45)").bind(t,'ref'+index).run();
}
for(let i=0;i<5;i++) await book(i);
const attend=(i,admin=true,state='queued')=>request('/api/admin/attendance',{reference:'ref'+i,state},admin);
assert.equal((await attend(0)).status,409);
now+=3600000;
assert.equal((await attend(0,false)).status,403);
assert.equal((await attend(0)).status,200);
assert.equal((await attend(1,true,'skipped')).status,200);
await sendDueSurveys(env);
assert.equal(calls.length,0);
now+=3600000;
await Promise.all([sendDueSurveys(env),sendDueSurveys(env)]);
assert.equal(calls.length,1);
assert.equal(calls[0].to,'09111111111');
const key=calls[0].args[0];
assert.match(key,/^[a-f0-9]{20}$/);
assert.equal((await request('/api/survey/check',{token:key})).status,200);
const data={token:key,rating:4,comment:'private review'};
assert.equal((await request('/api/survey',{...data,token:'b'.repeat(20)})).status,404);
const responses=await Promise.all([request('/api/survey',data),request('/api/survey',data)]);
assert.deepEqual(responses.map(r=>r.status).sort(),[200,404]);
const reviews=async()=> (await (await request('/api/admin',undefined,true)).json()).survey.reviews;
const publish=id=>request('/api/admin/reviews',{id,visibility:'public'},true);
assert.equal((await publish((await reviews())[0].id)).status,403);
await attend(2);
await sendDueSurveys(env);
const home=async()=> (await request('/')).text();
assert.equal((await request('/api/survey',{...data,token:calls[1].args[0],consent:true,comment:'review <script>'})).status,200);
assert.ok(!(await home()).includes('review &lt;script'));
assert.equal((await publish((await reviews()).find(r=>r.consent).id)).status,200);
assert.ok((await home()).includes('review &lt;script'));
assert.ok(!(await home()).includes(data.comment));
assert.ok(!(await (await request('/sitemap.xml')).text()).includes('/survey'));
assert.match((await request('/survey')).headers.get('X-Robots-Tag'),/noindex/);
await attend(3);
await sendDueSurveys(env);
now+=8*86400000;
assert.equal((await request('/api/survey/check',{token:calls[2].args[0]})).status,404);
console.log('Survey PASS');
