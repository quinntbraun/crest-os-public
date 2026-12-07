import assert from 'node:assert/strict';
import {test} from 'node:test';
import {verifyUnclassified173RoundTrip} from '../support/unclassified173-roundtrip.mjs';

assert.equal(process.env.CREST_ENV,'test');
assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
process.env.CREST_TEST_UNCLASSIFIED_CURRENT='173';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');

test('held173 preserves the complete posted suspense workflow through an actual database restore',{timeout:300000},async()=>{
 let restored=false;
 await exerciseUnclassifiedMoneyWorkflow({afterWorkflow:async context=>{
  const proof=await verifyUnclassified173RoundTrip(context);assert.equal(proof.populatedNewSources,9);assert.equal(proof.allDeclaredRowsPreserved,true);assert.equal(proof.completeBackup,false);restored=true;
 }});
 assert.equal(restored,true);
});
