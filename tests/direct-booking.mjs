import site from '../dist/server/index.js';
import {openDatabase} from '../parspack/storage.mjs';
import {mkdtemp} from 'node:fs/promises';
import assert from 'node:assert/strict';
const DB=await openDatabase(await mkdtemp('/tmp/rs-')); const origin='https://shararehvalizadeh.com';const env={DB,SITE_ORIGIN:origin,MELI_CONSOLE_API_KEY:'fake',MELI_BOOKING_BODY_ID:'624900',MANAGER_SMS_PHONE:'09111111111',COUNSELOR_SMS_PHONE:'09222222222',ADMIN_IDENTITY_PROVIDER:'local-password'};
let calls=[],tasks=[];globalThis.fetch=async (u,o)=>{calls.push(JSON.parse(o.body));return Response.json({recId:12627705})};
const req=(path,body)=>site.fetch(new Request(origin+'/api/'+path,body?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),env,{waitUntil(t){tasks.push(t)}});
const slots=async()=>await (await req('slots?modality=online')).json();
const items=await slots();
const b={name:'سارا نمونه',phone:'+989333333333',modality:'online',starts_at:items[5].starts_at};
env.MELI_MANAGER_BODY_ID='627705';
let r=await Promise.all([req('bookings',b),req('bookings',b)]);
assert.deepEqual(r.map(s=>s.status).sort(),[201,409]);await Promise.all(tasks);
assert.equal(calls.length,3); assert.equal(new Set(calls.map(s=>s.to)).size,3);
const {reference}=await r.find(s=>s.status===201).json();
const customer=calls.find(s=>s.to==='09333333333');
const when=customer.args[0];
assert.ok(when);
for (const sms of calls) {
  if (sms.to===env.MANAGER_SMS_PHONE) {
    assert.equal(sms.bodyId,627705);
    assert.deepEqual(sms.args,[b.name,customer.to,when]);
  } else {
    assert.equal(sms.bodyId,624900);
    assert.deepEqual(sms.args,[when,reference]);
  }
}
assert.ok(!(await slots()).some(s=>s.starts_at===b.starts_at));
env.COUNSELOR_SMS_PHONE=env.MANAGER_SMS_PHONE;
assert.equal((await req('bookings',{...b,modality:'in-person',starts_at:items[6].starts_at})).status,201);
await Promise.all(tasks);assert.equal(calls.length,5);
assert.equal(calls.slice(3).find(s=>s.to===env.MANAGER_SMS_PHONE).bodyId,627705);
delete env.MELI_MANAGER_BODY_ID;
env.MELI_BOOKING_BODY_ID='';
assert.equal((await req('bookings',{...b,modality:'phone',starts_at:items[7].starts_at})).status,201);
await Promise.all(tasks);assert.equal(calls.length,5);
assert.equal((await DB.prepare("SELECT * FROM booking_notifications WHERE state = 'failed'").all()).results.length,2);
assert.equal((await req('bookings',{...b,starts_at:items[8].starts_at})).status,429);
await DB.prepare('DELETE FROM bookings').run();
assert.equal((await DB.prepare('SELECT * FROM booking_notifications').all()).results.length,0);
env.MELI_BOOKING_BODY_ID='624900';
assert.equal((await req('bookings',b)).status,201);
await Promise.all(tasks);
assert.equal(calls.length,7);
assert.ok(calls.slice(5).every(s=>s.bodyId===624900 && s.args.length===2 && !s.args.includes(b.name)));
console.log('PASS')

assert.equal((await req('admin')).status,403);
assert.equal((await req('metrics',{event:'booking'})).status,400);
for (const event of ['google','click','calendar','click']) {
  assert.equal((await req('metrics',{event})).status,200);
}
const totals=await DB.prepare('SELECT event,sum(total) AS n FROM daily_metrics GROUP BY event').all();
assert.equal(totals.results.find(row=>row.event==='click').n,2);
assert.ok(totals.results.some(row=>row.event==='booking' && row.n>=1));
console.log('Metrics PASS');
