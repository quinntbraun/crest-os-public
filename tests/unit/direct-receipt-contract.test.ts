import {parseDirectReceiptFeeResult,parseDirectReceiptFeeSave,parseDirectReceiptFeeSaveOutcome,parseDirectReceiptResultForFeeMode} from '../../src/bookkeeping/direct-receipt-fee-contract';
import {expect,it} from 'vitest';
import {directReceiptMatchesInput,directReceiptReceivableLabel,parseDirectReceiptInput,parseDirectReceiptOptions,
  parseDirectReceiptResult} from '../../src/bookkeeping/direct-receipt-contract';

const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const reference={operationId:id(1),recoveryEpoch:id(2),paymentId:id(3)};
const business=id(4);

it('distinguishes opening receivables from newly issued invoices without inventing invoice numbers or dates',()=>{
  const invoice={receivableId:id(30),invoiceId:id(31),invoiceNumber:'TEST-1',issuedOn:'2026-06-01',dueOn:'2026-06-10',remainingCents:'1000'};
  const opening={receivableId:id(32),invoiceId:null,invoiceNumber:null,issuedOn:null,dueOn:'2026-05-10',remainingCents:'15000',
    opening:{originId:id(33),cutoverId:id(34),legacyReference:'LEGACY-25 é',openedOn:'2026-06-01'}};
  const available={state:'ready',schemaVersion:2,businessId:business,customerId:id(5),actualOn:'2026-06-02',channels:[],receivables:[invoice,opening]};
  const result=parseDirectReceiptOptions(available,business,id(5),'2026-06-02');
  expect(result.state).toBe('ready');if(result.state==='ready'){
    expect(result.receivables).toEqual([invoice,opening]);expect(result.receivables.map(directReceiptReceivableLabel)).toEqual(['Invoice TEST-1','Opening balance · LEGACY-25 é']);
  }
  for(const value of[
    {...available,schemaVersion:1},{...available,schemaVersion:3},{...available,businessId:id(99)},
    {...available,receivables:[{...opening,invoiceId:id(31)}]},
    {...available,receivables:[{...opening,invoiceNumber:'TEST-2'}]},
    {...available,receivables:[{...opening,issuedOn:'2026-06-01'}]},
    {...available,receivables:[{...opening,opening:{...opening.opening,openedOn:'2026-06-03'}}]},
    {...available,receivables:[{...opening,remainingCents:15000}]},
    {...available,receivables:[{...opening,opening:{...opening.opening,legacyReference:''}}]},
  ])expect(()=>parseDirectReceiptOptions(value,business,id(5),'2026-06-02')).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
  const legacy=parseDirectReceiptOptions({...available,schemaVersion:1,receivables:[invoice]},business,id(5),'2026-06-02');
  expect(legacy.state).toBe('ready');if(legacy.state==='ready')expect(legacy.receivables).toEqual([invoice]);
});
const form={
  reference,customerId:id(5),channelId:id(6),channelVersion:'1',actualOn:'2026-11-13',grossCents:'9007199254740993',
  confirmation:'Fictional credited receipt',distinctReason:null,externalIdentity:{namespace:'transaction',id:'Case-Sensitive',rawReference:'Case-Sensitive'},
  applications:{[id(8)]:'1',[id(7)]:'9007199254740992'},
};
const stored={
  schemaVersion:1,businessId:business,paymentId:reference.paymentId,eventId:id(9),customerId:form.customerId,
  channelVersionId:id(10),accountId:id(11),actualOn:form.actualOn,grossCents:form.grossCents,
  fundingOriginId:id(12),moneyMovementId:id(13),externalEvidenceId:id(14),
  applications:[
    {id:id(15),receivableId:id(7),fundingPartitionId:id(16),cents:'9007199254740992'},
    {id:id(17),receivableId:id(8),fundingPartitionId:id(18),cents:'1'},
  ],
};

it('accepts exact large cents and preserves the reviewed external identity',()=>{
  const input=parseDirectReceiptInput(form);
  expect(Object.keys(input.applications)).toEqual([id(7),id(8)]);
  expect(input.externalIdentity).toEqual(form.externalIdentity);
  const receipt=parseDirectReceiptResult({state:'committed',receipt:stored},business,reference);
  expect(receipt.state).toBe('committed');
  if(receipt.state==='committed')expect(directReceiptMatchesInput(receipt,input)).toBe(true);
});

it('refuses incomplete allocation, rounded numbers, invalid identities and cross-tenant responses',()=>{
  for(const altered of [
    {...form,applications:{[id(7)]:'1'}},{...form,grossCents:Number(form.grossCents)},
    {...form,externalIdentity:{...form.externalIdentity,namespace:' transaction '}},
    {...form,externalIdentity:{...form.externalIdentity,id:' Case-Sensitive'}},
  ])expect(()=>parseDirectReceiptInput(altered)).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
  for(const altered of [
    {...stored,businessId:id(99)},{...stored,paymentId:id(99)},{...stored,moneyMovementId:null},{...stored,applications:[...stored.applications].reverse()},
    {...stored,applications:stored.applications.map(item=>({...item,fundingPartitionId:id(16)}))},
  ])expect(()=>parseDirectReceiptResult({state:'committed',receipt:altered},business,reference)).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
});

