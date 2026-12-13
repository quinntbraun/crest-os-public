import {test} from 'node:test';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('held165 retains immutable interval originals and invalidates dependent reviews',{timeout:300000},async()=>{await exerciseOwnerMoney163Release({registered:true,feeReportCandidate:true,registeredFeeReport164:true,intervalDecisionsOnly:true,intervalPersistenceOnly:true});});
