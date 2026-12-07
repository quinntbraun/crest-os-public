import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {mkdtemp} from 'node:fs/promises';
import {join} from 'node:path';
import {fenceRecoveryRuntimeLogins,verifyRecoveryRuntimeFenceCoverage,verifiedRecoveryRuntimeFenceCoverage} from '../../src/tooling/recovery-runtime-fence.ts';

export async function exerciseClosingSourceFence168({sourceRuntime,binding,workspace,signal}){
 assert.equal(process.platform,'linux');assert.equal(process.env.CREST_ENV,'test');const url=new URL(sourceRuntime.connectionString);assert.equal(url.hostname,'127.0.0.1');assert.match(url.pathname,/^\/crest_migrate_[a-f0-9]{16}$/);assert.equal(url.pathname.slice(1),binding.sourceDatabase);assert.match(binding.sourceEndpoint,/^[a-f0-9]{64}$/);
 const clients=[];async function client(){const result=new pg.Client({connectionString:sourceRuntime.connectionString});result.on('error',()=>{});clients.push(result);await result.connect();return result;}
 try{
  const incidentId=randomUUID(),journalDirectory=await mkdtemp(join(workspace,'sf-')),authorizationEvidenceSha256='a'.repeat(64);
  const fenced=await fenceRecoveryRuntimeLogins({client:await client(),expectedDatabase:binding.sourceDatabase,incidentId,operationId:randomUUID(),pointId:binding.pointId,authorizationEvidenceSha256,journalDirectory,logins:sourceRuntime.logins},signal);
  const receipt=fenced.forStatusReceipt();assert.equal(receipt.endpoint,binding.sourceEndpoint);
  const coverage=await verifyRecoveryRuntimeFenceCoverage({client:await client(),journalDirectory,receipt},signal),verified=verifiedRecoveryRuntimeFenceCoverage(coverage);assert.equal(verified.receipt.endpoint,binding.sourceEndpoint);assert.equal(verified.receipt.pointId,binding.pointId);assert.equal(coverage.forRecoveryTools().allKnownRuntimeLoginsDisabled,true);assert.equal(coverage.forRecoveryTools().allKnownRuntimeConnectionsDrained,true);
  return {coverage,incidentId,authorizationEvidenceSha256,journalDirectory,connectionString:sourceRuntime.connectionString,logins:sourceRuntime.logins};
 }finally{await Promise.allSettled(clients.map(value=>value.end()));}
}
