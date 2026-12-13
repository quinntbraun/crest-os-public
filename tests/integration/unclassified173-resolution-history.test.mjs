import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureUnclassifiedResolutionHistories} from '../../src/tooling/recovery-unclassified-resolution-history.ts';

assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
process.env.CREST_TEST_UNCLASSIFIED_CURRENT='173';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');

test('held173 replays real posted resolution capacities and retained hashes through SELECT-only backup access',{timeout:240000},async()=>{
 await exerciseUnclassifiedMoneyWorkflow({afterWorkflow:async({sandbox,target})=>{
  const reader=await sandbox.connect(target);await reader.query('SET ROLE crest_backup_reader');
  assert.equal((await reader.query("SELECT has_function_privilege(current_user,'crest_private.unclassified_resolution_root_sha(uuid,uuid)','EXECUTE') AS allowed")).rows[0].allowed,false);
  const result=(await withRecoveryBackupLease(reader,randomUUID(),AbortSignal.timeout(90000),lease=>lease.capture(async(snapshot,signal)=>{
   const proof=await captureUnclassifiedResolutionHistories(snapshot,signal);assert.equal(proof.items,2);assert.equal(proof.resolutionEntries,34);assert.equal(proof.completeBackup,false);return proof;
  }))).value;
  console.log(JSON.stringify({items:result.items,resolutionEntries:result.resolutionEntries,independentCapacityAndHistoryReplay:true,restrictedRoleSelect:true,financialFunctionAccess:false,registered:false,financialHistoryVerified:false,completeBackup:false}));
 }});
});
