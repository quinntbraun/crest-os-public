import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseUnclassifiedInflowReturn} from './unclassified-inflow-return.test.mjs';
import {verifyUnclassifiedInflowReturnRoundtrip} from '../support/unclassified-inflow-return-roundtrip.mjs';
import {exerciseUnclassifiedInflowReturnRetirement} from '../support/unclassified-inflow-return-retirement-workflow.mjs';
import {exerciseUnclassifiedInflowRetiredEpoch} from '../support/unclassified-inflow-retired-epoch.mjs';

test('integrated populated return source survives actual dump and restoration',{timeout:300000},async()=>{
 let completed=false;
 await exerciseUnclassifiedInflowReturn({afterWorkflow:async context=>{
  const result=await verifyUnclassifiedInflowReturnRoundtrip(context);assert.equal(result.actualPgDumpRestore,true);completed=true;
 }});assert.equal(completed,true);
});
test('integrated interrupted return lifecycle preserves originals and fences delayed saves',{timeout:300000},async()=>{
 let completed=false;
 await exerciseUnclassifiedInflowReturn({afterWorkflow:async context=>{
  const result=await exerciseUnclassifiedInflowReturnRetirement(context);assert.equal(result.latePostingRefused,true);completed=true;
 }});assert.equal(completed,true);
});
test('integrated initial deposit retirement preserves its recorded epoch',{timeout:240000},async()=>{
 let completed=false;
 await exerciseUnclassifiedInflowReturn({afterWorkflow:async context=>{
  const result=await exerciseUnclassifiedInflowRetiredEpoch(context);assert.equal(result.typedLookupPreservesRecordedEpoch,true);completed=true;
 }});assert.equal(completed,true);
});
