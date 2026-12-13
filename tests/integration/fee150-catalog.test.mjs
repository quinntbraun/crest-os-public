// Structural observation only; does not claim populated accounting/restore acceptance.
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {fee150Candidate} from '../support/fee150-candidate.mjs';
import {observeFee150Catalog} from '../support/fee150-catalog.mjs';
test('observe the exact held150 candidate catalog without financial fixture grants',async()=>{
 const directory='.local/fee150-catalog-'+randomUUID();await mkdir(directory,{recursive:false});let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  await sandbox.apply(target,await sandbox.prefix(149));const candidate=await fee150Candidate(sandbox);
  await admin.query('BEGIN');try{await admin.query(candidate.bytes.toString());}catch(error){await writeFile(directory+'/preflight-failure.json',JSON.stringify({code:error.code??null,boundary:typeof error.message==='string'&&/^[A-Z][A-Z0-9_]+$/.test(error.message)?error.message:null,line:typeof error.position==='string'?candidate.bytes.toString().slice(0,Number(error.position)-1).split('\n').length:null},null,2)+'\n');throw error;}finally{await admin.query('ROLLBACK');}
  await sandbox.apply(target,candidate.directory);
  const result=await observeFee150Catalog({sandbox,target,owner:{business:randomUUID()},registry:candidate.registry,migrationSha256:candidate.sha256,directory});
  await writeFile(directory+'/result.json',JSON.stringify({state:'catalog_observed',...result,populatedFinancialAcceptance:false,restoreAcceptance:false},null,2)+'\n');
 }finally{await sandbox?.close();await cluster?.close();}
});
