import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rehearseManagedBackup169Baseline} from '../support/managed-backup169-rehearsal.mjs';

test('current172 atomic managed installation preserves owner/MFA and rolls back a late failure',{timeout:300000},async()=>{
 const result=await rehearseManagedBackup169Baseline({atomic:true,currentPeriodClosing172:true});
 assert.equal(result.schemaVersion,172);assert.equal(result.routines,1960);assert.equal(result.schemaObjects,19998);
 for(const key of ['originalMigrationBytesUnchanged','restoredHistoryExact','globalDefaultPrivilegesExact','namespaceOwnersAndGrantsExact','candidate172SchemaProven','restrictedBackupReaderProven','wholeDatabaseReadProven','applicationTableInventoryExact','providerAuthFixturePreserved','providerMfaFixturePreserved','verifiedLedgerOwnerMapping','providerAuthBridgeProven','atomicInstallationProven','lateFailureRollsBackRolesSchemaHistoryAndPolicy'])assert.equal(result[key],true,key);
 assert.equal(result.closedRoleMemberships,0);assert.equal(result.predefinedBackupReadMemberships,1);
 assert.equal(result.managedAdministratorSuperuser,false);assert.equal(result.hostedDatabaseChanged,false);assert.equal(result.productionReady,false);assert.equal(result.releaseAccepted,false);
 assert.deepEqual(result.providerCapacity,{maxConnections:60,maxLocksPerTransaction:64,maxPreparedTransactions:0});
});
