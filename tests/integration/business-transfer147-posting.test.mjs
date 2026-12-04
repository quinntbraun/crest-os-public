import {exerciseBusinessTransfer147Recovery} from '../support/business-transfer147-recovery.mjs';
import {exerciseBusinessTransfer147Sources} from '../support/business-transfer147-sources.mjs';
// Exact held candidate installation and real source/ledger checks. Synthetic only.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {businessTransfer147Candidate} from '../support/business-transfer147-candidate.mjs';
import {exerciseBusinessTransfer147} from '../support/business-transfer147-posting.mjs';
test('held ordinary transfers persist exact P17-P19 sources, replay and balances',async()=>{
 const directory='.local/business-transfer147-'+randomUUID();await mkdir(directory,{recursive:false});let cluster,sandbox,stage='cluster';
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);stage='bootstrap';
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  stage='candidate';const candidate=await businessTransfer147Candidate(sandbox);await sandbox.apply(target,candidate.directory);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,147);
  stage='posting';const checks=await exerciseBusinessTransfer147({sandbox,target,admin,afterPosting:async({owner,web,finance,checks})=>{stage='sources';await exerciseBusinessTransfer147Sources({sandbox,target,owner,web,finance,directory});checks.push('all192 sources survive CSV, workbook, neutral import and independent finance checks');stage='recovery';await exerciseBusinessTransfer147Recovery({sandbox,target,admin,owner,candidate,directory});checks.push('independent encrypted PostgreSQL restore preserves transfer source kernel and financial controls');}});assert(checks.length>=14);
  await writeFile(directory+'/result.json',JSON.stringify({state:'passed',stage,sourceSha256:candidate.sha256,parts:candidate.parts,checks},null,2)+'\n');
 }catch(error){await writeFile(directory+'/result.json',JSON.stringify({state:'failed',stage,code:error.code??null,checks:error.transferChecks??[],assertionOperator:error.operator??null,errorName:error.name??null,frames:typeof error.stack==='string'?error.stack.split('\n').filter(line=>line.trimStart().startsWith('at ')).slice(0,6):[],boundary:typeof error.message==='string'&&/^[A-Z][A-Z0-9_]+$/.test(error.message)?error.message:null},null,2)+'\n');
  // Raw PostgreSQL causes can include credentials or source rows; retain fixed diagnostics only.
  // eslint-disable-next-line preserve-caught-error
  throw Error('BUSINESS_TRANSFER_NATIVE_FAILED_'+stage+'_'+(error.code??'ASSERTION'));
 }finally{await sandbox?.close();await cluster?.close();}
});
