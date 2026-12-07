import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('registered166 upgrades without changing sources and exposes restricted review history',{timeout:600000},async()=>{const result=await exerciseOwnerMoney163Release({registered:true,feeReportCandidate:true,registeredFeeReport164:true,registeredInterval165CatalogOnly:true,intervalHistory166Candidate:true,intervalHistory166Registered:true});const proof=result.registeredInterval165.heldHistory166;assert.equal(proof.registered,true);assert.equal(proof.sourceSchemaVersion,166);assert.equal(proof.catalogs.routines.routineCount,1814);assert.equal(proof.normalUpgradeAndRepeatNoop,true);});
