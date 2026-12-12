import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {parseUnclassifiedTrialBalanceV16,parseUnclassifiedRecordedIncomeV7} from '../../src/bookkeeping/unclassified-report-contract';
import {parseOwnerActualReturnTrialBalanceV15,parseOwnerActualReturnRecordedIncomeV6} from '../../src/bookkeeping/owner-money-report-contract';
import {parseUnclassifiedSuspense} from '../../src/bookkeeping/unclassified-report-shared';
import {parseUnclassifiedJournalV21,parseOwnerActualReturnJournalV20} from '../../src/bookkeeping/fee-journal-report-contract';
import {openingBalanceCsvRows,openingJournalCsvRows,journalSourceLabel} from '../../src/client/opening-ledger-export';
const fixture=(name:string)=>JSON.parse(readFileSync(new URL('../fixtures/unclassified-reports176/'+name+'.json',import.meta.url),'utf8'));
it('retains all 102 genuine journal lines across the original source-bound pages',()=>{
 const pages=fixture('journal-pages'),ids:string[]=[];
 for(const page of pages){const value=page.value,parsed=parseUnclassifiedJournalV21(value,value.businessId,value.throughOn,null,page.afterLineId,page.expectedSourceSha256);ids.push(...parsed.rows.map(row=>row.lineId));
  expect(parsed.rows).toEqual(value.rows);expect(parsed.suspense).toEqual(value.suspense);expect(()=>parseOwnerActualReturnJournalV20(value,value.businessId,value.throughOn,null,page.afterLineId,page.expectedSourceSha256)).toThrow();
  expect(openingJournalCsvRows(parsed).flat().join(' ')).toContain('classification through this date');
  for(const row of parsed.rows)if(row.source.kind.startsWith('unclassified_'))expect(journalSourceLabel(row.source)).not.toBe('Recorded transaction');
 }
 expect(ids).toHaveLength(102);expect(new Set(ids).size).toBe(102);
 const later=pages[1];expect(()=>parseUnclassifiedJournalV21(later.value,later.value.businessId,later.value.throughOn,null,later.afterLineId,'0'.repeat(64))).toThrow();
 const altered=structuredClone(pages[0].value);altered.rows[0].purpose='unknown_future_purpose';expect(()=>parseUnclassifiedJournalV21(altered,altered.businessId,altered.throughOn,null,null,null)).toThrow();
});
it('carries the unresolved-withdrawal qualification into balance downloads',()=>{
 const value=fixture('trial');expect(openingBalanceCsvRows(parseUnclassifiedTrialBalanceV16(value,value.businessId,value.throughOn)).flat().join(' ')).toContain('classification through this date');
});
it('retains genuine posted balances, all verified template families and the dated unresolved-withdrawal warning',()=>{
 const value=fixture('trial'),parsed=parseUnclassifiedTrialBalanceV16(value,value.businessId,value.throughOn);
 expect(parsed.schemaVersion).toBe(16);expect(parsed.rows).toHaveLength(value.rows.length);expect(parsed.suspense).toEqual(value.suspense);
 expect(parsed.coverage.templates).toEqual(value.coverage.templates);expect(parsed.controls.unclassifiedSourcesTie).toBe(true);expect(parsed.controls.capitalRecognitionSourcesTie).toBe(true);
 expect(parsed.coverage.complete).toBe(false);expect(parsed.coverage.reconciliationVerified).toBe(false);
 expect(()=>parseOwnerActualReturnTrialBalanceV15(value,value.businessId,value.throughOn)).toThrow();
});
it('retains genuine income reconciliation and keeps the historical reader closed',()=>{
 const value=fixture('income'),parsed=parseUnclassifiedRecordedIncomeV7(value,value.businessId,value.fromOn,value.throughOn);
 expect(parsed.schemaVersion).toBe(7);expect(parsed.netIncomeCents).toBe(value.netIncomeCents);expect(parsed.suspense).toEqual(value.suspense);
 expect(()=>parseOwnerActualReturnRecordedIncomeV6(value,value.businessId,value.fromOn,value.throughOn)).toThrow();
 const altered=structuredClone(value);altered.netIncomeCents=(BigInt(value.netIncomeCents)+1n).toString();expect(()=>parseUnclassifiedRecordedIncomeV7(altered,value.businessId,value.fromOn,value.throughOn)).toThrow();
});
it.each(['unclassifiedSourcesTie','capitalRecognitionSourcesTie','ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie'])('refuses a failed %s control',key=>{
 const value=fixture('trial');value.controls[key]=false;expect(()=>parseUnclassifiedTrialBalanceV16(value,value.businessId,value.throughOn)).toThrow();
});
it('refuses unregistered protocol/template fields without bypassing the historical balance checks',()=>{
 const value=fixture('trial');for(const update of [()=>{value.schemaVersion=17;},()=>{value.coverage.templates.push('P35');},()=>{value.controls.unknownControl=true;},()=>{value.suspense.unresolvedOutflowCents='-1';}]){
  const input=fixture('trial');Object.assign(value,input);update();expect(()=>parseUnclassifiedTrialBalanceV16(value,value.businessId,value.throughOn)).toThrow();
 }
 expect(()=>parseUnclassifiedTrialBalanceV16(fixture('trial'),'00000000-0000-4000-8000-000000000000',value.throughOn)).toThrow();
});
it.each([
 {unresolvedOutflowCount:'0',unresolvedOutflowCents:'1'},
 {unresolvedOutflowCount:'1',unresolvedOutflowCents:'0'},
 {unresolvedOutflowCount:'2',unresolvedOutflowCents:'1'},
 {unresolvedOutflowCount:'-1',unresolvedOutflowCents:'100'},
 {unresolvedOutflowCount:'1',unresolvedOutflowCents:'1.00'},
 {unresolvedOutflowCount:'1',unresolvedOutflowCents:'1'.repeat(31)},
])('refuses an inconsistent or unbounded suspense summary %j',value=>{expect(()=>parseUnclassifiedSuspense(value)).toThrow();});
