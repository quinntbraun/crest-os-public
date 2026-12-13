import {expect,it} from 'vitest';
import {createPendingCloseWorkReviewStore,pendingCloseWorkReview,pendingCloseWorkReviewKey} from '../../src/client/pending-close-work-review';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const entry=()=>pendingCloseWorkReview({schemaVersion:1,businessId:id(1),binding:'a'.repeat(43),operation:{operationId:id(2),recoveryEpoch:id(3),periodId:id(5),itemKind:'unbilled_work',itemId:id(6)}});
function memory(){const values=new Map<string,string>();return {values,getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};}
it('retains only the original opaque reference and refuses replacement or mismatched clearing',()=>{
 const storage=memory(),store=createPendingCloseWorkReviewStore(storage),original=entry();store.write(original);expect(store.read()).toEqual(original);expect(Object.keys(JSON.parse(storage.getItem(pendingCloseWorkReviewKey)!))).toEqual(['schemaVersion','businessId','binding','operation']);
 expect(()=>store.write(original)).toThrow();expect(()=>store.clear({...original,operation:{...original.operation,itemId:id(9)}})).toThrow();expect(store.read()).toEqual(original);store.clear(original);expect(store.read()).toBe(null);
});
it('refuses duplicate keys or added bank data instead of silently discarding an unresolved attempt',()=>{
 const storage=memory(),store=createPendingCloseWorkReviewStore(storage),original=entry();
 storage.setItem(pendingCloseWorkReviewKey,JSON.stringify(original).replace('"schemaVersion":1','"schemaVersion":1,"schemaVersion":1'));expect(()=>store.read()).toThrow();expect(()=>store.write(original)).toThrow();
 storage.setItem(pendingCloseWorkReviewKey,JSON.stringify({...original,amountCents:'50000'}));expect(()=>store.read()).toThrow();expect(()=>store.clear(original)).toThrow();expect(storage.getItem(pendingCloseWorkReviewKey)).not.toBe(null);
});
