import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseFinancialRetirementHttpEpochMatrix} from '../support/financial-retirement-http-epoch-matrix.mjs';
assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
process.env.CREST_TEST_UNCLASSIFIED_CURRENT='173';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');
test('17 web-handler retirement commands preserve their exact recovery and conflict contracts after an authority change',{timeout:300000},()=>
 exerciseUnclassifiedMoneyWorkflow({installed173:true,afterWorkflow:exerciseFinancialRetirementHttpEpochMatrix}));
