import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseUnclassifiedInflowReturn} from './unclassified-inflow-return.test.mjs';
import {exerciseUnclassifiedInflowJournal} from '../support/unclassified-inflow-journal.mjs';
test('held incoming-deposit and return journals are independently interpreted under a restricted snapshot',{timeout:300000},async()=>{
 let completed=false;
 await exerciseUnclassifiedInflowReturn({afterWorkflow:async context=>{const result=await exerciseUnclassifiedInflowJournal(context);assert(result.postingChecks>=25);completed=true;}});
 assert.equal(completed,true);
});
