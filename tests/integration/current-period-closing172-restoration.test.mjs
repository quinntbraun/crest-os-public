import {verifyHeld172RoundTrip} from '../support/current-period-closing172-roundtrip.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageCurrentPeriodClosing172} from '../support/current-period-closing172-candidate.mjs';
import {exerciseMinimalCleanClose168} from '../support/period-close-clean168.mjs';

test('held172 preserves all declared source rows and posted close histories through an actual database restore',{timeout:240000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(171));
  const staged=await stageCurrentPeriodClosing172(sandbox);await sandbox.apply(target,staged.directory);
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  // The forward migration supplies exactly the five normal command grants.
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")).rows[0].month;
  const proof=await exerciseMinimalCleanClose168({sandbox,target,admin,web,finance,month,postedActivity:true});
  for(const key of ['cleanCloseCommitted','qualifiedCloseCommitted','freshConnectionOriginalRecovered','duplicateSaveReturnsOriginal','twoOriginalClosesRetained','nonzeroPostedActivityCloseProven','reopenRelockProven','lockedSourceCreationAndMoveRefused','refusedSourceCreatesNoOperation','absentCloseRetirementAndIdReuseFenceVerified'])assert.equal(proof[key],true,key);
  assert.equal(proof.normalRuntimeEnabled,false);assert.equal(proof.periodLockedGeneration,'3');
  await verifyHeld172RoundTrip({sandbox,target});
  const directory='.local/current172-workflow-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify({sourceSchemaVersion:172,proof,registered:false,productionActivation:false})+'\n');console.log(JSON.stringify({directory,normalRuntimeEnabled:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
