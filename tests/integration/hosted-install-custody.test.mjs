import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash,randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import pg from 'pg';
import {S3Client} from '@aws-sdk/client-s3';
import {createHostedInstallCustody,withHostedInstallReservation} from '../../src/tooling/hosted-install-custody.ts';
import {schemaMigrationLock} from '../../src/security/schema-migration-lock.ts';
import {managedBackup169SourceProfile} from '../../src/tooling/managed-backup169-catalog.ts';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
import {currentAccounting175SourceProfile} from '../../src/tooling/current-accounting175-identity.ts';
import {recoveryCluster} from '../support/recovery-drill.mjs';

assert(process.env.CREST_TEST_HOSTED_INSTALL176===undefined||process.env.CREST_TEST_HOSTED_INSTALL176==='1');
const sourceProfile=process.env.CREST_TEST_HOSTED_INSTALL176==='1'?resolutionReference176SourceProfile:managedBackup169SourceProfile;
const signal=()=>new AbortController().signal;
const hash=value=>createHash('sha256').update(value).digest('hex');
const failure={message:'HOSTED_INSTALL_CUSTODY_REVIEW_REQUIRED'};
// Real SDK clients, separate read/write interfaces, no cloud credentials or
// network. This fixture tests protocol failure handling, not B2 availability.
function protocol(){
 const config={endpoint:'http://127.0.0.1:1',region:'us-east-005',maxAttempts:1,credentials:{accessKeyId:'fictional-key-only',secretAccessKey:'fictional-secret-only'}};
 const writer=new S3Client(config),reader=new S3Client(config),objects=new Map(),events=[];let lostIntent=false,lostCommit=false,truncate=false,readBroken=false;
 const read=(key,version)=>{const rows=objects.get(key)??[],item=rows.find(row=>row.version===version);assert(item);return item;};
 const put=(key,body,retention)=>{const item={body:Buffer.from(body),version:randomUUID(),retention};objects.set(key,[...(objects.get(key)??[]),item]);return item;};
 writer.send=async command=>{
  assert.equal(command.constructor.name,'PutObjectCommand');const input=command.input;events.push('write:'+input.Key);assert.equal(input.ObjectLockMode,'COMPLIANCE');assert.equal(input.ContentMD5,createHash('md5').update(input.Body).digest('base64'));const item=put(input.Key,input.Body,input.ObjectLockRetainUntilDate);
  if(input.Key.endsWith('/intent.json')&&lostIntent||input.Key.endsWith('/commit.json')&&lostCommit)throw Error('fictional private failure must never escape');return{VersionId:item.version};
 };
 reader.send=async command=>{
  const input=command.input,name=command.constructor.name;events.push('read:'+name);if(readBroken)throw Error('fictional private reader failure');
  if(name==='ListObjectVersionsCommand')return{IsTruncated:truncate,Versions:[...objects].filter(([key])=>key.startsWith(input.Prefix)).flatMap(([key,rows])=>rows.map((row,index)=>({Key:key,VersionId:row.version,Size:row.body.length,IsLatest:index===rows.length-1})))};
  const row=read(input.Key,input.VersionId);
  if(name==='GetObjectRetentionCommand')return{Retention:{Mode:'COMPLIANCE',RetainUntilDate:row.retention}};
  assert.equal(name,'GetObjectCommand');return{VersionId:row.version,ContentLength:row.body.length,ContentType:input.Key.endsWith('.age')?'application/octet-stream':'application/json',Body:Readable.from([row.body])};
 };
 const retained=new Date(Date.now()+90*86400000).toISOString(),point=randomUUID();
 const artifact=()=>{const key='recovery/'+point+'/artifacts/'+randomUUID()+'.age',body=Buffer.from('age-encryption.org/v1\nfictional encrypted fixture'),item=put(key,body,new Date(retained));return{key,versionId:item.version,byteSize:body.length,sha256:hash(body),retainUntil:retained};};
 const baseline={sourceCommit:'a'.repeat(40),migrationRegistrySha256:sourceProfile.migrationRegistrySha256,historySha256:'b'.repeat(64),source:artifact(),application:artifact(),history:artifact()};
 const custody=createHostedInstallCustody(writer,reader,'fictional-private-installer');
 return{custody,baseline,objects,events,put,set lostIntent(value){lostIntent=value;},set lostCommit(value){lostCommit=value;},set truncate(value){truncate=value;},set readBroken(value){readBroken=value;},close(){writer.destroy();reader.destroy();}};
}
async function connect(url){const client=new pg.Client({connectionString:url,connectionTimeoutMillis:5000,statement_timeout:5000});client.on('error',()=>{});await client.connect();return client;}
async function identity(client){const id=(await client.query('SELECT system_identifier::text,current_database() AS database,(SELECT oid::text FROM pg_database WHERE datname=current_database()) AS oid FROM pg_control_system()')).rows[0];return hash(JSON.stringify([id.system_identifier,id.database,id.oid]));}

