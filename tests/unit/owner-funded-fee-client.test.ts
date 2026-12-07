import {it,expect} from 'vitest';
import {createPendingOwnerFundedFeeStore,pendingOwnerFundedFee,pendingOwnerFundedFeeKey} from '../../src/client/pending-owner-funded-fee';
import {selectOwnerFeeCustodySources} from '../../src/bookkeeping/owner-fee-custody-selection';
const id=(n:number)=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0');
const reference={schemaVersion:1,businessId:id(1),binding:'a'.repeat(43),fundingMode:'mixed',operation:{operationId:id(2),recoveryEpoch:id(3),feeId:id(4),componentId:id(5)}};
function memory(){const values=new Map<string,string>();return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};}
it('retains the exact command kind after reload without retaining fee or personal information',()=>{
 const storage=memory(),store=createPendingOwnerFundedFeeStore(storage),pending=pendingOwnerFundedFee(reference);store.write(pending);expect(createPendingOwnerFundedFeeStore(storage).read()).toEqual(pending);expect(JSON.parse(storage.getItem(pendingOwnerFundedFeeKey)!)).toEqual(reference);expect(()=>store.write(pending)).toThrow();expect(()=>store.clear({...pending,fundingMode:'custody'})).toThrow();expect(store.read()).toEqual(pending);store.clear(pending);expect(store.read()).toBeNull();
});
it('preserves a corrupt or unavailable store rather than allowing an untracked save',()=>{
 const storage=memory();storage.setItem(pendingOwnerFundedFeeKey,JSON.stringify({...reference,fundingMode:'bank'}));const store=createPendingOwnerFundedFeeStore(storage);expect(()=>store.read()).toThrow();expect(()=>store.write(pendingOwnerFundedFee(reference))).toThrow();expect(storage.getItem(pendingOwnerFundedFeeKey)).toContain('bank');
 const unavailable=createPendingOwnerFundedFeeStore({...storage,setItem:()=>{throw Error('unavailable');}});storage.removeItem(pendingOwnerFundedFeeKey);expect(()=>unavailable.write(pendingOwnerFundedFee(reference))).toThrow();
});
it('takes available custody ranges without filling spent gaps or using another account or owner',()=>{
 const channel={id:id(10),ownerId:id(11)},funds=[{id:id(12),channelId:channel.id,ownerId:channel.ownerId,effectiveOn:'2026-01-01',slices:[{offsetCents:'0',cents:'2'},{offsetCents:'5',cents:'3'}]},{id:id(13),channelId:id(14),ownerId:channel.ownerId,effectiveOn:'2026-01-01',slices:[{offsetCents:'0',cents:'99'}]},{id:id(15),channelId:channel.id,ownerId:id(16),effectiveOn:'2026-01-01',slices:[{offsetCents:'0',cents:'99'}]}];
 expect(selectOwnerFeeCustodySources(funds,channel,'4')).toEqual([{lotId:id(12),offsetCents:'0',cents:'2'},{lotId:id(12),offsetCents:'5',cents:'2'}]);expect(()=>selectOwnerFeeCustodySources(funds,channel,'6')).toThrow();expect(selectOwnerFeeCustodySources(funds,channel,'0')).toEqual([]);expect(()=>selectOwnerFeeCustodySources(funds,channel,'-1')).toThrow();
});
