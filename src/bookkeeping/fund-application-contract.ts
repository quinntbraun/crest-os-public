import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';

const validDate=(value:unknown):value is string=>customerDate(value)&&value>='1900-01-01';
const positive=(value:unknown):value is string=>isFinanceCents(value)&&value!=='0';
function range(value:unknown){
  check(exact(value,['firstCent','lastCent'])&&positive(value.firstCent)&&positive(value.lastCent)
    &&BigInt(value.firstCent)<=BigInt(value.lastCent));
  return {firstCent:value.firstCent,lastCent:value.lastCent};
}

export function parseFundApplicationReference(value:unknown){
  check(exact(value,['operationId','recoveryEpoch','fundApplicationId'])&&customerUuid(value.operationId)
    &&customerUuid(value.recoveryEpoch)&&customerUuid(value.fundApplicationId));
  return {operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,fundApplicationId:value.fundApplicationId};
}

export function parseFundApplicationInput(value:unknown){
  check(exact(value,['reference','fundLotId','receivableId','customerId','effectiveOn','firstCent','lastCent','reason'])
    &&customerUuid(value.fundLotId)&&customerUuid(value.receivableId)&&customerUuid(value.customerId)
    &&validDate(value.effectiveOn)&&financeAccountReviewReason(value.reason));
  return {reference:parseFundApplicationReference(value.reference),fundLotId:value.fundLotId,
    receivableId:value.receivableId,customerId:value.customerId,effectiveOn:value.effectiveOn,
    ...range({firstCent:value.firstCent,lastCent:value.lastCent}),reason:value.reason};
}

function receivableSource(value:unknown,invoiceId:unknown,effectiveOn:string){
  if(exact(value,['kind','originId','cutoverId','reference','effectiveOn'])&&(value.kind==='opening'||value.kind==='legacy_collection_failure')){
    check(invoiceId===null&&customerUuid(value.originId)&&customerUuid(value.cutoverId)
      &&financeAccountReviewReason(value.reference)&&[...value.reference].length<=200&&validDate(value.effectiveOn)&&value.effectiveOn<=effectiveOn);
    return {kind:value.kind as 'opening'|'legacy_collection_failure',originId:value.originId,cutoverId:value.cutoverId,reference:value.reference,effectiveOn:value.effectiveOn};
  }
  check(exact(value,['kind','invoiceId','reference','effectiveOn'])&&value.kind==='invoice'&&customerUuid(value.invoiceId)&&value.invoiceId===invoiceId
    &&typeof value.reference==='string'&&/^[A-Za-z0-9][A-Za-z0-9-]{0,79}-[1-9][0-9]{0,18}$/.test(value.reference)
    &&validDate(value.effectiveOn)&&value.effectiveOn<=effectiveOn);
  return {kind:'invoice' as const,invoiceId:value.invoiceId,reference:value.reference,effectiveOn:value.effectiveOn};
}

function fundSource(value:unknown,unapplicationId:unknown){
  if(exact(value,['kind','eventId'])&&value.kind==='legacy_settlement'){
    check(unapplicationId===null&&customerUuid(value.eventId));
    return {kind:'legacy_settlement' as const,eventId:value.eventId};
  }
  if(exact(value,['kind','decisionId','eventId'])&&value.kind==='identified_inflow'){
    check(unapplicationId===null&&customerUuid(value.decisionId)&&customerUuid(value.eventId));
    return {kind:'identified_inflow' as const,decisionId:value.decisionId,eventId:value.eventId};
  }
  if(exact(value,['kind','cutoverId','itemId','eventId'])&&value.kind==='opening'){
    check(unapplicationId===null&&customerUuid(value.cutoverId)&&customerUuid(value.itemId)&&customerUuid(value.eventId));
    return {kind:'opening' as const,cutoverId:value.cutoverId,itemId:value.itemId,eventId:value.eventId};
  }
  if(exact(value,['kind','unapplicationId','eventId'])&&value.kind==='release'){
    check(customerUuid(value.unapplicationId)&&value.unapplicationId===unapplicationId&&customerUuid(value.eventId));
    return {kind:'release' as const,unapplicationId:value.unapplicationId,eventId:value.eventId};
  }
  if(exact(value,['kind','componentId','eventId'])&&value.kind==='collection_failure_settlement'){
    check(unapplicationId===null&&customerUuid(value.componentId)&&customerUuid(value.eventId));
    return {kind:'collection_failure_settlement' as const,componentId:value.componentId,eventId:value.eventId};
  }
  check(exact(value,['kind','eventId'])&&(value.kind==='receipt'||value.kind==='collection_failure_recredit')
    &&unapplicationId===null&&customerUuid(value.eventId));
  return {kind:value.kind,eventId:value.eventId};
}

