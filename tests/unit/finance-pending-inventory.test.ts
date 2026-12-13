import {expect,it} from 'vitest';
import {financePendingInventory} from '../../src/client/finance-pending-inventory';
import {createPendingReconciliationStore} from '../../src/client/pending-reconciliation';
const business='00000000-0000-4000-8000-000000000001';
function storage(){const rows=new Map<string,string>();return {get length(){return rows.size;},key:(index:number)=>[...rows.keys()][index]??null,getItem:(key:string)=>rows.get(key)??null,setItem:(key:string,value:string)=>{rows.set(key,value);},removeItem:(key:string)=>{rows.delete(key);}};}
it('discovers an actual opaque reconciliation reference without resolving or clearing it',()=>{
 const memory=storage(),store=createPendingReconciliationStore(memory);
 const original={schemaVersion:1 as const,businessId:business,binding:'a'.repeat(42)+'A',operation:{kind:'draft' as const,reference:{operationId:business,statementId:business,recoveryEpoch:business,expectedRevision:'0'}}};
 store.write(original);
 expect(financePendingInventory(memory)).toEqual({state:'checked',items:[{id:'reconciliation',label:'Statement reconciliation',href:'/settings/accounts?view=setup'}]});
 expect(store.read()).toEqual(original);
});
it('never turns malformed or private stored content into labels, links or a saved-outcome claim',()=>{
 const memory=storage();memory.setItem('crest.direct-receipt.pending-reference.v1','private-secret https://evil.invalid malformed');
 memory.setItem('crest.unknown.pending-reference.v1','private-secret');
 const result=financePendingInventory(memory);expect(result).toEqual({state:'checked',items:[{id:'direct-receipt',label:'Payment receipt',href:'/schedule'}]});
 expect(JSON.stringify(result)).not.toMatch(/private-secret|evil|committed|retired/);
 expect(memory.getItem('crest.direct-receipt.pending-reference.v1')).toContain('private-secret');
});
it('collapses business-scoped references without exposing business identities or reading their values',()=>{
 const memory=storage();memory.setItem('crest.opening-ar.pending.v1.'+business,'private amount');
 memory.setItem('crest.opening-ar.pending.v1.00000000-0000-4000-8000-000000000002','other business');
 memory.setItem('crest.opening-funds.pending.v1.bad-id','invalid');
 const result=financePendingInventory({...memory,getItem:key=>{if(key.startsWith('crest.opening-'))throw Error('DO_NOT_READ_SCOPED_VALUES');return memory.getItem(key);}});
 expect(result).toEqual({state:'checked',items:[{id:'opening-ar.pending',label:'Opening receivables',href:'/settings/accounts?view=setup'}]});
 expect(JSON.stringify(result)).not.toContain(business);
});
it('reports inaccessible storage as unavailable, without claiming an empty inventory',()=>{
 expect(financePendingInventory({get length():number{throw Error();},key:()=>null,getItem:()=>null})).toEqual({state:'unavailable'});
 expect(financePendingInventory({length:0,key:()=>null,getItem:()=>{throw Error();}})).toEqual({state:'unavailable'});
 expect(financePendingInventory(storage())).toEqual({state:'checked',items:[]});
});
it('discovers interrupted reference links without exposing or clearing their stored content',()=>{
 const memory=storage(),key='crest.owner-external-alias.pending-reference.v1';
 memory.setItem(key,'private reference content');
 expect(financePendingInventory(memory)).toEqual({state:'checked',items:[{id:'owner-external-alias',label:'Reference link review',href:'/settings/accounts?view=reports'}]});
 expect(memory.getItem(key)).toBe('private reference content');
});
