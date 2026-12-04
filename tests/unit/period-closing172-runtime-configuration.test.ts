import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {financeRuntimeFeatureNames,financeRuntimeFeatures,validateFinanceRuntimeFeatures} from '../../src/bookkeeping/finance-runtime-configuration';
import {financeRuntimeFeatureNames as historical} from '../support/registered171-finance-features';

it('keeps normal closing explicit and preserves the complete historical selection',()=>{
 expect(financeRuntimeFeatureNames.filter(name=>name!=='periodClosing')).toEqual(historical);
 expect(financeRuntimeFeatures(historical)).not.toHaveProperty('periodClosing');
 expect(financeRuntimeFeatures(financeRuntimeFeatureNames)).toMatchObject({periodClosing:true,closeWorkReviews:true,ownerExternalMatching:true,periodCloseControls:true});
 expect(validateFinanceRuntimeFeatures({})).not.toHaveProperty('periodClosing');
});
it('requires every transitive closing prerequisite without enabling missing modes implicitly',()=>{
 const complete=financeRuntimeFeatures(financeRuntimeFeatureNames);
 for(const dependency of ['closeWorkReviews','ownerExternalMatching','periodCloseControls','ownerExternalEvidence','ownerActualReturns','ownerMoney','feeReports','openingJournalCommands'] as const){
  expect(()=>validateFinanceRuntimeFeatures({...complete,[dependency]:false}),dependency).toThrow('PRODUCTION_FINANCE_CONFIGURATION_REQUIRED');
 }
 expect(()=>financeRuntimeFeatures(['periodClosing'])).toThrow('PRODUCTION_FINANCE_CONFIGURATION_REQUIRED');
 expect(()=>validateFinanceRuntimeFeatures({...complete,periodClosing:'true'})).toThrow('PRODUCTION_FINANCE_CONFIGURATION_REQUIRED');
});
