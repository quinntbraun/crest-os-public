import assert from 'node:assert/strict';
import {test} from 'node:test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageCurrentClosingExport173} from '../support/current-closing-export173-candidate.mjs';
import {exerciseMinimalCleanClose168} from '../support/period-close-clean168.mjs';
import {verifyHeld172RoundTrip} from '../support/current-period-closing172-roundtrip.mjs';

test('current closing export core preserves all sources and financial workflows through an actual independent database restore',{timeout:240000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));const staged=await stageCurrentClosingExport173(sandbox);await sandbox.apply(target,staged.directory);
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")).rows[0].month;
  const proof=await exerciseMinimalCleanClose168({sandbox,target,admin,web,finance,month,postedActivity:true});
  for(const key of ['cleanCloseCommitted','qualifiedCloseCommitted','freshConnectionOriginalRecovered','duplicateSaveReturnsOriginal','twoOriginalClosesRetained','nonzeroPostedActivityCloseProven','reopenRelockProven','lockedSourceCreationAndMoveRefused','refusedSourceCreatesNoOperation','absentCloseRetirementAndIdReuseFenceVerified'])assert.equal(proof[key],true,key);
  await verifyHeld172RoundTrip({sandbox,target,currentClosing173:true});
 }finally{await sandbox?.close();await cluster?.close();}
});
