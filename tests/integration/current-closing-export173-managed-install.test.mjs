import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rehearseManagedBackup169Baseline} from '../support/managed-backup169-rehearsal.mjs';

test('closing-export173 atomic installation preserves owner/MFA, limited authority, and complete rollback',{timeout:300000},async()=>{
 const result=await rehearseManagedBackup169Baseline({atomic:true,currentClosingExport173:true});
 assert.equal(result.schemaVersion,173);assert.equal(result.routines,1964);assert.equal(result.schemaObjects,20008);
 for(const key of ['originalMigrationBytesUnchanged','restoredHistoryExact','globalDefaultPrivilegesExact','namespaceOwnersAndGrantsExact','candidate173SchemaProven','restrictedBackupReaderProven','wholeDatabaseReadProven','applicationTableInventoryExact','providerAuthFixturePreserved','providerMfaFixturePreserved','verifiedLedgerOwnerMapping','providerAuthBridgeProven','atomicInstallationProven','lateFailureRollsBackRolesSchemaHistoryAndPolicy'])assert.equal(result[key],true,key);
 assert.equal(result.closedRoleMemberships,0);assert.equal(result.predefinedBackupReadMemberships,1);assert.equal(result.managedAdministratorSuperuser,false);
 assert.equal(result.hostedDatabaseChanged,false);assert.equal(result.productionReady,false);assert.equal(result.releaseAccepted,false);
 assert.deepEqual(result.providerCapacity,{maxConnections:60,maxLocksPerTransaction:64,maxPreparedTransactions:0});
});
