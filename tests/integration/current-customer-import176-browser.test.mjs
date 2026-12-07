import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseCustomerImport160} from '../support/customer-import160-browser.mjs';
assert.equal(process.env.CREST_ENV,'test');
test('current176 imports and reconciles 160 fictional customers with stable identities and no financial postings',{timeout:600000},()=>exerciseCustomerImport160({current176:true}));
