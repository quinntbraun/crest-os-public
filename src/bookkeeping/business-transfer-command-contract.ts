import {sameChecks,selectedChecks} from './physical-money-input.ts';
import {customerDate,customerUuid,customerVersion,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {identifiedTransferArrival,identifiedTransferTotals,verifyTransferTimeline} from './identified-transfer-arrivals.ts';
function require(value:unknown):asserts value{if(!value)throw Error('BUSINESS_TRANSFER_COMMAND_REVIEW_REQUIRED');}
const positive=(value:unknown):value is string=>isFinanceCents(value)&&value!=='0';
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function note(value:unknown,max=1000){require(financeAccountReviewReason(value)&&[...value].length<=max);return value;}
function kind(value:unknown){require(value==='dispatch'||value==='arrival'||value==='return'||value==='same_day');return value;}
function document(value:unknown){require(exact(value,['reference','sha256'])&&hash(value.sha256));return Object.freeze({reference:note(value.reference,200),sha256:value.sha256});}
function evidence(value:unknown){require(exact(value,['namespace','id','rawReference','confirmation'])&&typeof value.namespace==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(value.namespace));return Object.freeze({namespace:value.namespace,id:note(value.id,200),rawReference:note(value.rawReference),confirmation:note(value.confirmation)});}
export function parseBusinessTransferOperation(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','transferId','legId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.transferId)&&customerUuid(value.legId));
 return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,transferId:value.transferId,legId:value.legId});
}
export type BusinessTransferOperation=ReturnType<typeof parseBusinessTransferOperation>;
function amounts(gross:unknown,net:unknown,fee:unknown,state:unknown,which:ReturnType<typeof kind>){
 require(positive(gross));if(which==='dispatch'){require(net===null&&fee===null&&state===null);return;}
 require(isFinanceCents(net)&&isFinanceCents(fee)&&BigInt(gross)===BigInt(net)+BigInt(fee)&&(state==='confirmed'||state==='unconfirmed'&&fee==='0'));
}
export function parseBusinessTransferSaveRequest(value:unknown){
 require(exact(value,['operation','body']));const operation=parseBusinessTransferOperation(value.operation),b=value.body,selection=selectedChecks(b);
 require(exact(b,['transferId','legId','kind','actualOn','originChannelId','destinationChannelId','originVersion','destinationVersion','grossCents','netCents','feeState','feeCents','feeConfirmation','feeExpectationCents','expectedRemainingCents','outflowEvidence','inflowEvidence','settlementEvidence','reason',...Object.keys(selection)])&&b.transferId===operation.transferId&&b.legId===operation.legId&&customerDate(b.actualOn)&&b.actualOn>='1900-01-01'&&customerUuid(b.originChannelId)&&customerUuid(b.destinationChannelId)&&b.originChannelId!==b.destinationChannelId&&customerVersion(b.originVersion)&&customerVersion(b.destinationVersion));
 const selected=kind(b.kind),initial=selected==='dispatch'||selected==='same_day';amounts(b.grossCents,b.netCents,b.feeCents,b.feeState,selected);
 require(initial?b.expectedRemainingCents===null:isFinanceCents(b.expectedRemainingCents)&&BigInt(b.grossCents as string)<=BigInt(b.expectedRemainingCents));
 require(selected==='dispatch'?(b.feeExpectationCents===null||isFinanceCents(b.feeExpectationCents))&&b.feeConfirmation===null:b.feeExpectationCents===null);
 const feeConfirmation=b.feeState==='confirmed'?note(b.feeConfirmation):null;if(feeConfirmation===null)require(b.feeConfirmation===null);
 const outflow=initial?evidence(b.outflowEvidence):null;if(!initial)require(b.outflowEvidence===null);
 const inflow=b.netCents!==null&&b.netCents!=='0'?evidence(b.inflowEvidence):null;if(!inflow)require(b.inflowEvidence===null);
 return Object.freeze({operation,body:Object.freeze({...selection,transferId:operation.transferId,legId:operation.legId,kind:selected,actualOn:b.actualOn,originChannelId:b.originChannelId,destinationChannelId:b.destinationChannelId,originVersion:b.originVersion,destinationVersion:b.destinationVersion,grossCents:b.grossCents as string,netCents:b.netCents as string|null,feeState:b.feeState as 'confirmed'|'unconfirmed'|null,feeCents:b.feeCents as string|null,feeConfirmation,feeExpectationCents:b.feeExpectationCents as string|null,expectedRemainingCents:b.expectedRemainingCents as string|null,outflowEvidence:outflow,inflowEvidence:inflow,settlementEvidence:document(b.settlementEvidence),reason:note(b.reason)})});
}
export type BusinessTransferSaveRequest=ReturnType<typeof parseBusinessTransferSaveRequest>;
export function parseBusinessTransferReceipt(value:unknown,businessId:string,operation:BusinessTransferOperation){
 const selection=selectedChecks(value);
 require(customerUuid(businessId)&&exact(value,['schemaVersion','businessId','transferId','legId','operationId','kind','actualOn','grossCents','netCents','feeState','feeCents','eventId','remainingTransitCents',...Object.keys(selection)])&&value.schemaVersion===1&&value.businessId===businessId&&value.transferId===operation.transferId&&value.legId===operation.legId&&value.operationId===operation.operationId&&customerUuid(value.eventId)&&customerDate(value.actualOn)&&value.actualOn>='1900-01-01'&&isFinanceCents(value.remainingTransitCents));
 const selected=kind(value.kind);amounts(value.grossCents,value.netCents,value.feeCents,value.feeState,selected);
 require(selected==='dispatch'?value.remainingTransitCents===value.grossCents:selected!=='same_day'||value.remainingTransitCents==='0');
 return Object.freeze({schemaVersion:1 as const,businessId,...selection,transferId:operation.transferId,legId:operation.legId,operationId:operation.operationId,kind:selected,actualOn:value.actualOn,grossCents:value.grossCents as string,netCents:value.netCents as string|null,feeState:value.feeState as 'confirmed'|'unconfirmed'|null,feeCents:value.feeCents as string|null,eventId:value.eventId,remainingTransitCents:value.remainingTransitCents});
}
export function checkTransferReceipt(receipt:ReturnType<typeof parseBusinessTransferReceipt>,b:ReturnType<typeof parseBusinessTransferSaveRequest>['body']){
 require(sameChecks(receipt.checkItems,b.checkItems)&&receipt.kind===b.kind&&receipt.actualOn===b.actualOn&&receipt.grossCents===b.grossCents&&receipt.netCents===b.netCents&&receipt.feeState===b.feeState&&receipt.feeCents===b.feeCents);
   if(b.expectedRemainingCents!==null)require(receipt.remainingTransitCents===(BigInt(b.expectedRemainingCents)-BigInt(b.grossCents)).toString());
}
export function parseBusinessTransferOutcome(value:unknown,businessId:string,operation:BusinessTransferOperation,reviewEpoch:string,mode:'save'|'lookup'|'retire'){
 require(customerUuid(businessId)&&customerUuid(reviewEpoch));operation=parseBusinessTransferOperation(operation);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required')){require(mode==='lookup'&&value.state===(operation.recoveryEpoch===reviewEpoch?'absent':'review_required'));return Object.freeze({state:value.state});}
 require(exact(value,['state','receipt']));
 if(value.state==='retired'){
  require(mode!=='save');const r=value.receipt;
  require(exact(r,['schemaVersion','state','businessId','operationId','originalEpoch','reviewEpoch','transferId','legId','auditEventId'])&&r.schemaVersion===1&&r.state==='retired'&&r.businessId===businessId&&r.operationId===operation.operationId&&r.originalEpoch===operation.recoveryEpoch&&customerUuid(r.reviewEpoch)&&r.transferId===operation.transferId&&r.legId===operation.legId&&customerUuid(r.auditEventId));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,state:'retired' as const,businessId,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,reviewEpoch:r.reviewEpoch,transferId:operation.transferId,legId:operation.legId,auditEventId:r.auditEventId})});
 }
 require(value.state==='committed');return Object.freeze({state:'committed' as const,receipt:parseBusinessTransferReceipt(value.receipt,businessId,operation)});
}
function parseOrdinaryBusinessTransferHistory(value:unknown,businessId:string,transferId:string){
 require(customerUuid(businessId)&&customerUuid(transferId)&&exact(value,['schemaVersion','businessId','transferId','originChannelId','destinationChannelId','originAccountId','destinationAccountId','grossCents','feeExpectationCents','remainingTransitCents','state','legs','completeBooks','sourceSha256'])&&value.schemaVersion===1&&value.businessId===businessId&&value.transferId===transferId&&value.completeBooks===false&&hash(value.sourceSha256)&&positive(value.grossCents)&&isFinanceCents(value.remainingTransitCents)&&(value.feeExpectationCents===null||isFinanceCents(value.feeExpectationCents))&&Array.isArray(value.legs)&&value.legs.length>=1&&value.legs.length<=10000);
 for(const key of ['originChannelId','destinationChannelId','originAccountId','destinationAccountId'])require(customerUuid(value[key]));require(value.originChannelId!==value.destinationChannelId&&value.originAccountId!==value.destinationAccountId);
 let remaining=BigInt(value.grossCents),sequence=0n,initialOn:string|undefined;const ids=new Set<string>(),operations=new Set<string>(),events=new Set<string>();
 const rawLegs=value.legs;const legs=rawLegs.map((row,index)=>{
  require(exact(row,['legId','operationId','eventId','commitSequence','kind','actualOn','grossCents','netCents','feeState','feeCents','feeConfirmation','originVersionId','destinationVersionId','transitMappingId','feeMappingId','outflowEvidenceId','inflowEvidenceId','outflowConfirmation','inflowConfirmation','settlementEvidence','reason','createdBy','createdAt'])&&customerUuid(row.legId)&&!ids.has(row.legId)&&customerUuid(row.operationId)&&!operations.has(row.operationId)&&customerUuid(row.eventId)&&!events.has(row.eventId)&&customerVersion(row.commitSequence)&&BigInt(row.commitSequence)>sequence&&customerDate(row.actualOn)&&row.actualOn>='1900-01-01'&&customerUuid(row.originVersionId)&&customerUuid(row.destinationVersionId)&&customerUuid(row.createdBy)&&customerInstant(row.createdAt));
  const selected=kind(row.kind);amounts(row.grossCents,row.netCents,row.feeCents,row.feeState,selected);
  if(index===0){require((selected==='dispatch'||selected==='same_day')&&row.grossCents===value.grossCents);initialOn=row.actualOn;if(selected==='same_day'){require(rawLegs.length===1);remaining=0n;}}
  else{require((selected==='arrival'||selected==='return')&&row.actualOn>=initialOn!&&BigInt(row.grossCents as string)<=remaining);remaining-=BigInt(row.grossCents as string);}
  require(selected==='same_day'?row.transitMappingId===null:customerUuid(row.transitMappingId));require(row.feeCents!==null&&row.feeCents!=='0'?customerUuid(row.feeMappingId):row.feeMappingId===null);
  require(row.feeState==='confirmed'?financeAccountReviewReason(row.feeConfirmation):row.feeConfirmation===null);
  require(selected==='dispatch'||selected==='same_day'?customerUuid(row.outflowEvidenceId)&&financeAccountReviewReason(row.outflowConfirmation):row.outflowEvidenceId===null&&row.outflowConfirmation===null);
  require(row.netCents!==null&&row.netCents!=='0'?customerUuid(row.inflowEvidenceId)&&financeAccountReviewReason(row.inflowConfirmation):row.inflowEvidenceId===null&&row.inflowConfirmation===null);
  const settlementEvidence=document(row.settlementEvidence),reason=note(row.reason);ids.add(row.legId);operations.add(row.operationId);events.add(row.eventId);sequence=BigInt(row.commitSequence);
  return Object.freeze({legId:row.legId,operationId:row.operationId,eventId:row.eventId,commitSequence:row.commitSequence,kind:selected,actualOn:row.actualOn,grossCents:row.grossCents as string,netCents:row.netCents as string|null,feeState:row.feeState as 'confirmed'|'unconfirmed'|null,feeCents:row.feeCents as string|null,feeConfirmation:row.feeConfirmation as string|null,originVersionId:row.originVersionId,destinationVersionId:row.destinationVersionId,transitMappingId:row.transitMappingId as string|null,feeMappingId:row.feeMappingId as string|null,outflowEvidenceId:row.outflowEvidenceId as string|null,inflowEvidenceId:row.inflowEvidenceId as string|null,outflowConfirmation:row.outflowConfirmation as string|null,inflowConfirmation:row.inflowConfirmation as string|null,settlementEvidence,reason,createdBy:row.createdBy,createdAt:row.createdAt});
 });
 require(value.remainingTransitCents===remaining.toString()&&value.state===(remaining===0n?'settled':'in_transit'));
 return Object.freeze({schemaVersion:1 as const,businessId,transferId,originChannelId:value.originChannelId as string,destinationChannelId:value.destinationChannelId as string,originAccountId:value.originAccountId as string,destinationAccountId:value.destinationAccountId as string,grossCents:value.grossCents,feeExpectationCents:value.feeExpectationCents as string|null,remainingTransitCents:value.remainingTransitCents,state:remaining===0n?'settled' as const:'in_transit' as const,legs:Object.freeze(legs),completeBooks:false as const,sourceSha256:value.sourceSha256});
}
type TransferHistory = ReturnType<typeof parseDispatchHistory> & {
 readonly identifiedArrivals?: readonly ReturnType<typeof identifiedTransferArrival>[];
};
export function parseBusinessTransferHistory(value:unknown,businessId:string,transferId:string):TransferHistory{
 if(!value||typeof value!=='object'||!('identifiedArrivals' in value))return parseDispatchHistory(value,businessId,transferId);
 const {identifiedArrivals,...raw}=value as Record<string,unknown>;
 require(Array.isArray(identifiedArrivals)&&identifiedArrivals.length>0&&identifiedArrivals.length<=20000
   &&isFinanceCents(raw.remainingTransitCents)&&raw.state===(raw.remainingTransitCents==='0'?'settled':'in_transit'));
 const totals=identifiedTransferTotals(),ids=new Set<string>();
 let previous=0n;
 const entries=identifiedArrivals.map((item:unknown)=>{
   const a=identifiedTransferArrival(item,businessId,transferId);
   require(!ids.has(a.id)&&BigInt(a.groupSequence)>previous);
   ids.add(a.id);previous=BigInt(a.groupSequence);totals.add(a);
   return a;
 });
 const before=BigInt(raw.remainingTransitCents)+totals.total;
 const base=parseDispatchHistory({...raw,remainingTransitCents:before.toString(),state:before?'in_transit':'settled'},businessId,transferId);
 verifyTransferTimeline(base,entries);
 return Object.freeze({...base,remainingTransitCents:raw.remainingTransitCents,state:raw.state as 'settled'|'in_transit',
   identifiedArrivals:Object.freeze(entries)});
}
function parseDispatchHistory(value:unknown,businessId:string,transferId:string){
 if(!value||typeof value!=='object'||Array.isArray(value)||(value as Record<string,unknown>).schemaVersion!==2)return parseOrdinaryBusinessTransferHistory(value,businessId,transferId);
 require(exact(value,['schemaVersion','businessId','transferId','originChannelId','destinationChannelId','originAccountId','destinationAccountId','grossCents','feeExpectationCents','remainingTransitCents','state','legs','completeBooks','sourceSha256','originKind','dispatchResolutionId','dispatchSourceSha256','reversedDispatchCents','currentPrincipalCents','dispatchCorrections','withdrawnOn'])&&customerDate(value.withdrawnOn)&&value.originKind==='existing_withdrawal'&&customerUuid(value.dispatchResolutionId)&&hash(value.dispatchSourceSha256)&&isFinanceCents(value.grossCents)&&isFinanceCents(value.remainingTransitCents)&&isFinanceCents(value.reversedDispatchCents)&&isFinanceCents(value.currentPrincipalCents)&&BigInt(value.currentPrincipalCents)+BigInt(value.reversedDispatchCents)===BigInt(value.grossCents)&&BigInt(value.remainingTransitCents)<=BigInt(value.currentPrincipalCents)&&Array.isArray(value.dispatchCorrections)&&value.dispatchCorrections.length<=10000);
 const projected={...value};for(const key of ['originKind','dispatchResolutionId','dispatchSourceSha256','reversedDispatchCents','currentPrincipalCents','dispatchCorrections','withdrawnOn'])delete projected[key];const ordinaryRemaining=(BigInt(value.remainingTransitCents)+BigInt(value.reversedDispatchCents)).toString();
 const base=parseOrdinaryBusinessTransferHistory({...projected,schemaVersion:1,remainingTransitCents:ordinaryRemaining,state:ordinaryRemaining==='0'?'settled':'in_transit'},businessId,transferId);require(base.legs[0]!.kind==='dispatch'&&value.withdrawnOn<=base.legs[0]!.actualOn);
 const ids=new Set<string>(),operations=new Set(base.legs.map(l=>l.operationId)),events=new Set(base.legs.map(l=>l.eventId)),sequences=new Set(base.legs.map(l=>l.commitSequence)),rootSource=value.dispatchSourceSha256,rootResolution=value.dispatchResolutionId;let sequence=BigInt(base.legs[0]!.commitSequence),reversed=0n;
 const corrections=value.dispatchCorrections.map((row:unknown)=>{require(exact(row,['resolutionId','operationId','eventId','commitSequence','effectiveOn','cents','sourceSha256','originalSourceSha256','reason','evidence'])&&customerUuid(row.resolutionId)&&row.resolutionId!==rootResolution&&!ids.has(row.resolutionId)&&customerUuid(row.operationId)&&!operations.has(row.operationId)&&customerUuid(row.eventId)&&!events.has(row.eventId)&&customerVersion(row.commitSequence)&&BigInt(row.commitSequence)>sequence&&!sequences.has(row.commitSequence)&&customerDate(row.effectiveOn)&&row.effectiveOn>=base.legs[0]!.actualOn&&positive(row.cents)&&hash(row.sourceSha256)&&row.originalSourceSha256===rootSource);const evidence=document(row.evidence),reason=note(row.reason);ids.add(row.resolutionId);operations.add(row.operationId);events.add(row.eventId);sequences.add(row.commitSequence);sequence=BigInt(row.commitSequence);reversed+=BigInt(row.cents);require(reversed<=BigInt(base.grossCents));return Object.freeze({resolutionId:row.resolutionId,operationId:row.operationId,eventId:row.eventId,commitSequence:row.commitSequence,effectiveOn:row.effectiveOn,cents:row.cents,sourceSha256:row.sourceSha256,originalSourceSha256:row.originalSourceSha256,reason,evidence});});
 require(reversed.toString()===value.reversedDispatchCents&&value.state===(value.remainingTransitCents==='0'?'settled':'in_transit'));
 return Object.freeze({...base,schemaVersion:2 as const,remainingTransitCents:value.remainingTransitCents,state:value.state as 'settled'|'in_transit',originKind:'existing_withdrawal' as const,withdrawnOn:value.withdrawnOn,dispatchResolutionId:value.dispatchResolutionId,dispatchSourceSha256:value.dispatchSourceSha256,reversedDispatchCents:value.reversedDispatchCents,currentPrincipalCents:value.currentPrincipalCents,dispatchCorrections:Object.freeze(corrections)});
}
export const businessTransferInputRefusals=[
 'BUSINESS_TRANSFER_COMMAND_REVIEW_REQUIRED','BUSINESS_TRANSFER_WORKSPACE_REVIEW_REQUIRED','BUSINESS_TRANSFER_INPUT_REQUIRED','BUSINESS_TRANSFER_DATE_REQUIRED','BUSINESS_TRANSFER_LOT_REQUIRED','BUSINESS_TRANSFER_LOT_CONFLICT','BUSINESS_TRANSFER_CHANNEL_REVIEW_REQUIRED','BUSINESS_TRANSFER_MAPPING_REQUIRED','BUSINESS_TRANSFER_ALREADY_RECORDED','BUSINESS_TRANSFER_HISTORY_CAPACITY_REQUIRED','BUSINESS_TRANSFER_OPTIONS_CAPACITY_REQUIRED','BUSINESS_TRANSFER_DIRECTORY_CAPACITY_REQUIRED','BUSINESS_TRANSFER_ORIGINAL_REQUIRED','BUSINESS_TRANSFER_SCOPE_REQUIRED','BUSINESS_TRANSFER_DIRECTORY_REQUIRED','BUSINESS_TRANSFER_HISTORY_REQUIRED','ACCOUNTING_OPEN_PERIOD_REQUIRED',
] as const;
