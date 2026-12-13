import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rehearseManagedBackup169Baseline} from '../support/managed-backup169-rehearsal.mjs';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
assert(process.env.CREST_TEST_ACCOUNTING175_INSTALL===undefined||process.env.CREST_TEST_ACCOUNTING175_INSTALL==='1');
assert(process.env.CREST_TEST_RESOLUTION176_INSTALL===undefined||process.env.CREST_TEST_RESOLUTION176_INSTALL==='1');
const resolution176=process.env.CREST_TEST_RESOLUTION176_INSTALL==='1',current175=resolution176||process.env.CREST_TEST_ACCOUNTING175_INSTALL==='1';

test('held'+(resolution176?176:current175?175:174)+' atomic installation preserves owner/MFA, limited authority and complete late-error rollback',{timeout:300000},async()=>{
 const result=await rehearseManagedBackup169Baseline({atomic:true,currentUnclassified174:true,currentAccounting175:current175,resolutionReference176:resolution176});
 assert.equal(result.schemaVersion,resolution176?176:current175?175:174);assert.equal(result.routines,resolution176?2100:current175?2087:2085);assert.equal(result.schemaObjects,20813);
 for(const key of ['originalMigrationBytesUnchanged','restoredHistoryExact','globalDefaultPrivilegesExact','namespaceOwnersAndGrantsExact',resolution176?'candidate176SchemaProven':current175?'candidate175SchemaProven':'candidate174SchemaProven','restrictedBackupReaderProven','wholeDatabaseReadProven','applicationTableInventoryExact','providerAuthFixturePreserved','providerMfaFixturePreserved','verifiedLedgerOwnerMapping','providerAuthBridgeProven','atomicInstallationProven','lateFailureRollsBackRolesSchemaHistoryAndPolicy'])assert.equal(result[key],true,key);
 assert.equal(result.closedRoleMemberships,0);assert.equal(result.predefinedBackupReadMemberships,1);assert.equal(result.managedAdministratorSuperuser,false);
 assert.equal(result.candidateNotRegistered,resolution176?!resolutionReference176SourceProfile.registered:true);assert.equal(result.hostedDatabaseChanged,false);assert.equal(result.productionReady,false);assert.equal(result.releaseAccepted,false);
 assert.deepEqual(result.providerCapacity,{maxConnections:60,maxLocksPerTransaction:64,maxPreparedTransactions:0});
});
