import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rehearseManagedBackup169Baseline} from '../support/managed-backup169-rehearsal.mjs';

test('held174 atomic installation preserves owner/MFA, limited authority and complete late-error rollback',{timeout:300000},async()=>{
 const result=await rehearseManagedBackup169Baseline({atomic:true,currentUnclassified174:true});
 assert.equal(result.schemaVersion,174);assert.equal(result.routines,2085);assert.equal(result.schemaObjects,20813);
 for(const key of ['originalMigrationBytesUnchanged','restoredHistoryExact','globalDefaultPrivilegesExact','namespaceOwnersAndGrantsExact','candidate174SchemaProven','restrictedBackupReaderProven','wholeDatabaseReadProven','applicationTableInventoryExact','providerAuthFixturePreserved','providerMfaFixturePreserved','verifiedLedgerOwnerMapping','providerAuthBridgeProven','atomicInstallationProven','lateFailureRollsBackRolesSchemaHistoryAndPolicy'])assert.equal(result[key],true,key);
 assert.equal(result.closedRoleMemberships,0);assert.equal(result.predefinedBackupReadMemberships,1);assert.equal(result.managedAdministratorSuperuser,false);
 assert.equal(result.candidateNotRegistered,true);assert.equal(result.hostedDatabaseChanged,false);assert.equal(result.productionReady,false);assert.equal(result.releaseAccepted,false);
 assert.deepEqual(result.providerCapacity,{maxConnections:60,maxLocksPerTransaction:64,maxPreparedTransactions:0});
});