it('preserves the original full-allocation input and parsed receipt shape exactly',()=>{
  expect(Object.hasOwn(parseDirectReceiptInput(form),'fundsMappingId')).toBe(false);
  const result=parseDirectReceiptResult({state:'committed',receipt:stored},business,reference);
  expect(result.state).toBe('committed');
  if(result.state==='committed'){
    expect(Object.hasOwn(result.receipt,'schemaVersion')).toBe(false);
    expect(Object.hasOwn(result.receipt,'heldFunds')).toBe(false);
  }
});

const heldFunds={lotId:id(19),fundingPartitionId:id(20),mappingId:id(21),cents:'1'};
const excess={...form,applications:{[id(7)]:'9007199254740992'},fundsMappingId:heldFunds.mappingId};
const storedExcess={...stored,schemaVersion:2,applications:stored.applications.slice(0,1),heldFunds};

it('binds an explicit remainder and holds exact cents even beyond JavaScript safe integers',()=>{
  const input=parseDirectReceiptInput(excess);
  expect(input.fundsMappingId).toBe(heldFunds.mappingId);
  const result=parseDirectReceiptResult({state:'committed',receipt:storedExcess},business,reference);
  expect(result).toMatchObject({state:'committed',receipt:{schemaVersion:2,heldFunds}});
  if(result.state==='committed'){
    expect(directReceiptMatchesInput(result,input)).toBe(true);
    expect(directReceiptMatchesInput(result,{...input,fundsMappingId:id(22)})).toBe(false);
  }
  const fullyHeld=parseDirectReceiptInput({...excess,applications:{}});
  const resultFullyHeld=parseDirectReceiptResult({state:'committed',receipt:{...storedExcess,applications:[],
    heldFunds:{...heldFunds,cents:form.grossCents}}},business,reference);
  if(resultFullyHeld.state==='committed')expect(directReceiptMatchesInput(resultFullyHeld,fullyHeld)).toBe(true);
  else expect.fail('Expected the committed held-only receipt');
});

it('rejects omitted, superfluous or malformed mappings and unreconciled or reused held partitions',()=>{
  for(const altered of [
    {...form,fundsMappingId:heldFunds.mappingId},
    {...excess,fundsMappingId:undefined},{...excess,fundsMappingId:null},{...excess,fundsMappingId:'guess'},
    {...excess,applications:{[id(7)]:'9007199254740994'}},{...excess,applications:{[id(7)]:'0'}},
    {...excess,grossCents:'0'},{...form,applications:{}},
  ])expect(()=>parseDirectReceiptInput(altered)).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
  for(const altered of [
    {...storedExcess,schemaVersion:1},{...stored,schemaVersion:2},
    {...storedExcess,heldFunds:{...heldFunds,cents:'0'}},{...storedExcess,heldFunds:{...heldFunds,cents:'2'}},
    {...storedExcess,heldFunds:{...heldFunds,fundingPartitionId:id(16)}},
    {...storedExcess,heldFunds:{...heldFunds,lotId:'invalid'}},
    {...storedExcess,heldFunds:{...heldFunds,mappingId:'invalid'}},
    {...storedExcess,heldFunds:{...heldFunds,customerId:id(23)}},
  ])expect(()=>parseDirectReceiptResult({state:'committed',receipt:altered},business,reference)).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
});

it('requires the date-bound mapping only for a workspace advertising excess receipts',()=>{
  const available={state:'ready',schemaVersion:1,businessId:business,customerId:form.customerId,
    actualOn:form.actualOn,channels:[],receivables:[]};
  const parse=(value:unknown,enabled=false)=>parseDirectReceiptOptions(value,business,form.customerId,form.actualOn,enabled);
  expect(parse(available)).toEqual({state:'ready',actualOn:form.actualOn,channels:[],receivables:[]});
  expect(parse({...available,fundsMappingId:heldFunds.mappingId},true)).toMatchObject({fundsMappingId:heldFunds.mappingId});
  expect(parse({...available,fundsMappingId:null},true)).toMatchObject({fundsMappingId:null});
  expect(()=>parse(available,true)).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
  expect(()=>parse({...available,fundsMappingId:heldFunds.mappingId})).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
  expect(()=>parse({...available,fundsMappingId:'guess'},true)).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
});

