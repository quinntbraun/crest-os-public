import {expect,it} from 'vitest';
import {fixture,id} from '../support/unclassified-money-fixture';
import {parseUnclassifiedOutflowDirectory} from '../../src/bookkeeping/unclassified-outflow-directory-contract';
import {parseUnclassifiedOutflowHistory} from '../../src/client/unclassified-outflow-history';
import {replayUnclassifiedOutflowResolutionCapacity} from '../../src/bookkeeping/unclassified-outflow-resolution-capacity';
import {parseUnclassifiedMoneyRequest} from '../../src/bookkeeping/unclassified-money-contract';
function setup(){
 const f=fixture(),body=f.input,receipt={schemaVersion:1,businessId:body.businessId,itemId:body.reference.itemId,operationId:body.reference.operationId,eventId:id(),moneyMovementId:id(),body,classificationResolved:false,cleanCloseEligible:false};
 return {f,receipt,page:{schemaVersion:1,businessId:body.businessId,rows:[receipt],hasMore:false}};
}
it('binds every returned original to its owner, business and exact receipt identities',()=>{
 const {f,receipt,page}=setup(),parse=(value:unknown)=>parseUnclassifiedOutflowDirectory(value,f.input.businessId,f.context.ownerActorId,null);
 expect(parse(page).rows[0]).toEqual(receipt);expect(()=>parse({...page,businessId:id()})).toThrow();
 expect(()=>parse({...page,rows:[{...receipt,moneyMovementId:'bad'}]})).toThrow();
 expect(()=>parse({...page,rows:[{...receipt,body:{...receipt.body,approval:{...receipt.body.approval,actorId:id()}}}]})).toThrow();
 expect(()=>parse({...page,rows:[{...receipt,itemId:id()}]})).toThrow();expect(()=>parse({...page,rows:[receipt,receipt]})).toThrow();
});
it('refuses duplicate, unordered, oversized and cursor-repeated pages',()=>{
 const {f,receipt,page}=setup(),parse=(value:unknown,after:string|null=null)=>parseUnclassifiedOutflowDirectory(value,f.input.businessId,f.context.ownerActorId,after);
 expect(()=>parse(page,receipt.itemId)).toThrow();expect(()=>parse({...page,hasMore:true})).toThrow();expect(()=>parse({...page,rows:Array(26).fill(receipt)})).toThrow();
 expect(parse({...page,rows:[]},receipt.itemId).rows).toEqual([]);
});
it('replays classification capacity against the selected original without granting posting or clean-close authority',()=>{
 const {f}=setup(),original=parseUnclassifiedMoneyRequest(f.input,f.input.businessId,f.context.ownerActorId),binding={businessId:f.input.businessId,itemId:f.input.reference.itemId,originalCents:f.input.cents,actualOn:f.input.actualOn,groupSequence:'1',asOfOn:'2026-02-01'},capacity=replayUnclassifiedOutflowResolutionCapacity(binding,[]);
 const view={sourceSha256:'a'.repeat(64),binding,historySha256:'b'.repeat(64),revision:'0',capacity,supportedCauses:['owner_distribution','ordinary_expense','fixed_asset','prepaid','bank_error_return','payable_settlement','transfer_dispatch'],postingAuthorized:false,cleanCloseEligible:false};
 expect(parseUnclassifiedOutflowHistory(view,original).capacity).toEqual(capacity);
 for(const changed of [{...view,binding:{...binding,itemId:id()}},{...view,capacity:{...capacity,unresolvedCents:'999'}},{...view,postingAuthorized:true},{...view,cleanCloseEligible:true},{...view,capacity:{...capacity,activeAllocations:[{id:id(),cause:'ordinary_expense',cents:'1000',sourceSha256:'c'.repeat(64)}]}}])expect(()=>parseUnclassifiedOutflowHistory(changed,original)).toThrow();
});
