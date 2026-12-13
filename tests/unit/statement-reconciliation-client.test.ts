import {afterEach,expect,it,vi} from 'vitest';
import {financeAccounts,ReconciliationReviewRefused} from '../../src/client/finance-accounts';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
import {reconciliationFixture,reconciliationWorkspaceFixture} from '../fixtures/reconciliation';
const auth=vi.hoisted(()=>vi.fn());vi.mock('../../src/client/authentication',()=>({authentication:{session:auth}}));
const f=reconciliationFixture(),binding='a'.repeat(43),context:FinanceAccountContext={businessId:f.businessId,binding,recoveryEpoch:f.epoch,writeState:'ready',fixedMappings:true,taxProfiles:true,categoryMappings:true,moneyChannels:true,invoicePreparation:true,invoiceDrafts:true,invoiceIssueTaxReview:true,openingPostedReports:true,statementMatchDrafts:true,statementMatchReview:true};
function setup(value:unknown,status=200){auth.mockResolvedValue({csrfToken:binding,expiresAt:Date.now()+60000});const fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','cache-control':'private, no-store'}}));vi.stubGlobal('fetch',fetch);return fetch;}
afterEach(()=>{vi.unstubAllGlobals();vi.resetAllMocks();});
it('loads statement choices and the selected private inventory without accepting a caller-supplied account',async()=>{
 const w=reconciliationWorkspaceFixture(f.businessId,f.actorId,f.epoch),listed=setup(w.directory);expect((await financeAccounts.reconciliationStatements(context,null,new AbortController().signal)).rows[0]?.statementId).toBe(w.statementId);expect(JSON.parse(listed.mock.calls[0]?.[1].body)).toEqual({afterStatementId:null});
 const selected=setup(w.workspace);expect((await financeAccounts.reconciliationWorkspace(context,w.statementId,new AbortController().signal)).state).toBe('loaded');expect(JSON.parse(selected.mock.calls[0]?.[1].body)).toEqual({statementId:w.statementId});
});
it('uses one bound private request, independently parses the plan, and never retries a refusal',async()=>{
 const fetch=setup(f.plan);expect(await financeAccounts.reviewReconciliation(context,f.review,new AbortController().signal)).toEqual(f.plan);expect(fetch).toHaveBeenCalledOnce();expect(fetch.mock.calls[0]?.[0]).toBe('/api/business/finance-accounts/statement-reconciliation-review');expect(fetch.mock.calls[0]?.[1].headers['x-crest-edit-binding']).toBe(binding);
 const refused=setup({error:'STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED'},409);await expect(financeAccounts.reviewReconciliation(context,f.review,new AbortController().signal)).rejects.toBeInstanceOf(ReconciliationReviewRefused);expect(refused).toHaveBeenCalledOnce();
});
it('separates approval, original lookup and needs-review current status with exact receipt checks',async()=>{
 setup({state:'committed',receipt:f.receipt});expect((await financeAccounts.approveReconciliation(context,f.approval,new AbortController().signal)).state).toBe('committed');
 setup({state:'review_required'});expect(await financeAccounts.lookupReconciliation(context,f.reference,new AbortController().signal)).toEqual({state:'review_required'});
 setup({state:'needs_review',receipt:f.receipt,currentPlanSha256:null,reason:'ancestor'});expect((await financeAccounts.readReconciliation(context,f.statementId,new AbortController().signal)).state).toBe('needs_review');
 setup({state:'committed',receipt:{...f.receipt,generation:'2'}});await expect(financeAccounts.approveReconciliation(context,f.approval,new AbortController().signal)).rejects.toThrow();
});
it('refuses disabled or stale write context before fetching and does not turn an unknown reply into success',async()=>{
 const fetch=setup({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'},503);
 await expect(financeAccounts.reviewReconciliation({...context,openingPostedReports:false},f.review,new AbortController().signal)).rejects.toThrow();
 await expect(financeAccounts.approveReconciliation({...context,recoveryEpoch:f.statementId},f.approval,new AbortController().signal)).rejects.toThrow();expect(fetch).not.toHaveBeenCalled();
 await expect(financeAccounts.approveReconciliation(context,f.approval,new AbortController().signal)).rejects.toThrow();expect(fetch).toHaveBeenCalledOnce();
});
