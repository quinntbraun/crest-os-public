import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rehearseManagedBackup169Baseline} from '../support/managed-backup169-rehearsal.mjs';

test('atomic managed installer rolls back a late failure and preserves the owner on successful exact-source installation',{timeout:300000},async()=>{
 const result=await rehearseManagedBackup169Baseline({atomic:true});
 for(const key of ['atomicInstallationProven','lateFailureRollsBackRolesSchemaHistoryAndPolicy','restoredHistoryExact','globalDefaultPrivilegesExact','namespaceOwnersAndGrantsExact','restrictedBackupReaderProven','wholeDatabaseReadProven','applicationTableInventoryExact','providerAuthFixturePreserved','verifiedLedgerOwnerMapping','providerAuthBridgeProven'])assert.equal(result[key],true,key);
 assert.equal(result.routines,1931);assert.equal(result.schemaObjects,19895);assert.equal(result.closedRoleMemberships,0);assert.equal(result.productionReady,false);assert.equal(result.hostedDatabaseChanged,false);
});
