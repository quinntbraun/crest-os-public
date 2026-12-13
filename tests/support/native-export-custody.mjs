import {assembleNativeExportStorage184} from '../../scripts/assemble-native-export-storage184.mjs';
import {assembleNativeExportStorage183} from '../../scripts/assemble-native-export-storage183.mjs';
import {assembleNativeExportStorage182} from '../../scripts/assemble-native-export-storage182.mjs';
import {assembleNativeExportStorage181} from '../../scripts/assemble-native-export-storage181.mjs';
import {assembleNativeExportStorage180} from '../../scripts/assemble-native-export-storage180.mjs';
import {assembleNativeExportStorage179} from '../../scripts/assemble-native-export-storage179.mjs';
import {assembleNativeExportStorage178} from '../../scripts/assemble-native-export-storage178.mjs';
import {assembleNativeExportStorage177} from '../../scripts/assemble-native-export-storage177.mjs';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {startNativeStorageService} from './native-storage-service.mjs';
import {createSupabaseNativeEncryptedExportPartStore} from '../../src/files/supabase-native-export-part-store.ts';
import {verifyNativeExportCapacity} from './native-export-capacity.mjs';
import {assembleNativeExportStorage173} from '../../scripts/assemble-native-export-storage173.mjs';
import {assembleNativeExportStorage175} from '../../scripts/assemble-native-export-storage175.mjs';
import {assembleNativeExportStorage176} from '../../scripts/assemble-native-export-storage176.mjs';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
// Genuine Storage API + SQL policies. Only the fixed test origin is forwarded;
// original response status, headers and encrypted bytes remain untouched.
export async function nativeExportCustody({target,admin,service,lifecycle,credential,businessId,actorId,sourceSchemaVersion=173}){
 assert(sourceSchemaVersion===173||sourceSchemaVersion===175||sourceSchemaVersion===176||sourceSchemaVersion===177||sourceSchemaVersion===178||sourceSchemaVersion===179||sourceSchemaVersion===180||sourceSchemaVersion===181||sourceSchemaVersion===182||sourceSchemaVersion===183||sourceSchemaVersion===184);
 const storage=await startNativeStorageService(target,service.issuer,admin),bucket='crest-os-private-exports',projectRef='n'.repeat(20),objects=new Map(),requests=[],key=randomBytes(32);let native,probeToken,capacityChecked=false;
 const authorize=async signal=>{const access=await lifecycle.privateExportStorageAccess(credential,signal),evidence=access.evidenceForServer();assert.equal(evidence.actorId,actorId);assert.equal(evidence.provider.issuer,service.issuer);return access.takeTokenForStorageRequest();};
 try{
  const created=await fetch(storage.origin+'/bucket',{method:'POST',headers:{authorization:'Bearer '+storage.adminToken,'content-type':'application/json'},body:JSON.stringify({id:bucket,name:bucket,public:false,file_size_limit:16777216,allowed_mime_types:['application/jose+json']})});assert.equal(created.status,200);
  const adapter=await (sourceSchemaVersion===184?assembleNativeExportStorage184:sourceSchemaVersion===183?assembleNativeExportStorage183:sourceSchemaVersion===182?assembleNativeExportStorage182:sourceSchemaVersion===181?assembleNativeExportStorage181:sourceSchemaVersion===180?assembleNativeExportStorage180:sourceSchemaVersion===179?assembleNativeExportStorage179:sourceSchemaVersion===178?assembleNativeExportStorage178:sourceSchemaVersion===177?assembleNativeExportStorage177:sourceSchemaVersion===176?assembleNativeExportStorage176:sourceSchemaVersion===175?assembleNativeExportStorage175:assembleNativeExportStorage173)();
  const policy=sourceSchemaVersion>=175?adapter.sql:await readFile(new URL('../../'+adapter.proposal,import.meta.url),'utf8');
  await admin.query('BEGIN');try{await admin.query(policy);await admin.query('COMMIT');}catch(error){await admin.query('ROLLBACK');throw error;}
  const forward=async(input,init)=>{
   const url=new URL(input);assert.equal(url.origin,'https://'+projectRef+'.supabase.co');assert(url.pathname.startsWith('/storage/v1/object/'+bucket+'/'));assert(!url.search&&!url.hash);
   const path=url.pathname.slice('/storage/v1'.length),objectKey=path.slice(('/object/'+bucket+'/').length);requests.push({method:init.method,key:objectKey});
   if(init.method==='POST'&&!capacityChecked&&process.env.CREST_TEST_NATIVE_QUOTA==='1'){capacityChecked=true;await verifyNativeExportCapacity({target,admin,storage,objectKey,token:new Headers(init.headers).get('authorization').slice(7),ciphertextBytes:init.body.byteLength});}
   const reply=await fetch(storage.origin+path,init);if(reply.ok&&init.method==='POST')objects.set(objectKey,init.body.byteLength);
   if(!reply.ok){const body=await reply.clone().json().catch(()=>({})),text=JSON.stringify(body);console.error(JSON.stringify({component:'native-storage-test-response',method:init.method,status:reply.status,code:typeof body.code==='string'&&/^[A-Za-z_]{1,80}$/.test(body.code)?body.code:'unknown',stage:text.match(/NATIVE_STORAGE_PROBE_[0-9]{1,2}/)?.[0]??null,permissionObject:text.match(/permission denied for (?:schema|table|function|relation) [a-z_][a-z_0-9.]*/i)?.[0]??null,flags:Object.fromEntries(['permission denied','row-level','signature','jwt','EACCES','size','filesystem'].map(value=>[value,text.toLowerCase().includes(value.toLowerCase())]))}));}
   return reply;
  };
  native=await createSupabaseNativeEncryptedExportPartStore({projectRef,bucket,businessId,publicKey:service.publicKey},authorize,'native-fixture-key',[{id:'native-fixture-key',key}],60000,forward);key.fill(0);
  const get=(path,token)=>fetch(storage.origin+path,{headers:{authorization:'Bearer '+token}});
  return{store:native.store,objects,requests,
   async verifyProviderProtection(){
    probeToken=await authorize(new AbortController().signal);const objectKey=objects.keys().next().value;assert(objectKey);const path='/object/'+bucket+'/'+objectKey;
    const read=await get(path,probeToken);assert.equal(read.status,200);const original=Buffer.from(await read.arrayBuffer()),hash=sha(original);
    const overwrite=await fetch(storage.origin+path,{method:'PUT',headers:{authorization:'Bearer '+probeToken,'content-type':'application/jose+json'},body:Buffer.from('attempted replacement')});assert.notEqual(overwrite.status,200);
    const after=await get(path,probeToken);assert.equal(after.status,200);assert.equal(sha(Buffer.from(await after.arrayBuffer())),hash);
    const unsigned=await get(path,storage.anonToken);assert.notEqual(unsigned.status,200);
    const signed=await fetch(storage.origin+'/object/sign/'+bucket+'/'+objectKey,{method:'POST',headers:{authorization:'Bearer '+probeToken,'content-type':'application/json'},body:JSON.stringify({expiresIn:300})});assert.notEqual(signed.status,200);
    const deleted=await fetch(storage.origin+'/object/'+bucket,{method:'DELETE',headers:{authorization:'Bearer '+probeToken,'content-type':'application/json'},body:JSON.stringify({prefixes:[objectKey]})});if(deleted.ok)assert.deepEqual(await deleted.json(),[]);
    const retained=await get(path,probeToken);assert.equal(retained.status,200);assert.equal(sha(Buffer.from(await retained.arrayBuffer())),hash);
   },
   async verifyRevoked(){assert(probeToken);const objectKey=objects.keys().next().value;const reply=await get('/object/'+bucket+'/'+objectKey,probeToken);assert.notEqual(reply.status,200);},
   async verifyExpiredCleanup(freshToken){
    const keys=[...objects.keys()];assert(keys.length>0);assert.equal((await get('/object/'+bucket+'/'+keys[0],freshToken)).status,200);
    const generations=[...new Set(keys.map(key=>key.split('/')[3]))],before=(await admin.query("SELECT tgname,tgenabled FROM pg_trigger WHERE tgrelid='crest_private.export_job_completions'::regclass AND NOT tgisinternal ORDER BY tgname")).rows;assert(before.length>0&&before.every(row=>row.tgenabled==='O'));
    // All genuine workflow assertions precede this isolated time fixture.
    // Age only export completion times, restoring every production trigger
    // before API cleanup. No financial row is changed or recovery claimed here.
    await admin.query('BEGIN');try{
     await admin.query('ALTER TABLE crest_private.export_job_completions DISABLE TRIGGER USER');
     const aged=await admin.query("UPDATE crest_private.export_job_completions SET completed_at=completed_at-interval '8 days',created_at=created_at-interval '8 days',expires_at=expires_at-interval '8 days' WHERE business_id=$1 AND generation_id=ANY($2::uuid[])",[businessId,generations]);assert.equal(aged.rowCount,generations.length);
     await admin.query('ALTER TABLE crest_private.export_job_completions ENABLE TRIGGER USER');await admin.query('COMMIT');
    }catch(error){await admin.query('ROLLBACK');throw error;}
    assert.deepEqual((await admin.query("SELECT tgname,tgenabled FROM pg_trigger WHERE tgrelid='crest_private.export_job_completions'::regclass AND NOT tgisinternal ORDER BY tgname")).rows,before);
    assert.notEqual((await get('/object/'+bucket+'/'+keys[0],freshToken)).status,200);
    const removed=await fetch(storage.origin+'/object/'+bucket,{method:'DELETE',headers:{authorization:'Bearer '+freshToken,'content-type':'application/json'},body:JSON.stringify({prefixes:keys})});assert.equal(removed.status,200);assert.equal((await removed.json()).length,keys.length);
    assert.equal((await admin.query('SELECT count(*)::integer AS n FROM storage.objects WHERE bucket_id=$1 AND name=ANY($2::text[])',[bucket,keys])).rows[0].n,0);for(const key of keys)objects.delete(key);
    console.log(JSON.stringify({nativeExpiredCleanup:true,expiredReadsRefused:true,objectsRemovedThroughApi:keys.length,allCompletionTriggersRestored:true}));
   },
   async close(){probeToken=undefined;native.close();await storage.close();}
  };
 }catch(error){key.fill(0);native?.close();await storage.close();throw error;}
}
