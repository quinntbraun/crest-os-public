import {afterEach,it,expect,vi} from 'vitest';
import {financeAccounts} from '../../src/client/finance-accounts';
afterEach(()=>vi.unstubAllGlobals());
async function context(header:string|null){
 const headers:Record<string,string>={'content-type':'application/json','cache-control':'private, no-store','x-crest-edit-binding':'a'.repeat(43)};if(header!==null)headers['x-crest-report-pdf-downloads']=header;
 vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({businessId:'9257d12f-4524-4983-a20c-07cb39f430af',recoveryEpoch:'17c463da-8579-459c-adb0-c2415a0a3965',writeState:'ready'}),{headers})));
 return financeAccounts.context(new AbortController().signal,{csrfToken:'a'.repeat(42)+'A',expiresAt:Date.now()+60000});
}
it('preserves an explicitly qualified PDF capability through the real browser context boundary',async()=>{const value=await context('1');expect(value.reportPdfDownloads).toBe(true);expect(Object.isFrozen(value)).toBe(true);});
it('does not manufacture PDF availability from missing, disabled or unknown capability values',async()=>{for(const header of [null,'0','true','future'])expect((await context(header)).reportPdfDownloads).toBeUndefined();});
