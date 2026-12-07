import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {verifyRecoveryUnclassified173Sources} from '../../src/tooling/recovery-unclassified173-sources.ts';

test('proposed173 source closure requires the exact upgraded history and a live read-only snapshot',{timeout:180000},async()=>{
 let cluster,sandbox,expired;
 const refusal={message:'RECOVERY_UNCLASSIFIED173_SOURCES_REVIEW_REQUIRED'};
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const check=async accepted=>{
   const reader=await sandbox.connect(target);await reader.query('SET ROLE crest_backup_reader');
   await withRecoveryBackupLease(reader,randomUUID(),AbortSignal.timeout(30000),lease=>lease.capture(async(snapshot,signal)=>{
    expired=snapshot;
    if(accepted)await verifyRecoveryUnclassified173Sources(snapshot,signal);
    else await assert.rejects(()=>verifyRecoveryUnclassified173Sources(snapshot,signal),refusal);
   }));
  };
  await check(false);
  const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);await check(true);
  await assert.rejects(()=>verifyRecoveryUnclassified173Sources(expired,AbortSignal.timeout(1000)),refusal);
  await assert.rejects(()=>verifyRecoveryUnclassified173Sources({...expired},AbortSignal.timeout(1000)),refusal);
  await admin.query("INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES('20270528185700','synthetic_unknown_future','{}'::text[])");
  await check(false);
  console.log(JSON.stringify({exact173SnapshotPassed:true,predecessorAndFutureRefused:true,expiredAndCopiedSnapshotRefused:true,backupRoleSelect:true,financialExecuteGranted:false,populatedWorkflowExecuted:false,normalRecoveryAdmission:false,completeBackup:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
