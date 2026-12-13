import {expect,it} from 'vitest';
import {createPendingOwnerExternalEvidenceStore,pendingOwnerExternalEvidence,pendingOwnerExternalEvidenceKey} from '../../src/client/pending-owner-external-evidence';
import {financePendingInventory} from '../../src/client/finance-pending-inventory';
const uuid=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const entry=()=>pendingOwnerExternalEvidence({schemaVersion:1,businessId:uuid(1),binding:'a'.repeat(43),reference:{operationId:uuid(2),recoveryEpoch:uuid(3),envelopeId:uuid(4),revisionId:uuid(5)}});
function memory(){const rows=new Map<string,string>();return {get length(){return rows.size;},key:(index:number)=>[...rows.keys()][index]??null,getItem:(key:string)=>rows.get(key)??null,setItem:(key:string,value:string)=>{rows.set(key,value);},removeItem:(key:string)=>{rows.delete(key);}};}
it('retains exactly the four opaque references and scope, requiring the original before clearing',()=>{
 const storage=memory(),store=createPendingOwnerExternalEvidenceStore(storage),original=entry();expect(store.read()).toBeNull();store.write(original);expect(store.read()).toEqual(original);
 expect(()=>store.write(original)).toThrow();expect(()=>store.clear({...original,reference:{...original.reference,operationId:uuid(9)}})).toThrow();expect(store.read()).toEqual(original);store.clear(original);expect(store.read()).toBeNull();
});
it('refuses duplicate keys, missing identities, private additions and blocked storage without deleting evidence',()=>{
 const storage=memory(),store=createPendingOwnerExternalEvidenceStore(storage),raw=JSON.stringify(entry());
 for(const text of[raw.replace('"schemaVersion":1','"schemaVersion":1,"schemaVersion":1'),raw.replace('"revisionId"','"unknown"'),raw.slice(0,-1)+',"amount":"private"}',JSON.stringify({...entry(),reference:{...entry().reference,revisionId:uuid(2)}})]){storage.setItem(pendingOwnerExternalEvidenceKey,text);expect(()=>store.read()).toThrow();expect(storage.getItem(pendingOwnerExternalEvidenceKey)).toBe(text);}
 expect(()=>createPendingOwnerExternalEvidenceStore({...storage,getItem(){throw Error();}}).read()).toThrow();
});
it('discovers the pending evidence action without exposing any private stored text',()=>{
 const storage=memory();storage.setItem(pendingOwnerExternalEvidenceKey,'private malformed evidence');expect(financePendingInventory(storage)).toEqual({state:'checked',items:[{id:'owner-external-evidence',label:'Personal-account evidence',href:'/settings/accounts?view=reports'}]});expect(storage.getItem(pendingOwnerExternalEvidenceKey)).toBe('private malformed evidence');
});
