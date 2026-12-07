import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('historical163 refuses account reports for custody receipt fees before the164 repair',{timeout:240000},async()=>{await assert.rejects(exerciseOwnerMoney163Release({registered:true}),error=>error.code==='23514'&&error.message==='DIRECT_RECEIPT_SOURCE_REQUIRED');});
