import site,{sendWeekly,sendDueSurveys} from '../dist/server/index.js';
import {openDatabase} from '../parspack/storage.mjs';
import {mkdtemp} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const DB=await openDatabase(await mkdtemp('/tmp/survey-'));
const origin='https://shararehvalizadeh.com';
const env={DB,SITE_ORIGIN:origin,SEO_PUBLIC:'true',ADMIN_IDENTITY_PROVIDER:'local-password',
  MELI_CONSOLE_API_KEY:'fake',MELI_SURVEY_BODY_ID:'123456'};
const start=Date.parse('2027-01-01T20:00:00+03:30');
let now=start-3600000;
Date.now=()=>now;
const token='a'.repeat(64);
await DB.prepare('INSERT INTO admin_sessions(token_digest,identity,expires_at) VALUES (?,?,?)')
.bind(createHash('sha256').update(token).digest('hex'),'local-admin',start+864000000).run();
function request(path,data,admin=false){
  const headers={Origin:origin,'Content-Type':'application/json'};
  if(admin) headers.Cookie='__Host-vali-admin='+token;
  return site.fetch(new Request(origin+path,{method:data?'POST':'GET',headers,body:JSON.stringify(data)}),env,{waitUntil(t){tasks.push(t)}});
}
const calls=[];
globalThis.fetch=async (url,options)=>{
  calls.push(JSON.parse(options.body));
  return Response.json({recId:12345678});
};
const tasks=[];
env.MELI_FOLLOWUP_BODY_ID='321456';
const manual={name:'مراجع نمونه',phone:'09111111111',starts_at:start,modality:'online',coordination:'private'};
assert.equal((await request('/api/admin/bookings',manual)).status,403);
const a=await request('/api/admin/bookings',manual,true);
assert.equal(a.status,201);
const {reference}=await a.json();
assert.equal((await request('/api/bookings',manual)).status,409);
const record=await DB.prepare('SELECT * FROM bookings WHERE reference=?').bind(reference).first();
assert.equal(record.manual,1);
assert.equal(record.coordination,'private');
async function other(n,phone){
  const res=await request('/api/bookings',{...manual,starts_at:start+n*3600000,phone,manual:true});
  assert.equal(res.status,201);
  const ref=(await res.json()).reference;
  const row=await DB.prepare('SELECT * FROM bookings WHERE reference=?').bind(ref).first();
  assert.equal(row.manual,0);
  assert.equal(row.coordination,'');
  return ref;
}
const second=await other(1,'09222222222');
const third=await other(2,'09333333333');
await other(3,'09333333333');
await Promise.all(tasks);
const plan=ref=>request('/api/admin/weekly',{reference:ref,attendedWithConsent:true},true);
assert.equal((await plan(reference)).status,409);
now=start+3600000;
assert.equal((await plan(reference)).status,200);
assert.equal((await plan(reference)).status,409);
assert.equal((await request('/api/admin/attendance',{reference,state:'queued'},true)).status,200);
now=start+7200000;
await sendDueSurveys(env);
assert.equal(calls[0].bodyId,123456);
assert.equal((await plan(second)).status,200);
now+=3600000;
assert.equal((await plan(third)).status,200);
now=start+7*86400000-1;
await sendWeekly(env);
assert.equal(calls.length,1);
now++;
await Promise.all([sendWeekly(env),sendWeekly(env)]);
assert.equal(calls.length,2);
assert.equal(calls[1].bodyId,321456);
assert.equal(calls[1].to,manual.phone);
now+=3600000;
await sendWeekly(env);
assert.equal(calls[2].to,'09222222222');
now+=3600000;
await sendWeekly(env);
assert.equal(calls.length,3);
assert.equal((await DB.prepare('SELECT state FROM weekly_followups WHERE booking=?').bind(third).first()).state,'superseded');
console.log('Weekly and manual booking PASS');
