// ACCOUNTING4 P17-P19/6: source preparation only. The retained command must
// independently resolve these sources under the finance/recovery/period fences.
import {createHash} from 'node:crypto';
import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason as reviewed} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseMoneyChannel} from './finance-money-channel-contract.ts';
import {parseFinanceMappingAt} from './finance-mapping-contract.ts';
import {parseInvoiceSetupPeriod} from './invoice-setup-contract.ts';

function require(value:unknown):asserts value{if(!value)throw Error('BUSINESS_TRANSFER_REVIEW_REQUIRED');}
const digest=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const positive=(value:unknown):value is string=>isFinanceCents(value)&&value!=='0';
type Kind='dispatch'|'arrival'|'return'|'same_day';
function kind(value:unknown):value is Kind{return ['dispatch','arrival','return','same_day'].includes(value as Kind);}
function document(value:unknown){require(exact(value,['reference','sha256'])&&reviewed(value.reference)&&[...value.reference].length<=200&&digest(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
function snapshot(value:unknown,businessId:string,on:string){
 require(exact(value,['versionId','effectiveUntil','channel'])&&customerUuid(value.versionId)&&(value.effectiveUntil===null||customerDate(value.effectiveUntil)&&on<value.effectiveUntil));
 const channel=parseMoneyChannel(value.channel,businessId);require(channel.active&&channel.effectiveFrom<=on&&channel.ownershipScope==='dedicated_business'&&(channel.kind==='bank'||channel.kind==='wallet'));
 return Object.freeze({versionId:value.versionId,effectiveUntil:value.effectiveUntil,channel});
}
function external(value:unknown,channel:ReturnType<typeof snapshot>,on:string,signed:bigint){
 require(signed!==0n&&exact(value,['namespace','id','rawReference','confirmedOn','signedCents','confirmation'])&&typeof value.namespace==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(value.namespace)&&reviewed(value.id)&&[...value.id].length<=200&&reviewed(value.rawReference)&&value.confirmedOn===on&&value.signedCents===signed.toString()&&reviewed(value.confirmation));
 return Object.freeze({providerNamespace:channel.channel.providerNamespace!,externalAccountId:channel.channel.accountId,namespace:value.namespace,id:value.id,rawReference:value.rawReference,normalizationRule:'exact_case_v1' as const,confirmedOn:on,signedCents:signed.toString(),confirmation:value.confirmation});
}
function fee(value:unknown){
 require(exact(value,['state','cents','confirmation']));
 if(value.state==='unconfirmed'){require(value.cents===null&&value.confirmation===null);return Object.freeze({state:'unconfirmed' as const,cents:'0',confirmation:null});}
 require(value.state==='confirmed'&&isFinanceCents(value.cents)&&reviewed(value.confirmation));return Object.freeze({state:'confirmed' as const,cents:value.cents,confirmation:value.confirmation});
}
function lot(value:unknown,businessId:string,transferId:string,today:string){
 require(exact(value,['businessId','transferId','dispatchLegId','dispatchOperationId','dispatchOn','grossCents','originChannelId','originAccountId','destinationChannelId','destinationAccountId','transitAccountId','feeExpectationCents','legs'])&&value.businessId===businessId&&value.transferId===transferId&&customerUuid(value.dispatchLegId)&&customerUuid(value.dispatchOperationId)&&customerDate(value.dispatchOn)&&value.dispatchOn<=today&&positive(value.grossCents)&&customerUuid(value.originChannelId)&&customerUuid(value.originAccountId)&&customerUuid(value.destinationChannelId)&&customerUuid(value.destinationAccountId)&&customerUuid(value.transitAccountId)&&(value.feeExpectationCents===null||isFinanceCents(value.feeExpectationCents))&&Array.isArray(value.legs)&&value.legs.length<=10000);
 const dispatchOn=value.dispatchOn;const legIds=new Set<string>([value.dispatchLegId]),operations=new Set<string>([value.dispatchOperationId]),events=new Set<string>();let consumed=0n,unconfirmedFees=0;
 const legs=value.legs.map(row=>{
  require(exact(row,['legId','operationId','eventId','kind','actualOn','principalCents','netCents','feeCents','feeState','sourceSha256'])&&customerUuid(row.legId)&&!legIds.has(row.legId)&&customerUuid(row.operationId)&&!operations.has(row.operationId)&&customerUuid(row.eventId)&&!events.has(row.eventId)&&(row.kind==='arrival'||row.kind==='return')&&customerDate(row.actualOn)&&row.actualOn>=dispatchOn&&row.actualOn<=today&&positive(row.principalCents)&&isFinanceCents(row.netCents)&&isFinanceCents(row.feeCents)&&BigInt(row.principalCents)===BigInt(row.netCents)+BigInt(row.feeCents)&&(row.feeState==='confirmed'||row.feeState==='unconfirmed'&&row.feeCents==='0')&&digest(row.sourceSha256));
  legIds.add(row.legId);operations.add(row.operationId);events.add(row.eventId);consumed+=BigInt(row.principalCents);if(row.feeState==='unconfirmed')unconfirmedFees++;return Object.freeze({...row});
 });
 require(consumed<=BigInt(value.grossCents));return Object.freeze({businessId:value.businessId,transferId:value.transferId,dispatchLegId:value.dispatchLegId,dispatchOperationId:value.dispatchOperationId,dispatchOn,originChannelId:value.originChannelId,originAccountId:value.originAccountId,destinationChannelId:value.destinationChannelId,destinationAccountId:value.destinationAccountId,transitAccountId:value.transitAccountId,feeExpectationCents:value.feeExpectationCents,grossCents:value.grossCents,legs:Object.freeze(legs),remainingCents:(BigInt(value.grossCents)-consumed).toString(),unconfirmedFees,legIds,operations});
}

export function prepareBusinessMoneyTransfer(input:unknown,context:unknown){
 require(exact(input,['schemaVersion','businessId','reference','kind','actualOn','sourceSha256','origin','destination','grossCents','netCents','fee','feeExpectationCents','outflowEvidence','inflowEvidence','settlementEvidence','reason'])&&input.schemaVersion===1&&customerUuid(input.businessId)&&kind(input.kind)&&customerDate(input.actualOn)&&input.actualOn>='1900-01-01'&&digest(input.sourceSha256)&&positive(input.grossCents)&&reviewed(input.reason));
 const reference=input.reference;require(exact(reference,['operationId','recoveryEpoch','transferId','legId'])&&customerUuid(reference.operationId)&&customerUuid(reference.recoveryEpoch)&&customerUuid(reference.transferId)&&customerUuid(reference.legId));
 require(exact(context,['businessId','recoveryEpoch','businessOn','sourceSha256','period','origin','destination','transitMapping','feeMapping','lot'])&&context.businessId===input.businessId&&context.recoveryEpoch===reference.recoveryEpoch&&context.sourceSha256===input.sourceSha256&&customerDate(context.businessOn)&&input.actualOn<=context.businessOn);
 const period=parseInvoiceSetupPeriod(context.period,'current');require(period.state==='open'&&typeof period.generation==='string'&&BigInt(period.generation)%2n===0n&&period.startsOn<=input.actualOn&&input.actualOn<=period.throughOn);
 const existing=input.kind==='arrival'||input.kind==='return'?lot(context.lot,input.businessId,reference.transferId,context.businessOn):null;
 if(!existing)require(context.lot===null);else require(input.actualOn>=existing.dispatchOn&&!existing.legIds.has(reference.legId)&&!existing.operations.has(reference.operationId));
 const origin=snapshot(context.origin,input.businessId,input.kind==='arrival'?existing!.dispatchOn:input.actualOn),destination=snapshot(context.destination,input.businessId,input.kind==='return'?existing!.dispatchOn:input.actualOn);
 require(exact(input.origin,['channelId','version'])&&input.origin.channelId===origin.channel.channelId&&input.origin.version===origin.channel.version&&exact(input.destination,['channelId','version'])&&input.destination.channelId===destination.channel.channelId&&input.destination.version===destination.channel.version&&origin.channel.channelId!==destination.channel.channelId&&origin.channel.accountId!==destination.channel.accountId);
 if(existing)require(existing.originChannelId===origin.channel.channelId&&existing.originAccountId===origin.channel.accountId&&existing.destinationChannelId===destination.channel.channelId&&existing.destinationAccountId===destination.channel.accountId);
 const transit=input.kind==='same_day'?null:parseFinanceMappingAt(context.transitMapping,'transfer_transit',input.actualOn);
 if(input.kind==='same_day')require(context.transitMapping===null);else require(transit&&transit.accountCode==='1060'&&transit.accountType==='asset'&&transit.normalSide==='debit'&&transit.controlKind==='transfer_transit'&&transit.accountId!==origin.channel.accountId&&transit.accountId!==destination.channel.accountId&&(!existing||existing.transitAccountId===transit.accountId));
 const gross=BigInt(input.grossCents),settled=input.kind==='dispatch'?null:fee(input.fee),net=input.kind==='dispatch'?null:input.netCents;
 require(net===null||isFinanceCents(net));
 if(input.kind==='dispatch')require(input.fee===null&&input.netCents===null&&(input.feeExpectationCents===null||isFinanceCents(input.feeExpectationCents))&&input.inflowEvidence===null);
 else require(input.feeExpectationCents===null&&isFinanceCents(net)&&gross===BigInt(net)+BigInt(settled!.cents));
 if(existing)require(gross<=BigInt(existing.remainingCents));
 const feeMapping=settled&&settled.cents!=='0'?parseFinanceMappingAt(context.feeMapping,'fee',input.actualOn):null;
 if(settled&&settled.cents!=='0')require(feeMapping&&feeMapping.accountCode==='5300'&&feeMapping.accountType==='expense'&&feeMapping.normalSide==='debit'&&feeMapping.controlKind===null&&feeMapping.accountId!==origin.channel.accountId&&feeMapping.accountId!==destination.channel.accountId&&feeMapping.accountId!==transit?.accountId);else require(context.feeMapping===null);
 const outgoing=input.kind==='dispatch'||input.kind==='same_day'?external(input.outflowEvidence,origin,input.actualOn,-gross):null;
 if(!outgoing)require(input.outflowEvidence===null);
 const moneyTarget=input.kind==='return'?origin:destination,incoming=net!==null&&net!=='0'?external(input.inflowEvidence,moneyTarget,input.actualOn,BigInt(net)):null;
 if(!incoming)require(input.inflowEvidence===null);
 const proof=document(input.settlementEvidence),lines:{accountId:string;role:'origin_money'|'destination_money'|'transit'|'fee';debitCents:string;creditCents:string}[]=[];
 const line=(accountId:string,role:typeof lines[number]['role'],debit:bigint,credit:bigint)=>{require((debit>0n)!==(credit>0n));lines.push(Object.freeze({accountId,role,debitCents:debit.toString(),creditCents:credit.toString()}));};
 if(input.kind==='dispatch'){line(transit!.accountId!,'transit',gross,0n);line(origin.channel.accountId,'origin_money',0n,gross);}
 else{if(net!=='0')line(moneyTarget.channel.accountId,input.kind==='return'?'origin_money':'destination_money',BigInt(net!),0n);if(settled!.cents!=='0')line(feeMapping!.accountId!,'fee',BigInt(settled!.cents),0n);line(input.kind==='same_day'?origin.channel.accountId:transit!.accountId!,input.kind==='same_day'?'origin_money':'transit',0n,gross);}
 require(lines.reduce((sum,row)=>sum+BigInt(row.debitCents)-BigInt(row.creditCents),0n)===0n);
 const remaining=input.kind==='dispatch'?input.grossCents:input.kind==='same_day'?'0':(BigInt(existing!.remainingCents)-gross).toString(),warnings:string[]=[];
 if(remaining!=='0'&&(settled?.state==='unconfirmed'||existing&&existing.unconfirmedFees>0))warnings.push('unconfirmed_transfer_fee');if(input.kind!=='same_day'&&remaining!=='0')warnings.push('transfer_in_transit');
 const body=Object.freeze({profile:'crest.business-money-transfer-plan.v1' as const,businessId:input.businessId,reference:Object.freeze({...reference}),kind:input.kind,template:input.kind==='dispatch'?'P17' as const:input.kind==='same_day'?'P19' as const:'P18' as const,actualOn:input.actualOn,period:Object.freeze({...period}),sourceSha256:input.sourceSha256,origin,destination,transitMapping:transit?Object.freeze({...transit}):null,feeMapping:feeMapping?Object.freeze({...feeMapping}):null,grossCents:input.grossCents,netCents:net,fee:settled,feeExpectationCents:existing?existing.feeExpectationCents:input.feeExpectationCents,outflowEvidence:outgoing,inflowEvidence:incoming,settlementEvidence:proof,reason:input.reason,priorLegs:existing?existing.legs:Object.freeze([]),remainingTransitCents:remaining,journal:Object.freeze(lines),moneyMovements:Object.freeze([...(outgoing?[Object.freeze({accountId:origin.channel.accountId,signedCents:outgoing.signedCents})]:[]),...(incoming?[Object.freeze({accountId:moneyTarget.channel.accountId,signedCents:incoming.signedCents})]:[])]),warnings:Object.freeze(warnings),postingAuthorized:false as const,completeBooks:false as const});
 return Object.freeze({...body,planSha256:createHash('sha256').update(JSON.stringify(body)).digest('hex')});
}