test('installer custody uses a real PostgreSQL lease and retained versioned evidence',{timeout:120000},async t=>{
 const cluster=await recoveryCluster();try{
  async function fixture(){const url=await cluster.database(),client=await connect(url),target=await identity(client),p=protocol();return{...p,p,url,client,target,async close(){await client.end().catch(()=>{});p.close();}};}
  await t.test('verified intent precedes callback; commit receipt is linked; successful installs never repeat',async()=>{
   const f=await fixture();try{
    let calls=0;const value=await withHostedInstallReservation(f.client,f.target,f.custody,f.baseline,signal(),async attempt=>{calls++;await attempt.assertHeld();assert(f.events.includes('write:recovery/installer/v1/'+f.target+'/intent.json'));await attempt.recordCommitAcknowledged();await assert.rejects(attempt.recordCommitAcknowledged(),failure);return'completed';});assert.equal(value,'completed');assert.equal(calls,1);
    const checked=await f.custody.inspect(f.target,signal());assert.equal(checked.commit.value.intentSha256,checked.intent.receipt.sha256);assert.equal(checked.retryAuthorized,false);assert.equal(checked.productionReady,false);
    const next=await connect(f.url);await assert.rejects(withHostedInstallReservation(next,f.target,f.custody,f.baseline,signal(),async()=>{calls++;}),failure);assert.equal(calls,1);
   }finally{await f.close();}
  });
  for(const lost of ['lostIntent','lostCommit'])await t.test(lost+' retains uncertainty and refuses a new database attempt',async()=>{
   const f=await fixture();try{f.p[lost]=true;let calls=0;await assert.rejects(withHostedInstallReservation(f.client,f.target,f.custody,f.baseline,signal(),async attempt=>{calls++;await attempt.recordCommitAcknowledged();}),failure);assert.equal(calls,lost==='lostIntent'?0:1);assert((await f.custody.inspect(f.target,signal())).intent);const next=await connect(f.url);await assert.rejects(withHostedInstallReservation(next,f.target,f.custody,f.baseline,signal(),async()=>{calls++;}),failure);assert.equal(calls,lost==='lostIntent'?0:1);}finally{await f.close();}
  });
  await t.test('process failure after reservation leaves the external intent and never dispatches twice',async()=>{
   const f=await fixture();try{let calls=0;await assert.rejects(withHostedInstallReservation(f.client,f.target,f.custody,f.baseline,signal(),async()=>{calls++;throw Error('private execution failure');}),failure);const next=await connect(f.url);await assert.rejects(withHostedInstallReservation(next,f.target,f.custody,f.baseline,signal(),async()=>{calls++;}),failure);assert.equal(calls,1);const checked=await f.custody.inspect(f.target,signal());assert(checked.intent);assert.equal(checked.commit,null);}finally{await f.close();}
  });
  await t.test('a second connection cannot reserve while the first installer owns the lock',async()=>{
   const f=await fixture();try{await withHostedInstallReservation(f.client,f.target,f.custody,f.baseline,signal(),async attempt=>{const competitor=await connect(f.url);await assert.rejects(withHostedInstallReservation(competitor,f.target,f.custody,f.baseline,signal(),async()=>assert.fail('second callback')),failure);await attempt.recordCommitAcknowledged();});assert.equal(f.events.filter(e=>e.endsWith('/intent.json')).length,1);}finally{await f.close();}
  });
  await t.test('lost database lock prevents commit acknowledgement',async()=>{
   const f=await fixture();try{await assert.rejects(withHostedInstallReservation(f.client,f.target,f.custody,f.baseline,signal(),async attempt=>{await f.client.query('SELECT pg_advisory_unlock($1::integer,$2::integer)',[...schemaMigrationLock]);await attempt.recordCommitAcknowledged();}),failure);assert.equal((await f.custody.inspect(f.target,signal())).commit,null);}finally{await f.close();}
  });
  for(const kind of ['wrong-target','short-retention','changed-artifact','truncated-list','reader-failure','wrong-registry','unregistered175','changed-accepted-registry'])await t.test(kind+' refuses before any database callback',async()=>{
   const f=await fixture();try{const input=structuredClone(f.baseline);let target=f.target;if(kind==='wrong-target')target='f'.repeat(64);if(kind==='short-retention')input.source.retainUntil=new Date(Date.now()+86400000).toISOString();if(kind==='changed-artifact')input.source.sha256='c'.repeat(64);if(kind==='truncated-list')f.p.truncate=true;if(kind==='reader-failure')f.p.readBroken=true;if(kind==='wrong-registry')input.migrationRegistrySha256='d'.repeat(64);if(kind==='unregistered175')input.migrationRegistrySha256=currentAccounting175SourceProfile.migrationRegistrySha256;if(kind==='changed-accepted-registry')input.migrationRegistrySha256=(input.migrationRegistrySha256[0]==='0'?'1':'0')+input.migrationRegistrySha256.slice(1);await assert.rejects(withHostedInstallReservation(f.client,target,f.custody,input,signal(),async()=>assert.fail('unreviewed callback')),failure);assert.equal(f.events.filter(e=>e.startsWith('write:')).length,0);}finally{await f.close();}
  });
  await t.test('an extra historical intent version is never hidden by the current version',async()=>{
   const f=await fixture();try{await withHostedInstallReservation(f.client,f.target,f.custody,f.baseline,signal(),attempt=>attempt.recordCommitAcknowledged());const key='recovery/installer/v1/'+f.target+'/intent.json',row=f.objects.get(key)[0];f.put(key,row.body,row.retention);await assert.rejects(f.custody.inspect(f.target,signal()),failure);}finally{await f.close();}
  });
 }finally{await cluster.close();}
});
