import {expect,it} from 'vitest';
import {parseUnclassifiedPayableSource as parse} from '../../src/client/unclassified-payable-source';
import {prepareUnclassifiedPayableEntry as prepare,UnclassifiedPayableEntryError} from '../../src/client/unclassified-payable-entry';
import {id} from '../support/unclassified-money-fixture';
const business=id(),epoch=id(),payable=id();
const raw=()=>({schemaVersion:1,businessId:business,recoveryEpoch:epoch,family:'payable',payableId:payable,sourceSha256:'a'.repeat(64),originalCents:'100',remainingCents:'41',originEffectiveOn:'2026-11-01',originIncurredOn:'2026-10-31',postingAuthorized:false});
it('prepares only the current verified bill balance without a second purchase or cash instruction',()=>{
 const source=parse(raw(),business,epoch,payable);expect(prepare(source,{payableId:payable,cents:'1',effectiveOn:'2026-11-01'})).toEqual({payableId:payable,payableHistorySha256:'a'.repeat(64),expectedPayableCents:'41'});
});
it.each([{businessId:id()},{recoveryEpoch:id()},{payableId:id()},{sourceSha256:'unknown'},{postingAuthorized:true},{remainingCents:'101'},{remainingCents:'-1'},{originalCents:'0'},{originEffectiveOn:'2026-02-31'},{extra:true}])('refuses altered, stale-scope and unbounded source replies: %j',change=>{
 expect(()=>parse({...raw(),...change},business,epoch,payable)).toThrow('UNCLASSIFIED_PAYABLE_SOURCE_REQUIRED');
});
it.each([['payable-target',{payableId:id()}],['distribution-amount',{cents:'42'}],['distribution-amount',{cents:'0'}],['distribution-amount',{cents:'-1'}],['distribution-on',{effectiveOn:'2026-10-31'}],['distribution-on',{effectiveOn:'2026-02-31'}]] as const)('focuses %s when the entry cannot safely apply to the bill', (field,change)=>{
 try{prepare(parse(raw(),business,epoch,payable),{payableId:payable,cents:'1',effectiveOn:'2026-11-01',...change});throw Error('INVALID_APPLICATION_ACCEPTED');}catch(error){expect(error).toBeInstanceOf(UnclassifiedPayableEntryError);expect((error as UnclassifiedPayableEntryError).field).toBe(field);}
});
it('refuses a bill whose latest unpaid balance is zero',()=>{expect(()=>prepare(parse({...raw(),remainingCents:'0'},business,epoch,payable),{payableId:payable,cents:'1',effectiveOn:'2026-11-01'})).toThrow(UnclassifiedPayableEntryError);});
