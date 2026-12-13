import {afterEach,expect,it,vi} from 'vitest';
import {financeAccounts} from '../../src/client/finance-accounts';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
import {parseOpeningBalanceDetailsContext,prepareOpeningBalanceDetailsSave} from '../../src/bookkeeping/opening-balance-details-schedule-contract';
import {fixture,boundary,id} from '../support/opening-balance-details-fixture.mjs';
const auth=vi.hoisted(()=>vi.fn());
vi.mock('../../src/client/authentication',()=>({authentication:{session:auth}}));
const binding='a'.repeat(43),reference={operationId:id(802),recoveryEpoch:id(803)},worksheetRevisionId=id(804);
const context:FinanceAccountContext={businessId:id(801),binding,recoveryEpoch:id(803),writeState:'ready',fixedMappings:false,taxProfiles:false,categoryMappings:false,moneyChannels:true,openingWorksheet:true,openingBalanceDetails:true,invoicePreparation:false,invoiceDrafts:false,invoiceIssueTaxReview:false};
function data(){
 const f=fixture(),setup=parseOpeningBalanceDetailsContext({schemaVersion:1,businessId:context.businessId,worksheetRevisionId,worksheetRevision:'2',...boundary,accounts:f.accounts},context.businessId);
 const draft=prepareOpeningBalanceDetailsSave({worksheetRevision:'2',expectedRevision:'0',input:f.input},setup);
 const receipt={schemaVersion:1,businessId:context.businessId,worksheetRevisionId,scheduleRevisionId:id(805),revision:'1',operationId:reference.operationId,auditEventId:id(806),recordedBy:id(807),recordedAt:boundary.cutoverAt,evidenceSha256:'a'.repeat(64)};
 return {setup,draft,input:{worksheetRevision:'2',expectedRevision:'0',input:draft.input},receipt,view:{...receipt,evidence:draft.evidence,accounts:setup.accounts}};
}
function respond(value:unknown,status=200,headers:Record<string,string>={}){
 auth.mockResolvedValue({csrfToken:binding,expiresAt:Date.now()+60000});
 const fetch=vi.fn().mockImplementation(async()=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','cache-control':'private, no-store','x-crest-opening-reviewer':id(807),...headers}}));
 vi.stubGlobal('fetch',fetch);return fetch;
}
const signal=()=>new AbortController().signal;
const save=(d=data())=>financeAccounts.saveOpeningBalanceDetails(context,reference,d.setup,d.input,signal());
afterEach(()=>{vi.unstubAllGlobals();vi.resetAllMocks();});
it('loads real setup and saved historical views with private requests and exact worksheet identity',async()=>{
 const d=data(),fetch=respond(d.setup);
 expect(await financeAccounts.readOpeningBalanceDetailsContext(context,'2',signal())).toEqual({...d.setup,reviewerId:id(807)});
 expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({reviewEpoch:reference.recoveryEpoch,worksheetRevision:'2'});
 expect(fetch.mock.calls[0]![1]).toMatchObject({credentials:'same-origin',cache:'no-store'});
 respond({schemaVersion:1,businessId:context.businessId,worksheetRevisionId,schedule:d.view});
 expect((await financeAccounts.readOpeningBalanceDetailsSchedule(context,'2',worksheetRevisionId,signal())).schedule).toEqual(d.view);
 respond(d.view);expect(await financeAccounts.readOpeningBalanceDetailsRevision(context,'2',worksheetRevisionId,'1',signal())).toEqual(d.view);
 respond({...d.view,accounts:[]});await expect(financeAccounts.readOpeningBalanceDetailsRevision(context,'2',worksheetRevisionId,'1',signal())).rejects.toThrow();
 respond(d.view);await expect(financeAccounts.readOpeningBalanceDetailsRevision(context,'2',id(999),'1',signal())).rejects.toThrow();
});
it('submits one prepared save without caller account authority and binds the compact receipt',async()=>{
 const d=data(),fetch=respond({state:'committed',receipt:d.receipt});expect((await save(d)).state).toBe('committed');expect(fetch).toHaveBeenCalledOnce();
 expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({reference,worksheetRevisionId,draft:{worksheetRevision:'2',expectedRevision:'0',evidence:d.draft.evidence}});
 for(const changed of [{operationId:id(999)},{worksheetRevisionId:id(999)},{revision:'2'}]){
  respond({state:'committed',receipt:{...d.receipt,...changed}});await expect(save(d)).rejects.toThrow();
 }
});
it('keeps disabled capabilities and stale epochs closed before sending',async()=>{
 const d=data(),fetch=respond({});
 await expect(financeAccounts.readOpeningBalanceDetailsContext({...context,openingBalanceDetails:false},'2',signal())).rejects.toThrow();
 await expect(financeAccounts.saveOpeningBalanceDetails(context,{...reference,recoveryEpoch:id(999)},d.setup,d.input,signal())).rejects.toThrow();
 expect(fetch).not.toHaveBeenCalled();
});
it('preserves conflicts and uncertain outcomes without automatically repeating the save',async()=>{
 respond({error:'OPENING_BALANCE_DETAILS_REVISION_CONFLICT'},409);expect(await save()).toEqual({state:'revision_conflict'});
 respond({error:'OPENING_BALANCE_DETAILS_ACCOUNT_CONFLICT'},409);expect(await save()).toEqual({state:'invalid'});
 const fetch=respond({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'},503);await expect(save()).rejects.toThrow();expect(fetch).toHaveBeenCalledOnce();
});
it('looks up or retires the original save under current review authority',async()=>{
 const latest={...context,recoveryEpoch:id(999)};let fetch=respond({state:'review_required'});
 expect(await financeAccounts.resolveOpeningBalanceDetails(latest,reference,null,signal())).toEqual({state:'review_required'});
 expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({reference,reviewEpoch:latest.recoveryEpoch});
 fetch=respond({state:'retired'});expect(await financeAccounts.resolveOpeningBalanceDetails(latest,reference,'Reviewed original absent save',signal())).toEqual({state:'retired'});
 expect(fetch.mock.calls[0]![0]).toContain('opening-balance-details-retire');expect(fetch).toHaveBeenCalledOnce();
});
it('rejects unordered history or a page belonging to another worksheet',async()=>{
 const d=data(),page={schemaVersion:1,businessId:context.businessId,worksheetRevisionId,rows:[d.receipt],hasMore:false};
 respond(page);expect((await financeAccounts.readOpeningBalanceDetailsHistory(context,'2',worksheetRevisionId,null,signal())).rows).toEqual([d.receipt]);
 respond({...page,rows:[d.receipt,d.receipt]});await expect(financeAccounts.readOpeningBalanceDetailsHistory(context,'2',worksheetRevisionId,null,signal())).rejects.toThrow();
 respond(page);await expect(financeAccounts.readOpeningBalanceDetailsHistory(context,'2',id(999),null,signal())).rejects.toThrow();
});
it('loads earlier worksheet sources only with their authenticated worksheet label and historical account closure',async()=>{
 const d=data(),source={schemaVersion:1,businessId:context.businessId,worksheetRevisionId,schedule:d.view};
 const fetch=respond(source,200,{'x-crest-opening-worksheet-revision':'1'});
 expect(await financeAccounts.readOpeningBalanceDetailsSource(context,'1',signal())).toEqual({worksheetRevision:'1',worksheetRevisionId,schedule:d.view});
 expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({reviewEpoch:context.recoveryEpoch,worksheetRevision:'1'});
 respond(source);await expect(financeAccounts.readOpeningBalanceDetailsSource(context,'1',signal())).rejects.toThrow();
 respond(source,200,{'x-crest-opening-worksheet-revision':'2'});await expect(financeAccounts.readOpeningBalanceDetailsSource(context,'1',signal())).rejects.toThrow();
 respond({...source,businessId:id(999)},200,{'x-crest-opening-worksheet-revision':'1'});await expect(financeAccounts.readOpeningBalanceDetailsSource(context,'1',signal())).rejects.toThrow();
 respond({...source,schedule:{...d.view,accounts:[]}},200,{'x-crest-opening-worksheet-revision':'1'});await expect(financeAccounts.readOpeningBalanceDetailsSource(context,'1',signal())).rejects.toThrow();
});
