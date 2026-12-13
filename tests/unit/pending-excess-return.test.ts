import {randomUUID} from 'node:crypto';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {clearPendingExcessReturn,readPendingExcessReturn,retainPendingExcessReturn} from '../../src/client/finance-accounts';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
const key='crest.excess-return.pending-reference.v1',data=new Map<string,string>();
const context={businessId:randomUUID(),binding:'A'.repeat(43),writeState:'ready',recoveryEpoch:randomUUID()} as FinanceAccountContext;
const reference=()=>({operationId:randomUUID(),recoveryEpoch:context.recoveryEpoch!,excessReturnId:randomUUID()});
beforeEach(()=>{data.clear();vi.stubGlobal('sessionStorage',{getItem:(name:string)=>data.get(name)??null,setItem:(name:string,value:string)=>{data.set(name,value);},removeItem:(name:string)=>{data.delete(name);}});});
afterEach(()=>vi.unstubAllGlobals());
it('keeps legacy and opening attempts recoverable with only opaque location and operation references',()=>{
 for(const opening of[false,true]){
  const original=retainPendingExcessReturn(context,randomUUID(),reference(),opening);expect(readPendingExcessReturn()).toEqual(original);
  expect(original.source).toBe(opening?'opening':undefined);
  expect(Object.keys(JSON.parse(data.get(key)!))).toEqual(['businessId','binding','customerId',...(opening?['source']:[]),'reference']);
  expect(()=>retainPendingExcessReturn(context,randomUUID(),reference(),!opening)).toThrow();
  expect(()=>clearPendingExcessReturn({...original,reference:reference()})).toThrow();expect(readPendingExcessReturn()).toEqual(original);
  clearPendingExcessReturn(original);expect(readPendingExcessReturn()).toBeNull();
 }
});
it('rejects mixed/private/duplicate reference material and preserves the original entry',()=>{
 const original=retainPendingExcessReturn(context,randomUUID(),reference(),true);
 for(const raw of[JSON.stringify({...original,source:'payment'}),JSON.stringify({...original,amountCents:'600'}),
  JSON.stringify(original).replace('"customerId":','"customerId":"duplicate","customerId":'),
  JSON.stringify(original).replace('"operationId":','"operationId":"duplicate","operationId":')]){
  data.set(key,raw);expect(()=>readPendingExcessReturn()).toThrow();expect(data.get(key)).toBe(raw);
 }
});
