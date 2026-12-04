import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('registered165 upgrades without changing prior sources and uses normal immutable-review grants',{timeout:600000},async()=>{const result=await exerciseOwnerMoney163Release({registered:true,feeReportCandidate:true,registeredFeeReport164:true,registeredInterval165CatalogOnly:true});assert.equal(result.registeredInterval165.sourceSchemaVersion,165);assert.equal(result.registeredInterval165.noFixtureCommandGrantsAdded,true);});
