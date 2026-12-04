import {expect,it} from 'vitest';
import {createPendingUnclassifiedOutflowStore,pendingUnclassifiedOutflow,pendingUnclassifiedOutflowKey} from '../../src/client/pending-unclassified-outflow';
import {financePendingInventory} from '../../src/client/finance-pending-inventory';
import {fixture} from '../support/unclassified-money-fixture';
function memory(){const rows=new Map<string,string>();return {get length(){return rows.size;},key:(index:number)=>[...rows.keys()][index]??null,getItem:(key:string)=>rows.get(key)??null,setItem:(key:string,value:string)=>{rows.set(key,value);},removeItem:(key:string)=>{rows.delete(key);}};}
const reference=()=>{const f=fixture();return pendingUnclassifiedOutflow({schemaVersion:1,businessId:f.input.businessId,binding:'a'.repeat(43),operation:f.input.reference});};
it('retains only opaque identities and interlocks other financial work',()=>{
 const storage=memory(),store=createPendingUnclassifiedOutflowStore(storage),entry=reference();store.write(entry);expect(store.read()).toEqual(entry);store.require(entry);
 expect(financePendingInventory(storage)).toEqual({state:'checked',items:[{id:'unclassified-outflow',label:'Unclassified outgoing money',href:'/settings/accounts?view=unclassified'}]});
 expect(storage.getItem(pendingUnclassifiedOutflowKey)).not.toMatch(/cents|reason|sha256|evidence|credential/);
 expect(()=>store.write(entry)).toThrow('UNCLASSIFIED_PENDING_REVIEW_REQUIRED');expect(()=>store.clear({...entry,binding:'b'.repeat(43)})).toThrow();expect(store.read()).toEqual(entry);
 store.clear(entry);expect(store.read()).toBeNull();
});
it('preserves malformed and duplicate-key references rather than silently clearing them',()=>{
 const storage=memory(),store=createPendingUnclassifiedOutflowStore(storage),entry=reference();
 for(const raw of ['malformed',JSON.stringify({...entry,amount:'private'}),JSON.stringify(entry).replace('"schemaVersion":1','"schemaVersion":1,"schemaVersion":1')]){
  storage.setItem(pendingUnclassifiedOutflowKey,raw);expect(()=>store.read()).toThrow();expect(()=>store.clear(entry)).toThrow();expect(storage.getItem(pendingUnclassifiedOutflowKey)).toBe(raw);
 }
});
it('refuses inaccessible storage and failed persistence verification before a save',()=>{
 const store=createPendingUnclassifiedOutflowStore({getItem:()=>null,setItem:()=>{},removeItem:()=>{}});expect(()=>store.write(reference())).toThrow();
 expect(()=>createPendingUnclassifiedOutflowStore({getItem:()=>{throw Error();},setItem:()=>{},removeItem:()=>{}}).read()).toThrow();
});
