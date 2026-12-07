import {it,expect} from 'vitest';
import {financePostingSchema} from '../../src/bookkeeping/finance-posting-schema';
import {postedFinanceProfileForSchema} from '../../src/security/posted-finance-owner-export-contract';
it('adopts only reviewed financial vocabulary and refuses unknown export schemas',()=>{
 for(let version=109;version<=143;version++){
  expect(financePostingSchema(version)).toBe(109);
  expect(postedFinanceProfileForSchema(version)).toBe('crest.posted-finance-source.v23');
 }
 for(const version of [0,88,151,999,NaN,Infinity,109.5])expect(()=>postedFinanceProfileForSchema(version)).toThrow('POSTED_FINANCE_EXPORT_CONFIGURATION_REQUIRED');
 expect(postedFinanceProfileForSchema(144)).toBe('crest.posted-finance-source.v24');
 expect(financePostingSchema(144)).toBe(144);
 expect(postedFinanceProfileForSchema(145)).toBe('crest.posted-finance-source.v24');
 expect(financePostingSchema(145)).toBe(145);
 expect(postedFinanceProfileForSchema(146)).toBe('crest.posted-finance-source.v24');
 expect(financePostingSchema(146)).toBe(146);
 expect(postedFinanceProfileForSchema(150)).toBe('crest.posted-finance-source.v27');expect(financePostingSchema(150)).toBe(150);
 expect(postedFinanceProfileForSchema(149)).toBe('crest.posted-finance-source.v26');expect(financePostingSchema(149)).toBe(149);
 expect(postedFinanceProfileForSchema(148)).toBe('crest.posted-finance-source.v26');expect(financePostingSchema(148)).toBe(148);
 expect(postedFinanceProfileForSchema(147)).toBe('crest.posted-finance-source.v25');expect(financePostingSchema(147)).toBe(147);
 expect(postedFinanceProfileForSchema(89)).toBe('crest.posted-finance-source.v7');
});