function availableLots(value:unknown,effectiveOn:string){
  check(Array.isArray(value)&&value.length<=180);
  const lots=value.map((lot:unknown)=>{
    check(exact(lot,['fundLotId','heldOn','availableRanges'])&&customerUuid(lot.fundLotId)&&validDate(lot.heldOn)
      &&lot.heldOn<=effectiveOn&&Array.isArray(lot.availableRanges)&&lot.availableRanges.length>=1&&lot.availableRanges.length<=180);
    const availableRanges=lot.availableRanges.map(range);
    check(availableRanges.every((item,index)=>index===0||BigInt(availableRanges[index-1]!.lastCent)+1n<BigInt(item.firstCent)));
    return {fundLotId:lot.fundLotId,heldOn:lot.heldOn,availableRanges};
  });
  check(new Set(lots.map(lot=>lot.fundLotId)).size===lots.length);
  return lots;
}

export function parseFundApplicationOptions(value:unknown,businessId:string,customerId:string,invoiceId:string,requestedOn:string|null){
  if(exact(value,['state'])&&value.state==='absent')return {state:'absent' as const};
  check(exact(value,['state','schemaVersion','businessId','customerId','invoiceId','receivableId','effectiveOn',
    'availableBalanceCents','openPeriod','lots'])
    &&value.state==='review'&&value.schemaVersion===1&&value.businessId===businessId&&value.customerId===customerId
    &&value.invoiceId===invoiceId&&customerUuid(value.receivableId)&&validDate(value.effectiveOn)
    &&(requestedOn===null||requestedOn===value.effectiveOn)&&isFinanceCents(value.availableBalanceCents)
    &&typeof value.openPeriod==='boolean'&&Array.isArray(value.lots)&&value.lots.length<=180);
  const effectiveOn=value.effectiveOn;
  const lots=availableLots(value.lots,effectiveOn);
  return {state:'review' as const,receivableId:value.receivableId,effectiveOn,availableBalanceCents:value.availableBalanceCents,
    openPeriod:value.openPeriod,lots};
}

export function parseReceivableFundApplicationOptions(value:unknown,businessId:string,customerId:string,receivableId:string,requestedOn:string|null){
  if(exact(value,['state'])&&value.state==='absent')return {state:'absent' as const};
  check(exact(value,['state','schemaVersion','businessId','customerId','invoiceId','receivableId','effectiveOn',
    'receivableSource','availableBalanceCents','openPeriod','lots'])&&value.state==='review'&&value.schemaVersion===2
    &&value.businessId===businessId&&value.customerId===customerId&&value.receivableId===receivableId&&customerUuid(value.receivableId)
    &&validDate(value.effectiveOn)&&(requestedOn===null||requestedOn===value.effectiveOn)
    &&isFinanceCents(value.availableBalanceCents)&&typeof value.openPeriod==='boolean');
  const source=receivableSource(value.receivableSource,value.invoiceId,value.effectiveOn),lots=availableLots(value.lots,value.effectiveOn);
  if(source.kind==='legacy_collection_failure')check(source.originId===value.receivableId);
  return {state:'review' as const,receivableId:value.receivableId,effectiveOn:value.effectiveOn,
    availableBalanceCents:value.availableBalanceCents,openPeriod:value.openPeriod,lots,receivableSource:source};
}

