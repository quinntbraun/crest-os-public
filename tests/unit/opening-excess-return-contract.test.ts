import {expect,it} from 'vitest';
import {parseExcessReturnInput,parseOpeningExcessReturnInput,openingExcessReturnMatchesInput,parseExcessReturnResult,parseOpeningExcessReturnOptions} from '../../src/bookkeeping/excess-return-contract';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const reference={operationId:id(1),recoveryEpoch:id(2),excessReturnId:id(3)};
const receipt={schemaVersion:1,businessId:id(4),operationId:id(1),excessReturnId:id(3),eventId:id(5),
  originalPaymentId:id(6),originalReceiptEventId:id(7),fundLotId:id(8),fundingOriginId:id(9),parentPartitionId:id(10),
  customerId:id(11),fundsAccountId:id(12),fundsMappingId:id(13),moneyAccountId:id(14),moneyMovementId:id(15),
  moneyChannelId:id(16),moneyChannelVersion:'1',evidenceId:id(17),actualOn:'2026-06-04',firstCent:'3001',
  lastCent:'3600',cents:'600',confirmation:'Confirmed outgoing return',reason:'Return existing customer deposit'};
const opening={...receipt,schemaVersion:2,originalPaymentId:null,openingOrigin:{cutoverId:id(18),itemId:id(19)}};
const parse=(value:unknown)=>parseExcessReturnResult({state:'committed',receipt:value},id(4),reference);
const input={reference,openingCutoverId:id(18),openingItemId:id(19),fundLotId:receipt.fundLotId,customerId:receipt.customerId,
  channelId:receipt.moneyChannelId,channelVersion:receipt.moneyChannelVersion,actualOn:receipt.actualOn,
  firstCent:receipt.firstCent,lastCent:receipt.lastCent,verifiedCents:receipt.cents,confirmation:receipt.confirmation,
  reason:receipt.reason,externalIdentity:{namespace:'bank',id:'TX-1',rawReference:'Original synthetic outgoing'}};
it('requires an explicit opening input and matches every original source and settlement dimension',()=>{
  const request=parseOpeningExcessReturnInput(input);expect(request).toEqual(input);expect(()=>parseExcessReturnInput(input)).toThrow();
  expect(()=>parseOpeningExcessReturnInput({...input,originalPaymentId:id(6)})).toThrow();
  expect(()=>parseOpeningExcessReturnInput({...input,openingItemId:'bad'})).toThrow();
  const result=parse(opening);expect(result.state).toBe('committed');if(result.state!=='committed')throw Error();
  expect(openingExcessReturnMatchesInput(result.receipt,request)).toBe(true);
  for(const changed of[{...request,openingItemId:id(25)},{...request,openingCutoverId:id(25)},
    {...request,customerId:id(25)},{...request,channelVersion:'2'},{...request,firstCent:'3002'},
    {...request,reason:'A different reason'}])expect(openingExcessReturnMatchesInput(result.receipt,changed)).toBe(false);
});
it('preserves ordinary receipts and explicitly types opening returns without a payment',()=>{
  expect(parse(receipt)).toEqual({state:'committed',receipt});
  expect(parse(opening)).toEqual({state:'committed',receipt:opening});
});
it('rejects fabricated or incomplete refund lineage and crossed committed identity',()=>{
  for(const value of [{...opening,originalPaymentId:id(6)},{...opening,openingOrigin:null},
    {...opening,openingOrigin:{cutoverId:id(18)}},{...receipt,openingOrigin:opening.openingOrigin},
    {...receipt,originalPaymentId:null},{...opening,schemaVersion:3},{...opening,cents:'599'},
    {...opening,operationId:id(25)},{...opening,businessId:id(25)},{...opening,originalReceiptEventId:id(5)}]){
    expect(()=>parse(value)).toThrow();
  }
});
const review={schemaVersion:2,businessId:id(4),customerId:id(11),actualOn:'2026-06-04',openPeriod:true,
  lots:[{fundLotId:id(8),openingCutoverId:id(18),openingItemId:id(19),reference:'ORIGINAL-DEPOSIT-1',openedOn:'2026-06-01',
    refundableRemainingCents:'400',availableRanges:[{firstCent:'3601',lastCent:'5000'}]}],
  channels:[{channelId:id(16),version:'1',label:'Business checking',kind:'bank'}]};
const options=(value:unknown)=>parseOpeningExcessReturnOptions(value,id(4),id(11),'2026-06-04');
it('keeps unspent ranges separate from the remaining documented refund limit',()=>{
  expect(options(review)).toEqual({actualOn:review.actualOn,openPeriod:true,lots:review.lots,channels:review.channels});
  expect(options({...review,lots:[]})).toMatchObject({lots:[]});
});
it('rejects wrong authority, receipt metadata, duplicate lots and malformed review ranges',()=>{
  const lot=review.lots[0]!;
  for(const value of [{...review,businessId:id(25)},{...review,customerId:id(25)},{...review,schemaVersion:1},
    {...review,lots:[lot,lot]},{...review,lots:[{...lot,originalPaymentId:id(6)}]},
    {...review,lots:[{...lot,refundableRemainingCents:'0'}]},
    {...review,lots:[{...lot,openedOn:'2026-06-05'}]},
    {...review,lots:[{...lot,availableRanges:[{firstCent:'5000',lastCent:'3601'}]}]},
    {...review,lots:[{...lot,availableRanges:[{firstCent:'1',lastCent:'5'},{firstCent:'5',lastCent:'10'}]}]}]){
    expect(()=>options(value)).toThrow();
  }
});
