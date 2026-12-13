import {afterEach,expect,it,vi} from 'vitest';
import {financeAccounts} from '../../src/client/finance-accounts';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
const auth=vi.hoisted(()=>vi.fn());vi.mock('../../src/client/authentication',()=>({authentication:{session:auth}}));
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),binding='a'.repeat(43);
const context:FinanceAccountContext={businessId:id(1),binding,recoveryEpoch:id(2),writeState:'ready',closeWorkReviews:true,fixedMappings:true,taxProfiles:true,categoryMappings:true,moneyChannels:true,invoicePreparation:true,invoiceDrafts:true,invoiceIssueTaxReview:true};
const save={operation:{operationId:id(3),recoveryEpoch:id(2),periodId:id(4),itemKind:'balance_account',itemId:id(5)},periodGeneration:'0',workflowSha256:'b'.repeat(64),expectedPreviousOperationId:null,decision:'verified',reason:'Reviewed original supporting schedule',evidence:{reference:'Original retained schedule',sha256:'c'.repeat(64)}};
function reply(value:unknown,status:number){auth.mockResolvedValue({csrfToken:binding,expiresAt:Date.now()+60000});const fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','cache-control':'private, no-store'}}));vi.stubGlobal('fetch',fetch);return fetch;}
afterEach(()=>{vi.unstubAllGlobals();vi.resetAllMocks();});
it.each(['CLOSE_WORK_SOURCE_CONFLICT','CLOSE_WORK_REVIEW_CONFLICT'])('recognizes definite %s without retrying the save',async error=>{
 const fetch=reply({error},409);expect(await financeAccounts.saveCloseWorkReview(context,save,new AbortController().signal)).toEqual({state:'refused'});expect(fetch).toHaveBeenCalledOnce();expect(fetch.mock.calls[0]?.[1].headers['x-crest-edit-binding']).toBe(binding);
});
it.each([[503,{error:'CLOSE_WORK_SOURCE_CONFLICT'}],[409,{error:'UNKNOWN_REFUSAL'}],[409,{error:'CLOSE_WORK_SOURCE_CONFLICT',privateDetail:'not accepted'}]])('does not treat status%s or an unrecognized response as a definite refusal',async(status,value)=>{
 const fetch=reply(value,status as number);await expect(financeAccounts.saveCloseWorkReview(context,save,new AbortController().signal)).rejects.toThrow();expect(fetch).toHaveBeenCalledOnce();
});
