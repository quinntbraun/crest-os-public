import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rehearseManagedBackup169Baseline} from '../support/managed-backup169-rehearsal.mjs';

test('managed169 preserves the provider owner and application inventory while the restricted backup role denies writes',{timeout:300000},async()=>{
 const result=await rehearseManagedBackup169Baseline();
 assert.equal(result.schemaVersion,169);assert.equal(result.routines,1931);assert.equal(result.schemaObjects,19895);
 assert.equal(result.closedRoleMemberships,0);assert.equal(result.predefinedBackupReadMemberships,1);
 for(const key of ['originalMigrationBytesUnchanged','restoredHistoryExact','globalDefaultPrivilegesExact','namespaceOwnersAndGrantsExact','candidate169SchemaProven','restrictedBackupReaderProven','wholeDatabaseReadProven','applicationTableInventoryExact','providerAuthFixturePreserved','verifiedLedgerOwnerMapping','providerAuthBridgeProven'])assert.equal(result[key],true,key);
 assert.equal(result.managedAdministratorSuperuser,false);assert.equal(result.hostedDatabaseChanged,false);assert.equal(result.productionReady,false);
});
