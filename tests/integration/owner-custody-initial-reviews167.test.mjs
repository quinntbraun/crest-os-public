import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('held167 committed initial reviews recover across connections, serialize replacements and export full retained history',{timeout:600000},async()=>{
 const result=await exerciseOwnerMoney163Release({registered:true,feeReportCandidate:true,registeredFeeReport164:true,registeredInterval165CatalogOnly:true,intervalHistory166Candidate:true,intervalHistory166Registered:true,cutover167Candidate:true,initialReviews167Committed:true});
 const proof=result.registeredInterval165.heldHistory166.cutover167.committed;assert.equal(proof.freshConnectionOriginalRecovery,true);assert.equal(proof.oneReplacementWinner,true);assert.equal(proof.sourceCount,217);assert.equal(proof.originalAndHistoricalSourceVerification,true);assert.equal(proof.finalSourceCount,220);assert.equal(proof.reopening.sources.verified.orderedCustody.orderedReviews,1);
});
