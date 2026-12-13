import {test} from 'node:test';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('registered164 upgrade, original preservation, normal exports and encrypted coordinated recovery',{timeout:600000},async()=>{await exerciseOwnerMoney163Release({registered:true,feeReportCandidate:true,registeredFeeReport164:true});});
