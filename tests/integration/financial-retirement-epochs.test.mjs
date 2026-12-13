import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseFinancialRetirementEpochMatrix} from '../support/financial-retirement-epoch-matrix.mjs';
assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
process.env.CREST_TEST_UNCLASSIFIED_CURRENT='173';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');
test('integrated financial retirement adapters preserve original outcomes after recovery',{timeout:300000},()=>
 exerciseUnclassifiedMoneyWorkflow({installed173:true,afterWorkflow:exerciseFinancialRetirementEpochMatrix}));
