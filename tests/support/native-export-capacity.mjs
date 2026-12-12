import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {decodeJwt} from 'jose';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';

// The provider API alone creates/removes fictional capacity bytes. Read-only
// SQL exercises the exact RLS predicate and observes its real advisory lock.
export async function verifyNativeExportCapacity({target,admin,storage,objectKey,token,ciphertextBytes}){
 const bucket='crest-capacity-'+randomBytes(6).toString('hex'),uploaded=new Map(),clients=[];let created=false;
 const headers={authorization:'Bearer '+storage.adminToken,'content-type':'application/json'},api=async(path,method,body)=>fetch(storage.origin+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
 async function upload(bytes){
  const names=[];for(let remaining=bytes;remaining>0;){const size=Math.min(16777216,remaining),name='capacity_'+String(uploaded.size).padStart(4,'0')+'.bin',reply=await fetch(storage.origin+'/object/'+bucket+'/'+name,{method:'POST',headers:{authorization:'Bearer '+storage.adminToken,'content-type':'application/octet-stream','x-upsert':'false'},body:Buffer.alloc(size)});assert.equal(reply.status,200);uploaded.set(name,size);names.push(name);remaining-=size;}return names;
 }
 async function reader(){const client=new pg.Client({connectionString:target,connectionTimeoutMillis:5000,statement_timeout:15000});await client.connect();clients.push(client);await client.query('BEGIN READ ONLY');await client.query("SELECT set_config('request.jwt.claims',$1,true)",[JSON.stringify(decodeJwt(token))]);return client;}
 const predicate=client=>client.query("SELECT crest_private.native_export_storage_permit('crest-os-private-exports',$1,'write',$2::jsonb) AS allowed",[objectKey,JSON.stringify({mimetype:'application/jose+json',contentLength:ciphertextBytes})]);
 try{
  assert.equal((await api('/bucket','POST',{id:bucket,name:bucket,public:false,file_size_limit:16777216,allowed_mime_types:['application/octet-stream']})).status,200);created=true;
  const baseline=(await admin.query('SELECT metadata FROM storage.objects')).rows.reduce((sum,row)=>sum+Math.max(Number(row.metadata?.size??0),Number(row.metadata?.contentLength??0)),0),fill=750000000-baseline-2*ciphertextBytes;assert(Number.isSafeInteger(fill)&&fill>0);
  await upload(fill);
  const actual=(await admin.query('SELECT name,metadata FROM storage.objects WHERE bucket_id=$1',[bucket])).rows;assert.equal(actual.length,uploaded.size);for(const row of actual)assert.equal(Math.max(Number(row.metadata?.size??0),Number(row.metadata?.contentLength??0)),uploaded.get(row.name));
  const first=await reader();assert.equal((await predicate(first)).rows[0].allowed,true);const second=await reader(),pending=predicate(second);
  let blocked=false;const deadline=Date.now()+2000;while(Date.now()<deadline){const observed=(await admin.query("SELECT wait_event_type='Lock' AND wait_event='advisory' AS blocked FROM pg_stat_activity WHERE pid=$1",[second.processID])).rows[0];if(observed?.blocked){blocked=true;break;}await delay(20);}assert(blocked);
  await upload(2*ciphertextBytes);await first.query('COMMIT');assert.equal((await pending).rows[0].allowed,false);await second.query('COMMIT');
  console.log(JSON.stringify({nativeCapacityPredicate:true,limitBytes:750000000,firstAllowed:true,contenderBlocked:true,freshContenderRefused:true}));
 }finally{
  for(const client of clients){await client.query('ROLLBACK').catch(()=>{});await client.end();}
  if(created){const names=(await admin.query('SELECT name FROM storage.objects WHERE bucket_id=$1',[bucket])).rows.map(row=>row.name);if(names.length){const removed=await api('/object/'+bucket,'DELETE',{prefixes:names});assert.equal(removed.status,200);assert.equal((await removed.json()).length,names.length);}assert.equal((await admin.query('SELECT count(*)::integer AS n FROM storage.objects WHERE bucket_id=$1',[bucket])).rows[0].n,0);assert.equal((await api('/bucket/'+bucket,'DELETE')).status,200);}
 }
}
