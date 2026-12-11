import {afterEach,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {financeAccounts} from '../../src/client/finance-accounts';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
import {createPendingPeriodClosingStore,pendingPeriodClosing} from '../../src/client/pending-period-closing';
const auth=vi.hoisted(()=>vi.fn());vi.mock('../../src/client/authentication',()=>({authentication:{session:auth}}));
const binding='a'.repeat(43),businessId=randomUUID(),reference={operationId:randomUUID(),closingId:randomUUID(),recoveryEpoch:randomUUID()},periodId=randomUUID(),requestedOn='2026-10-01';
const body={reference,periodId,expectedGeneration:'0',sourceSha256:'b'.repeat(64),planSha256:'c'.repeat(64),confirmation:{schemaVersion:1,sourceSha256:'b'.repeat(64),sourceInventoryConfirmed:true,evidence:{reference:'Synthetic complete source review',sha256:'d'.repeat(64)},reason:'Synthetic month closing'}};
const context={businessId,binding,periodClosing168:true,writeState:'ready',recoveryEpoch:reference.recoveryEpoch} as FinanceAccountContext;
function setup(){const rows=new Map<string,string>(),storage={get length(){return rows.size;},key:(index:number)=>[...rows.keys()][index]??null,getItem:(key:string)=>rows.get(key)??null,setItem:(key:string,value:string)=>{rows.set(key,value);},removeItem:(key:string)=>{rows.delete(key);}},store=createPendingPeriodClosingStore(storage);vi.stubGlobal('window',{sessionStorage:storage,dispatchEvent:()=>true});auth.mockResolvedValue({csrfToken:binding,expiresAt:Date.now()+60000});vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({state:'conflict',reason:'source'}),{status:409,headers:{'content-type':'application/json','cache-control':'private, no-store'}})));return store;}
const entry=()=>pendingPeriodClosing({schemaVersion:1,businessId,binding,reference});
afterEach(()=>{vi.unstubAllGlobals();vi.resetAllMocks();});
it('requires the exact retained closing reference before submission and preserves it on conflict',async()=>{
 const store=setup();await expect(financeAccounts.savePeriodClosing(context,requestedOn,body,new AbortController().signal)).rejects.toThrow();expect(fetch).not.toHaveBeenCalled();store.write(entry());
 expect((await financeAccounts.savePeriodClosing(context,requestedOn,body,new AbortController().signal)).state).toBe('conflict');expect(store.read()).toEqual(entry());expect(JSON.parse(vi.mocked(fetch).mock.calls[0]![1]!.body as string)).toEqual({requestedOn,reviewEpoch:reference.recoveryEpoch,save:body});
});
it('keeps an uncertain reference, allows lookup and blocks unrelated mutations',async()=>{
 const store=setup();store.write(entry());vi.mocked(fetch).mockRejectedValueOnce(Error('connection lost'));await expect(financeAccounts.savePeriodClosing(context,requestedOn,body,new AbortController().signal)).rejects.toThrow();expect(store.read()).toEqual(entry());
 vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({state:'absent'}),{headers:{'content-type':'application/json','cache-control':'private, no-store'}}));expect((await financeAccounts.lookupPeriodClosing(context,reference,new AbortController().signal)).state).toBe('absent');expect(store.read()).toEqual(entry());
 vi.mocked(fetch).mockClear();await expect(financeAccounts.saveStatementMatchDraft({...context,statementMatchDrafts:true},{statementId:randomUUID(),recoveryEpoch:reference.recoveryEpoch,operationId:randomUUID(),expectedRevision:'1',reason:'Review the original closing before editing',allocations:[],movementFromOn:requestedOn},new AbortController().signal)).rejects.toThrow();expect(fetch).not.toHaveBeenCalled();
});
it('refuses crossed bindings and other pending financial requests without discarding either',async()=>{
 const store=setup();store.write(entry());await expect(financeAccounts.savePeriodClosing({...context,binding:'z'.repeat(43)},requestedOn,body,new AbortController().signal)).rejects.toThrow();expect(fetch).not.toHaveBeenCalled();
 window.sessionStorage.setItem('crest.owner-funded-fee.pending-reference.v1','unresolved original reference');await expect(financeAccounts.savePeriodClosing(context,requestedOn,body,new AbortController().signal)).rejects.toThrow();expect(fetch).not.toHaveBeenCalled();expect(store.read()).toEqual(entry());
});
