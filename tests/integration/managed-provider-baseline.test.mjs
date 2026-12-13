import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rehearseManagedProviderBaseline} from '../support/managed-baseline-rehearsal.mjs';

test('managed non-superuser installation preserves the complete CLI-created application and live-session boundary',{timeout:300000},async()=>{
 const result=await rehearseManagedProviderBaseline();
 assert.equal(result.schemaVersion,168);
 assert.equal(result.routines,1931);assert.equal(result.schemaObjects,19894);
 assert.equal(result.closedRoleMemberships,0);
 for(const key of ['disposableDatabasesOnly','originalMigrationBytesUnchanged','pinnedCliCreatedSourceHistory','restoredHistoryExact','globalDefaultPrivilegesExact','namespaceOwnersAndGrantsExact','candidate168SchemaProven','providerAuthBridgeProven'])assert.equal(result[key],true,key);
 assert.equal(result.managedAdministratorSuperuser,false);
 assert.equal(result.hostedDatabaseChanged,false);assert.equal(result.productionReady,false);
});
