import {randomUUID} from 'node:crypto';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {clearPendingFundApplication,readPendingFundApplication,retainPendingFundApplication} from '../../src/client/finance-accounts';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
const key='crest.fund-application.pending-reference.v1',data=new Map<string,string>();
const context={businessId:randomUUID(),binding:'A'.repeat(43),writeState:'ready',recoveryEpoch:randomUUID()} as FinanceAccountContext;
const reference=()=>({operationId:randomUUID(),recoveryEpoch:context.recoveryEpoch!,fundApplicationId:randomUUID()});
beforeEach(()=>{data.clear();vi.stubGlobal('sessionStorage',{getItem:(name:string)=>data.get(name)??null,setItem:(name:string,value:string)=>{data.set(name,value);},removeItem:(name:string)=>{data.delete(name);}});});
afterEach(()=>vi.unstubAllGlobals());
it('retains old invoice references and new receivable references with only opaque identities',()=>{
 for(const target of[randomUUID(),{receivableId:randomUUID()}]){
  const entry=retainPendingFundApplication(context,target,reference());expect(readPendingFundApplication()).toEqual(entry);
  expect(Object.keys(JSON.parse(data.get(key)!))).toEqual(['businessId','binding',typeof target==='string'?'invoiceId':'receivableId','reference']);
  expect(()=>retainPendingFundApplication(context,target,reference())).toThrow();
  expect(()=>clearPendingFundApplication({...entry,reference:reference()})).toThrow();expect(readPendingFundApplication()).toEqual(entry);
  clearPendingFundApplication(entry);expect(readPendingFundApplication()).toBeNull();
 }
});
it('rejects mixed destinations, duplicate keys and private payloads without deleting the original reference',()=>{
 const original=retainPendingFundApplication(context,{receivableId:randomUUID()},reference());
 for(const raw of[JSON.stringify({...original,invoiceId:randomUUID()}),JSON.stringify({...original,amountCents:'3000'}),
  JSON.stringify(original).replace('"receivableId":','"receivableId":"duplicate","receivableId":')]){
  data.set(key,raw);expect(()=>readPendingFundApplication()).toThrow();expect(data.get(key)).toBe(raw);
 }
});
