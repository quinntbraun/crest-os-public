import {test} from 'node:test';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('held165 exports every review and retirement with independently reconstructed original controls',{timeout:300000},async()=>{await exerciseOwnerMoney163Release({registered:true,feeReportCandidate:true,registeredFeeReport164:true,intervalDecisionsOnly:true,intervalPersistenceOnly:true,intervalRetirementOnly:true,intervalSourcesOnly:true});});
