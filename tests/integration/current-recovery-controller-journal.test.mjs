import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createRecoveryAttempt} from '../../src/tooling/recovery-attempt.ts';
import {createRecoveryCaptureController} from '../../src/tooling/recovery-capture-controller.ts';
import {createRecoveryMonitorAttempt} from '../../src/tooling/recovery-monitor.ts';

assert.equal(process.env.CREST_ENV,'test');
assert.equal(process.platform,'linux','Real Linux journal durability is required');
for(const version of [170,172])test(`current${version} controller accepts the real durable attempt journal`,async()=>{
 const root=await mkdtemp(join(tmpdir(),'crest-current-journal-'));
 let attempt;
 try{
  const bytes=await readFile(new URL(version===170?'../support/current170-frozen-migration-checksums.json':'../support/registered172-migration-checksums.json',import.meta.url)),registry=JSON.parse(bytes);
  assert.equal(registry.migrations.length,version);
  const header={formatVersion:1,pointId:randomUUID(),businessId:randomUUID(),startedAt:new Date().toISOString(),appReleaseId:'a'.repeat(40),migrationRegistrySha256:createHash('sha256').update(bytes).digest('hex'),sourceSchemaVersion:version};
  attempt=await createRecoveryAttempt(root,header);
  let closed=0;
  const request={client:{async end(){closed++;}},businessId:header.businessId,expectedAppReleaseId:header.appReleaseId,migrationRegistrySha256:header.migrationRegistrySha256,migrations:registry.migrations};
  const monitor=createRecoveryMonitorAttempt('https://hc-ping.com/'+randomUUID(),{runId:header.pointId,startedAt:header.startedAt},async()=>new Response('OK',{status:200}));
  // Controlled capture isolates controller/journal compatibility; no DB or real upload.
  const capture=async()=>{
   const reservation={artifactId:randomUUID(),purpose:'manifest',byteSize:100,sha256:'c'.repeat(64),retainUntil:new Date(Date.now()+86400000).toISOString()};
   const manifest=await attempt.publish(reservation,'synthetic-ciphertext',{async publishEncryptedFile(input){return {key:input.key,versionId:'synthetic-version',byteSize:reservation.byteSize,sha256:reservation.sha256,retainUntil:input.retainUntil};}},new AbortController().signal);
   return {forRecoveryTools:()=>({profile:'crest.verified-recovery-run-candidate.v1',pointId:header.pointId,snapshotId:'synthetic-snapshot',manifest,manifestPlaintext:{byteSize:50,sha256:'d'.repeat(64)},completeBackup:false})};
  };
  const result=(await createRecoveryCaptureController(capture)({request,ports:{attempt},recordDirectory:root,monitor},new AbortController().signal)).forRecoveryTools();
  assert.equal(result.state,'candidate_review_required');assert.equal(result.completeBackup,false);assert.equal(closed,1);
  assert.equal(attempt.view().artifacts.length,1);assert.equal(attempt.view().reviewRequired,false);
  const finish=JSON.parse(await readFile(join(root,'run-'+header.pointId,'finished.json'),'utf8'));
  assert.equal(finish.state,'candidate_review_required');assert.equal(finish.completeBackup,false);
 }finally{await attempt?.close();await rm(root,{recursive:true,force:true});}
});
