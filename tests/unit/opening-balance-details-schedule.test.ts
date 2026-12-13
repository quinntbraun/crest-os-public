import {expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {fixture,boundary} from '../support/opening-balance-details-fixture.mjs';
import {normalizeOpeningBalanceDetails} from '../../src/bookkeeping/opening-balance-details-contract';
import {parseOpeningBalanceDetailsReceipt,parseOpeningBalanceDetailsContext,prepareOpeningBalanceDetailsSave,parseOpeningBalanceDetailsView,parseOpeningBalanceDetailsOperation} from '../../src/bookkeeping/opening-balance-details-schedule-contract';
import type {FinanceAccount} from '../../src/bookkeeping/finance-account-contract';
import {openingBalanceDetailsMatchesWorksheet} from '../../src/bookkeeping/opening-balance-details-schedule-contract';
function data(){
 const f=fixture(),businessId=randomUUID(),worksheetRevisionId=randomUUID(),accounts=f.accounts as FinanceAccount[];
 const context=parseOpeningBalanceDetailsContext({schemaVersion:1,businessId,worksheetRevisionId,worksheetRevision:'1',...boundary,accounts},businessId);
 const evidence=normalizeOpeningBalanceDetails(f.input,boundary,accounts),receipt={schemaVersion:1,businessId,worksheetRevisionId,scheduleRevisionId:randomUUID(),revision:'1',operationId:randomUUID(),auditEventId:randomUUID(),recordedBy:randomUUID(),recordedAt:boundary.cutoverAt,evidenceSha256:'a'.repeat(64)};
 return {f,businessId,context,evidence,receipt,view:{...receipt,evidence,accounts}};
}
it('keeps compact receipts separate from complete historically versioned views',()=>{
 const f=data();expect(parseOpeningBalanceDetailsReceipt(f.receipt,f.businessId)).toEqual(f.receipt);
 const view=parseOpeningBalanceDetailsView(f.view,f.businessId);expect(view.evidence.items).toHaveLength(13);expect(view.accounts).toHaveLength(13);
 expect(()=>parseOpeningBalanceDetailsReceipt(f.view,f.businessId)).toThrow();
 const prepared=prepareOpeningBalanceDetailsSave({worksheetRevision:'1',expectedRevision:'0',input:f.f.input},f.context);expect(prepared.evidence).toEqual(f.evidence);expect(prepared.evidence.postingAuthorized).toBe(false);
});
it('refuses forged current/historical account references and derived evidence',()=>{
 const mutations:((v:ReturnType<typeof data>['view'])=>void)[]=[v=>{v.accounts=[];},v=>{v.accounts[0]={...v.accounts[0]!,version:'2'};},v=>{v.evidence={...v.evidence,completeOpening:true} as never;},v=>{v.accounts.push({...v.accounts[0]!});}];
 for(const mutate of mutations){
  const f=data();mutate(f.view);expect(()=>parseOpeningBalanceDetailsView(f.view,f.businessId)).toThrow();
 }
 const f=data();expect(()=>prepareOpeningBalanceDetailsSave({worksheetRevision:'2',expectedRevision:'0',input:f.f.input},f.context)).toThrow();
 expect(()=>parseOpeningBalanceDetailsContext({...f.context,accounts:[...f.context.accounts,...f.context.accounts]},f.businessId)).toThrow();
});
it('binds saved operation decisions to their actual operation and business',()=>{
 const f=data();expect(parseOpeningBalanceDetailsOperation({state:'committed',receipt:f.receipt},f.businessId,f.receipt.operationId).state).toBe('committed');
 expect(()=>parseOpeningBalanceDetailsOperation({state:'committed',receipt:f.receipt},f.businessId,randomUUID())).toThrow();
 expect(()=>parseOpeningBalanceDetailsReceipt(f.receipt,randomUUID())).toThrow();
 for(const state of ['absent','review_required','retired'])expect(parseOpeningBalanceDetailsOperation({state},f.businessId,f.receipt.operationId).state).toBe(state);
});
it('matches existing whole-second worksheet receipts without losing microsecond boundary precision',()=>{
 const f=data(),worksheet={businessId:f.businessId,worksheetRevisionId:f.context.worksheetRevisionId,revision:'1',cutoverOn:boundary.cutoverOn,cutoverAt:'2026-06-01T00:00:00Z'};
 expect(openingBalanceDetailsMatchesWorksheet(f.context,worksheet)).toBe(true);
 expect(openingBalanceDetailsMatchesWorksheet({...f.context,cutoverAt:'2026-06-01T00:00:00.000001Z'},worksheet)).toBe(false);
 expect(openingBalanceDetailsMatchesWorksheet(f.context,{...worksheet,revision:'2'})).toBe(false);
});
