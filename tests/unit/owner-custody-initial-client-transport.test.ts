import {afterEach,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {financeAccounts} from '../../src/client/finance-accounts';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
const auth=vi.hoisted(()=>vi.fn());vi.mock('../../src/client/authentication',()=>({authentication:{session:auth}}));
const source=JSON.parse(readFileSync('tests/fixtures/owner-custody167/synthetic-initial-one-day.json','utf8')),binding='a'.repeat(43),context={businessId:source.businessId,binding,heldInitialCustodyReviews167:true} as FinanceAccountContext,input={channelId:source.channelId,throughOn:source.throughOn};
function response(padding:number){auth.mockResolvedValue({csrfToken:binding,expiresAt:Date.now()+60000});vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(' '.repeat(padding)+JSON.stringify(source),{headers:{'content-type':'application/json','cache-control':'private, no-store'}})));}
afterEach(()=>{vi.unstubAllGlobals();vi.resetAllMocks();});
it('reads a legitimate larger opening response through the browser hash and identity checks',async()=>{response(200000);const result=await financeAccounts.custodyInitialInventory(context,input,new AbortController().signal);expect(result.plan.channelId).toBe(source.channelId);expect(result.plan.sourceInventorySha256).toBe(source.sourceInventorySha256);});
it('refuses an oversized opening response and never invents a missing capability',async()=>{response(8388609);await expect(financeAccounts.custodyInitialInventory(context,input,new AbortController().signal)).rejects.toThrow();const fetcher=vi.mocked(fetch);fetcher.mockClear();await expect(financeAccounts.custodyInitialInventory({...context,heldInitialCustodyReviews167:false},input,new AbortController().signal)).rejects.toThrow();expect(fetcher).not.toHaveBeenCalled();});