it('reserves one of 180 funding partitions for the held amount',()=>{
  const applications=Array.from({length:180},(_,index)=>({
    id:id(1000+index),receivableId:id(2000+index),fundingPartitionId:id(3000+index),cents:'1',
  }));
  const selected=(count:number)=>Object.fromEntries(applications.slice(0,count).map(row=>[row.receivableId,row.cents]));
  expect(parseDirectReceiptInput({...form,grossCents:'180',applications:selected(180)}).applications).toEqual(selected(180));
  expect(parseDirectReceiptInput({...excess,grossCents:'180',applications:selected(179)}).fundsMappingId).toBe(heldFunds.mappingId);
  expect(()=>parseDirectReceiptInput({...excess,grossCents:'181',applications:selected(180)})).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
  expect(parseDirectReceiptResult({state:'committed',receipt:{...storedExcess,grossCents:'180',applications:applications.slice(0,179)}},
    business,reference).state).toBe('committed');
  expect(()=>parseDirectReceiptResult({state:'committed',receipt:{...storedExcess,grossCents:'181',applications}},
    business,reference)).toThrow('FINANCE_ACCOUNT_REVIEW_REQUIRED');
});

it('keeps zero-net receipts explicit without permitting absent movements in older receipt formats',()=>{
 const zero={...stored,schemaVersion:5,moneyMovementId:null,externalEvidenceId:null,embeddedFee:{baseSchemaVersion:1,cents:stored.grossCents,netCents:'0',mappingId:id(50),accountId:id(51),evidenceId:null,confirmation:'Synthetic confirmed full-fee receipt'}};
 const parsed=parseDirectReceiptFeeResult({state:'committed',receipt:zero},business,reference).outcome;expect(parsed.state).toBe('committed');if(parsed.state==='committed'){expect(parsed.receipt.moneyMovementId).toBeNull();expect(parsed.receipt.grossCents).toBe(stored.grossCents);expect(parsed.receipt.embeddedFee.netCents).toBe('0');}
 expect(()=>parseDirectReceiptResult({state:'committed',receipt:zero},business,reference)).toThrow();for(const altered of[{...zero,schemaVersion:4},{...zero,moneyMovementId:id(52)},{...zero,embeddedFee:{...zero.embeddedFee,cents:'1'}},{...zero,embeddedFee:{...zero.embeddedFee,netCents:'1'}},{...zero,businessId:id(99)}])expect(()=>parseDirectReceiptFeeResult({state:'committed',receipt:altered},business,reference)).toThrow();
});

it('seals a gross/net fee request and binds both committed receipts to the same source',()=>{
 const identity={operationId:id(60),componentId:id(61),economicFee:{businessId:business,providerNamespace:'synthetic-provider',externalAccountId:stored.accountId,namespace:'fee_record',id:'Fee-A',normalizationRule:'exact_case_v1'},feeEvidence:{reference:'Original fee notice',sha256:'a'.repeat(64)},reason:'Provider confirmed withheld fee'},fee={cents:'1',netCents:(BigInt(form.grossCents)-1n).toString(),mappingId:id(62),confirmation:'Provider confirmed a one cent fee'},input=parseDirectReceiptFeeSave({receipt:form,embeddedFee:fee,feeIdentity:identity},business),receipt={...stored,schemaVersion:4,embeddedFee:{...fee,baseSchemaVersion:1,accountId:id(63),evidenceId:stored.externalEvidenceId}},attribution={schemaVersion:1,businessId:business,componentId:identity.componentId,eventId:stored.eventId,journalLineId:id(64),operationId:identity.operationId,mode:'embedded',cents:fee.cents,sourceSha256:'b'.repeat(64),economicFee:identity.economicFee,feeEvidence:identity.feeEvidence,reason:identity.reason},wire={state:'committed',receipt,feeAttribution:attribution};
 expect(parseDirectReceiptFeeSaveOutcome(wire,business,input).state).toBe('committed');expect(Object.isFrozen(input.receipt.externalIdentity)).toBe(true);expect(Object.isFrozen(input.receipt.applications)).toBe(true);
 expect(()=>parseDirectReceiptFeeSaveOutcome({state:'committed',receipt},business,input)).toThrow();for(const patch of[{eventId:id(99)},{cents:'2'},{economicFee:{...identity.economicFee,id:'Different-Fee'}}])expect(()=>parseDirectReceiptFeeSaveOutcome({...wire,feeAttribution:{...attribution,...patch}},business,input)).toThrow();expect(()=>parseDirectReceiptFeeSave({...input,embeddedFee:{...fee,netCents:'0'}},business)).toThrow();
});
it('admits fee recovery only in explicit mode while preserving old receipts',()=>{const receipt={...stored,schemaVersion:5,moneyMovementId:null,embeddedFee:{baseSchemaVersion:1,cents:stored.grossCents,netCents:'0',mappingId:id(70),accountId:id(71),evidenceId:stored.externalEvidenceId,confirmation:'Provider confirmed full withholding'}};expect(()=>parseDirectReceiptResultForFeeMode({state:'committed',receipt},business,reference,false)).toThrow();expect(parseDirectReceiptResultForFeeMode({state:'committed',receipt},business,reference,true).state).toBe('committed');expect(parseDirectReceiptResultForFeeMode({state:'committed',receipt:stored},business,reference,true)).toEqual(parseDirectReceiptResult({state:'committed',receipt:stored},business,reference));});
