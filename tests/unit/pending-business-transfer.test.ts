import {expect,it} from 'vitest';
import {createPendingBusinessTransferStore,pendingBusinessTransfer,pendingBusinessTransferKey} from '../../src/client/pending-business-transfer';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const entry=()=>pendingBusinessTransfer({schemaVersion:1,businessId:id(1),binding:'a'.repeat(43),operation:{operationId:id(2),recoveryEpoch:id(3),transferId:id(4),legId:id(5)}});
function memory(){const values=new Map<string,string>();return {values,getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};}
it('retains only the original opaque reference and refuses replacement or mismatched clearing',()=>{
 const storage=memory(),store=createPendingBusinessTransferStore(storage),original=entry();store.write(original);expect(store.read()).toEqual(original);expect(Object.keys(JSON.parse(storage.getItem(pendingBusinessTransferKey)!))).toEqual(['schemaVersion','businessId','binding','operation']);
 expect(()=>store.write(original)).toThrow();expect(()=>store.clear({...original,operation:{...original.operation,legId:id(9)}})).toThrow();expect(store.read()).toEqual(original);store.clear(original);expect(store.read()).toBe(null);
});
it('refuses duplicate keys or added bank data instead of silently discarding an unresolved attempt',()=>{
 const storage=memory(),store=createPendingBusinessTransferStore(storage),original=entry();
 storage.setItem(pendingBusinessTransferKey,JSON.stringify(original).replace('"schemaVersion":1','"schemaVersion":1,"schemaVersion":1'));expect(()=>store.read()).toThrow();expect(()=>store.write(original)).toThrow();
 storage.setItem(pendingBusinessTransferKey,JSON.stringify({...original,amountCents:'50000'}));expect(()=>store.read()).toThrow();expect(()=>store.clear(original)).toThrow();expect(storage.getItem(pendingBusinessTransferKey)).not.toBe(null);
});
