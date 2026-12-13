import {it,expect} from 'vitest';
import {createPendingOpeningJournalStore,pendingOpeningJournalKey} from '../../src/client/pending-opening-journal';
import {financePendingInventory} from '../../src/client/finance-pending-inventory';
import {parseInvoiceSetupRead} from '../../src/bookkeeping/invoice-setup-contract';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
function memory(){const rows=new Map<string,string>();return {get length(){return rows.size;},key:(n:number)=>[...rows.keys()][n]??null,getItem:(key:string)=>rows.get(key)??null,setItem:(key:string,value:string)=>{rows.set(key,value);},removeItem:(key:string)=>{rows.delete(key);}};}
const entry={schemaVersion:1 as const,businessId:id(1),binding:'a'.repeat(42)+'A',operation:{kind:'approval' as const,reference:{operationId:id(2),recoveryEpoch:id(3),cutoverId:id(4)}}};
it('retains a scoped opaque opening reference and exposes a recovery destination',()=>{
 const storage=memory(),store=createPendingOpeningJournalStore(storage);store.write(entry);expect(store.read()).toEqual(entry);
 expect(financePendingInventory(storage)).toEqual({state:'checked',items:[{id:'opening-journal',label:'Opening approval or posting',href:'/settings/accounts?view=setup'}]});
 expect(()=>store.write(entry)).toThrow();expect(()=>store.clear({...entry,businessId:id(9)})).toThrow();store.clear(entry);expect(store.read()).toBeNull();
});
it('refuses private extras, duplicate keys and inaccessible storage without discarding the original',()=>{
 const storage=memory(),store=createPendingOpeningJournalStore(storage);const raw=JSON.stringify(entry);
 for(const bad of[JSON.stringify({...entry,amountCents:'100'}),raw.replace('"kind":"approval"','"kind":"posting","kind":"approval"'),'not json']){storage.setItem(pendingOpeningJournalKey,bad);expect(()=>store.read()).toThrow();expect(storage.getItem(pendingOpeningJournalKey)).toBe(bad);}
 const unavailable=createPendingOpeningJournalStore({...storage,setItem:()=>{throw Error('blocked');}});storage.removeItem(pendingOpeningJournalKey);expect(()=>unavailable.write(entry)).toThrow();
});
it('preserves the reviewed accounting period generation rather than guessing zero',()=>{
 const period={id:id(5),startsOn:'2026-06-01',throughOn:'2026-06-30',timeZone:'America/Indiana/Indianapolis',openingBoundary:true,operationId:id(6),state:'open',generation:'8'};
 const input={schemaVersion:1,businessId:id(1),today:'2026-06-10',requestedOn:'2026-06-01',timeZone:period.timeZone,series:null,openingPeriod:null,period};
 expect(parseInvoiceSetupRead(input,id(1),'2026-06-01').period?.generation).toBe('8');
 expect(()=>parseInvoiceSetupRead({...input,period:{...period,generation:8}},id(1),'2026-06-01')).toThrow();
});
