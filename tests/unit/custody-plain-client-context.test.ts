import {afterEach,it,expect,vi} from 'vitest';
import {financeAccounts} from '../../src/client/finance-accounts';
const auth=vi.hoisted(()=>vi.fn());vi.mock('../../src/client/authentication',()=>({authentication:{session:auth}}));
const businessId='10000000-0000-4000-8000-000000000001',binding='a'.repeat(43);
const headers=['x-crest-custody-receipts','x-crest-owner-money','x-crest-direct-receipts','x-crest-direct-receipt-tips'];
async function context(omit?:string){auth.mockResolvedValue({csrfToken:binding,expiresAt:Date.now()+60000});vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({businessId,recoveryEpoch:null,writeState:'paused'}),{headers:{'content-type':'application/json','cache-control':'private, no-store','x-crest-edit-binding':binding,...Object.fromEntries(headers.filter(value=>value!==omit).map(value=>[value,'1']))}})));return financeAccounts.context(new AbortController().signal);}
afterEach(()=>{vi.unstubAllGlobals();vi.resetAllMocks();});
it('offers paused original reads without requiring provider fee capability',async()=>{const value=await context();expect(value.custodyReceipts).toBe(true);expect(value.custodyReceiptFees).toBeUndefined();expect(value.recoveryEpoch).toBeNull();});
it.each(headers)('does not invent no-fee capability without %s',async header=>{expect((await context(header)).custodyReceipts).toBeUndefined();});
