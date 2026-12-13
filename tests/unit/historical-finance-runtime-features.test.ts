import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {historicalFinanceRuntimeFeatures} from '../support/historical-finance-runtime-features';
import {financeRuntimeFeatures} from '../../src/bookkeeping/finance-runtime-configuration';

it('keeps historical Auth scenarios on valid adopted finance dependencies',()=>{
 for(const version of [144,150,153] as const){
  const features=historicalFinanceRuntimeFeatures(version);
  expect(()=>financeRuntimeFeatures(features),String(version)).not.toThrow();
  for(const future of ['ownerExternalMatching','ownerExternalEvidence','ownerActualReturns','ownerMoneyReports','periodClosing'])expect(features).not.toContain(future);
  expect(features.includes('feeReports')).toBe(version>=150);
  expect(features.includes('ownerMoney')).toBe(version>=152);
 }
});
