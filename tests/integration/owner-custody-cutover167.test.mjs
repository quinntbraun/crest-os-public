import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('held167 cutover stock excludes real ordinary same-date posting without changing saved date boundaries',{timeout:600000},async()=>{
 const result=await exerciseOwnerMoney163Release({registered:true,feeReportCandidate:true,registeredFeeReport164:true,registeredInterval165CatalogOnly:true,intervalHistory166Candidate:true,intervalHistory166Registered:true,cutover167Candidate:true});
 assert.equal(result.registeredInterval165.heldHistory166.cutover167.sameDateOrdinaryPostingExcluded,true);
});
