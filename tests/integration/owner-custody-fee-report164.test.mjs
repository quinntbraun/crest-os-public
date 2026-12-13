import {test} from 'node:test';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('held164 report verifies gross custody receipts with positive and fully withheld net fees',{timeout:240000},async()=>{await exerciseOwnerMoney163Release({registered:true,feeReportCandidate:true});});