export function parseFundApplicationResult(value:unknown,businessId:string,reference:ReturnType<typeof parseFundApplicationReference>){
  if(exact(value,['state'])&&value.state==='absent')return {state:'absent' as const};
  if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return {state:'conflict' as const,reason:'operation' as const};
  if(exact(value,['state','receipt'])&&value.state==='retired'){
    const {receipt}=value;
    check(exact(receipt,['schemaVersion','businessId','operationId','fundApplicationId','originalEpoch','reviewEpoch','reason'])
      &&receipt.schemaVersion===1&&receipt.businessId===businessId&&receipt.operationId===reference.operationId
      &&receipt.fundApplicationId===reference.fundApplicationId&&receipt.originalEpoch===reference.recoveryEpoch
      &&customerUuid(receipt.reviewEpoch)&&financeAccountReviewReason(receipt.reason));
    return {state:'retired' as const,receipt:{fundApplicationId:reference.fundApplicationId,reviewEpoch:receipt.reviewEpoch,reason:receipt.reason}};
  }
  check(exact(value,['state','receipt'])&&value.state==='committed');
  const {receipt}=value;
  const fields=['schemaVersion','businessId','operationId','fundApplicationId','eventId','fundLotId','unapplicationId',
    'fundingOriginId','parentPartitionId','customerId','receivableId','invoiceId','arAccountId','fundsAccountId','mappingId',
    'effectiveOn','firstCent','lastCent','cents','reason'];
  check((exact(receipt,fields)&&receipt.schemaVersion===1&&customerUuid(receipt.unapplicationId)
    ||exact(receipt,[...fields,'receiptEventId'])&&receipt.schemaVersion===2&&receipt.unapplicationId===null&&customerUuid(receipt.receiptEventId)
    ||exact(receipt,[...fields,'collectionFailureRecreditEventId'])&&receipt.schemaVersion===3&&receipt.unapplicationId===null
      &&customerUuid(receipt.collectionFailureRecreditEventId)
    ||exact(receipt,[...fields,'collectionFailureSettlementEventId','collectionFailureSettlementComponentId'])
      &&receipt.schemaVersion===4&&receipt.unapplicationId===null&&customerUuid(receipt.collectionFailureSettlementEventId)
      &&customerUuid(receipt.collectionFailureSettlementComponentId)
    ||exact(receipt,[...fields,'fundSource','receivableSource'])&&(receipt.schemaVersion===5||receipt.schemaVersion===6||receipt.schemaVersion===7))
    &&receipt.businessId===businessId&&receipt.operationId===reference.operationId
    &&receipt.fundApplicationId===reference.fundApplicationId&&customerUuid(receipt.eventId)&&customerUuid(receipt.fundLotId)
    &&customerUuid(receipt.fundingOriginId)&&customerUuid(receipt.parentPartitionId)
    &&customerUuid(receipt.customerId)&&customerUuid(receipt.receivableId)
    &&(customerUuid(receipt.invoiceId)||receipt.invoiceId===null&&(receipt.schemaVersion===5||receipt.schemaVersion===6||receipt.schemaVersion===7))
    &&(customerUuid(receipt.unapplicationId)||receipt.unapplicationId===null)
    &&customerUuid(receipt.arAccountId)&&customerUuid(receipt.fundsAccountId)&&receipt.arAccountId!==receipt.fundsAccountId
    &&customerUuid(receipt.mappingId)&&validDate(receipt.effectiveOn)&&positive(receipt.cents)&&financeAccountReviewReason(receipt.reason));
  const consumed=range({firstCent:receipt.firstCent,lastCent:receipt.lastCent});
  check(BigInt(receipt.cents)===BigInt(consumed.lastCent)-BigInt(consumed.firstCent)+1n);
  const sources=receipt.schemaVersion===5||receipt.schemaVersion===6||receipt.schemaVersion===7?{
    fundSource:fundSource(receipt.fundSource,receipt.unapplicationId),
    receivableSource:receivableSource(receipt.receivableSource,receipt.invoiceId,receipt.effectiveOn),
  }:null;
  const failed=sources?.receivableSource.kind==='legacy_collection_failure';
  const earlier=sources?.fundSource.kind==='legacy_settlement';
  check((receipt.schemaVersion===7)===(failed||earlier));
  if(failed)check(sources.receivableSource.originId===receipt.receivableId);
  if(earlier)check(sources.fundSource.eventId===receipt.fundLotId);
  if(receipt.schemaVersion===7){
    if(sources?.fundSource.kind==='identified_inflow')check(sources.fundSource.decisionId===receipt.fundLotId);
  }else if(receipt.schemaVersion===6){
    check(sources?.fundSource.kind==='identified_inflow'&&sources.fundSource.decisionId===receipt.fundLotId);
  }else if(sources){
    check(sources.fundSource.kind!=='identified_inflow'&&(sources.fundSource.kind==='opening'||sources.receivableSource.kind==='opening'));
  }
  check(sources===null||sources.fundSource.eventId!==receipt.eventId);
  if(sources?.fundSource.kind==='opening'&&sources.receivableSource.kind==='opening')check(sources.fundSource.cutoverId===sources.receivableSource.cutoverId);
  return {state:'committed' as const,receipt:{fundApplicationId:reference.fundApplicationId,eventId:receipt.eventId,
    fundLotId:receipt.fundLotId,unapplicationId:receipt.unapplicationId,
    ...(customerUuid(receipt.receiptEventId)?{receiptEventId:receipt.receiptEventId}:{}),
    ...(customerUuid(receipt.collectionFailureRecreditEventId)?{collectionFailureRecreditEventId:receipt.collectionFailureRecreditEventId}:{}),
    ...(customerUuid(receipt.collectionFailureSettlementEventId)&&customerUuid(receipt.collectionFailureSettlementComponentId)?{
      collectionFailureSettlementEventId:receipt.collectionFailureSettlementEventId,
      collectionFailureSettlementComponentId:receipt.collectionFailureSettlementComponentId}:{}),
    fundingOriginId:receipt.fundingOriginId,
    parentPartitionId:receipt.parentPartitionId,customerId:receipt.customerId,receivableId:receipt.receivableId,invoiceId:receipt.invoiceId,
    arAccountId:receipt.arAccountId,fundsAccountId:receipt.fundsAccountId,mappingId:receipt.mappingId,effectiveOn:receipt.effectiveOn,
    ...consumed,cents:receipt.cents,reason:receipt.reason,...(sources??{})}};
}

export function fundApplicationMatchesInput(result:Extract<ReturnType<typeof parseFundApplicationResult>,{state:'committed'}>,
  input:ReturnType<typeof parseFundApplicationInput>){
  const {receipt}=result;
  return receipt.fundLotId===input.fundLotId&&receipt.receivableId===input.receivableId&&receipt.customerId===input.customerId
    &&receipt.effectiveOn===input.effectiveOn&&receipt.firstCent===input.firstCent&&receipt.lastCent===input.lastCent
    &&receipt.reason===input.reason;
}
