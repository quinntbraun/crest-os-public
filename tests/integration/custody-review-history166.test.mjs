import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('held166 review history pages retained originals and opens a verified receipt in the real editor',{timeout:600000},async()=>{const result=await exerciseOwnerMoney163Release({registered:true,feeReportCandidate:true,registeredFeeReport164:true,registeredInterval165CatalogOnly:true,intervalHistory166Candidate:true});assert.equal(result.registeredInterval165.heldHistory166.registered,false);assert.equal(result.registeredInterval165.heldHistory166.all27RowsPagedWithoutDuplication,true);});
