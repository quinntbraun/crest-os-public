import {expect,it} from 'vitest';
import {parseFundApplicationResult,parseReceivableFundApplicationOptions} from '../../src/bookkeeping/fund-application-contract';

const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const reference={operationId:id(1),fundApplicationId:id(2),recoveryEpoch:id(3)};
const receipt={schemaVersion:1,businessId:id(4),operationId:reference.operationId,fundApplicationId:reference.fundApplicationId,
  eventId:id(5),fundLotId:id(6),unapplicationId:id(7),fundingOriginId:id(8),parentPartitionId:id(9),customerId:id(10),
  receivableId:id(11),invoiceId:id(12),arAccountId:id(13),fundsAccountId:id(14),mappingId:id(15),effectiveOn:'2026-11-14',
  firstCent:'1201',lastCent:'1300',cents:'100',reason:'Fictional customer approved'};
const parse=(value:unknown)=>parseFundApplicationResult({state:'committed',receipt:value},receipt.businessId,reference);

it('keeps the legacy unapplication and recognizes a receipt-funded application',()=>{
  expect(parse(receipt)).toMatchObject({state:'committed',receipt:{unapplicationId:id(7),cents:'100'}});
  const funded={...receipt,schemaVersion:2,unapplicationId:null,receiptEventId:id(16)};
  expect(parse(funded)).toMatchObject({state:'committed',receipt:{unapplicationId:null,receiptEventId:id(16),cents:'100'}});
});

it('refuses mixed, missing and inconsistent source lineage',()=>{
  expect(()=>parse({...receipt,receiptEventId:id(16)})).toThrow();
  expect(()=>parse({...receipt,schemaVersion:2,receiptEventId:id(16)})).toThrow();
  expect(()=>parse({...receipt,schemaVersion:2,unapplicationId:null})).toThrow();
  expect(()=>parse({...receipt,schemaVersion:2,unapplicationId:null,receiptEventId:id(16),cents:'99'})).toThrow();
});

const openingSource={kind:'opening',originId:id(21),cutoverId:id(22),reference:'LEGACY-25',effectiveOn:'2026-06-01'};
const openingReceipt={...receipt,schemaVersion:5,unapplicationId:null,invoiceId:null,
  fundSource:{kind:'opening',cutoverId:id(22),itemId:id(23),eventId:id(24)},receivableSource:openingSource};
it('recognizes exact opening stock and charge lineage without an invented invoice or payment',()=>{
  expect(parse(openingReceipt)).toMatchObject({state:'committed',receipt:{invoiceId:null,fundSource:{kind:'opening'},receivableSource:openingSource}});
  expect(parse({...openingReceipt,unapplicationId:id(7),fundSource:{kind:'release',unapplicationId:id(7),eventId:id(24)}}))
    .toMatchObject({state:'committed',receipt:{unapplicationId:id(7),fundSource:{kind:'release'}}});
  expect(parse({...openingReceipt,invoiceId:id(12),receivableSource:{kind:'invoice',invoiceId:id(12),reference:'CREST-1',effectiveOn:'2026-06-01'}}).state).toBe('committed');
});
it('rejects crossed, invented or incomplete opening receipt metadata',()=>{
  for(const value of[
    {...openingReceipt,schemaVersion:4},{...openingReceipt,schemaVersion:6},{...openingReceipt,invoiceId:id(12)},
    {...openingReceipt,receiptEventId:id(24)},{...openingReceipt,fundSource:{...openingReceipt.fundSource,cutoverId:id(99)}},
    {...openingReceipt,fundSource:{...openingReceipt.fundSource,eventId:receipt.eventId}},
    {...openingReceipt,receivableSource:{...openingSource,effectiveOn:'2027-01-01'}},
    {...openingReceipt,unapplicationId:id(7)},{...openingReceipt,fundSource:{kind:'receipt',eventId:id(24)},invoiceId:id(12),
      receivableSource:{kind:'invoice',invoiceId:id(12),reference:'CREST-1',effectiveOn:'2026-06-01'}},
  ])expect(()=>parse(value)).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
});
it('binds receivable options to the exact customer, balance, date and remaining portions',()=>{
  const options={state:'review',schemaVersion:2,businessId:receipt.businessId,customerId:receipt.customerId,
    invoiceId:null,receivableId:receipt.receivableId,effectiveOn:'2026-11-14',receivableSource:openingSource,
    availableBalanceCents:'100',openPeriod:true,lots:[{fundLotId:id(6),heldOn:'2026-06-01',availableRanges:[{firstCent:'1',lastCent:'100'}]}]};
  const read=(value:unknown)=>parseReceivableFundApplicationOptions(value,receipt.businessId,receipt.customerId,receipt.receivableId,'2026-11-14');
  expect(read(options)).toMatchObject({state:'review',receivableSource:openingSource,availableBalanceCents:'100'});
  expect(read({...options,availableBalanceCents:'0',lots:[]})).toMatchObject({state:'review',availableBalanceCents:'0',lots:[]});
  for(const changed of[{...options,businessId:id(99)},{...options,customerId:id(99)},{...options,receivableId:id(99)},
    {...options,schemaVersion:1},{...options,effectiveOn:'2026-11-15'},{...options,invoiceId:id(12)},
    {...options,lots:[options.lots[0],options.lots[0]]}])expect(()=>read(changed)).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
});
