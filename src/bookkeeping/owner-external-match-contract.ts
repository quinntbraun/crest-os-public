import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {moneyChannelCents} from './finance-money-channel-contract.ts';
import {parseOwnerExternalEvidenceSnapshot} from './owner-external-evidence-workspace-contract.ts';

const maximum=9223372036854775807n;
export const ownerExternalMatchComponentKinds=['custody_movement','personal_funding','receipt_gross','receipt_fee'] as const;
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_MATCH_REVIEW_REQUIRED');}
function units(value:unknown,positive=false):value is string{return typeof value==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(value)&&BigInt(value)<=maximum&&(!positive||BigInt(value)>0n);}
function range(value:unknown){require(exact(value,['offsetCents','cents'])&&units(value.offsetCents)&&units(value.cents,true)&&BigInt(value.offsetCents)+BigInt(value.cents)<=maximum+1n);return Object.freeze({offsetCents:value.offsetCents,cents:value.cents});}
type Range=ReturnType<typeof range>;
function noOverlap(ranges:readonly Range[]){let previous=0n;for(const row of [...ranges].sort((a,b)=>BigInt(a.offsetCents)<BigInt(b.offsetCents)?-1:1)){const start=BigInt(row.offsetCents);require(start>=previous);previous=start+BigInt(row.cents);}}
function magnitude(value:string){const cents=BigInt(value);return cents<0n?-cents:cents;}

// This shared contract describes a review, never a trusted source or a reservation.
// Database-side source reconstruction and serialized range claims remain required.
export function parseOwnerExternalMatchInventory(value:unknown,businessId:string){
 require(customerUuid(businessId)&&exact(value,['schemaVersion','businessId','envelopeId','revisionId','channelId','ownerId','accountId','financeSequence','components'])&&value.schemaVersion===1&&value.businessId===businessId&&[value.envelopeId,value.revisionId,value.channelId,value.ownerId,value.accountId].every(customerUuid)&&customerVersion(value.financeSequence,true)&&Array.isArray(value.components)&&value.components.length<=1000);
 const seen=new Set<string>();let ranges=0;
 const components=value.components.map(component=>{
  require(exact(component,['kind','id','eventId','channelId','ownerId','accountId','effectiveOn','signedCents','flow','fundingElection','available'])&&ownerExternalMatchComponentKinds.some(kind=>kind===component.kind)&&customerUuid(component.id)&&customerUuid(component.eventId)&&component.channelId===value.channelId&&component.ownerId===value.ownerId&&component.accountId===value.accountId&&customerDate(component.effectiveOn)&&moneyChannelCents(component.signedCents)&&component.signedCents!=='0'&&component.flow==='external'&&Array.isArray(component.available)&&component.available.length<=1000);
  const kind=component.kind as typeof ownerExternalMatchComponentKinds[number],key=kind+':'+component.id;require(!seen.has(key));seen.add(key);
  require(kind==='personal_funding'?BigInt(component.signedCents)<0n&&(component.fundingElection==='contribution'||component.fundingElection==='reimbursement_due'):component.fundingElection===null);
  require(kind!=='receipt_gross'||BigInt(component.signedCents)>0n);require(kind!=='receipt_fee'||BigInt(component.signedCents)<0n);
  ranges+=component.available.length;require(ranges<=10000);const available=component.available.map(range);noOverlap(available);for(const item of available)require(BigInt(item.offsetCents)+BigInt(item.cents)<=magnitude(component.signedCents));
  return Object.freeze({kind,id:component.id,eventId:component.eventId,channelId:value.channelId as string,ownerId:value.ownerId as string,accountId:value.accountId as string,effectiveOn:component.effectiveOn,signedCents:component.signedCents,flow:'external' as const,fundingElection:component.fundingElection as null|'contribution'|'reimbursement_due',available:Object.freeze(available)});
 });
 for(const component of components){if(component.kind!=='receipt_gross'&&component.kind!=='receipt_fee')continue;
  const gross=components.filter(row=>row.kind==='receipt_gross'&&row.eventId===component.eventId),fees=components.filter(row=>row.kind==='receipt_fee'&&row.eventId===component.eventId);
  require(gross.length===1&&fees.length>0&&fees.every(fee=>fee.effectiveOn===gross[0]!.effectiveOn)&&BigInt(gross[0]!.signedCents)+fees.reduce((sum,fee)=>sum+BigInt(fee.signedCents),0n)>=0n);
 }
 return Object.freeze({schemaVersion:1 as const,businessId,envelopeId:value.envelopeId as string,revisionId:value.revisionId as string,channelId:value.channelId as string,ownerId:value.ownerId as string,accountId:value.accountId as string,financeSequence:value.financeSequence,components:Object.freeze(components)});
}

export function parseOwnerExternalMatchAliasReview(value:unknown){
 require(exact(value,['sequence','linkIds'])&&customerVersion(value.sequence)&&value.sequence!=='0'&&Array.isArray(value.linkIds)&&value.linkIds.length>0&&value.linkIds.length<=1000&&value.linkIds.every(customerUuid)&&new Set(value.linkIds).size===value.linkIds.length);
 return Object.freeze({sequence:value.sequence,linkIds:Object.freeze([...(value.linkIds as string[])].sort())});
}
export function parseOwnerExternalMatchSave(value:unknown){
 const aliasAware=value!==null&&typeof value==='object'&&'aliasReview' in value;
 require(exact(value,['reference','envelopeId','revisionId','expectedFinanceSequence','slices','reason',...(aliasAware?['aliasReview']:[])])&&exact(value.reference,['operationId','recoveryEpoch','matchId'])&&Object.values(value.reference).every(customerUuid)&&new Set(Object.values(value.reference)).size===3&&customerUuid(value.envelopeId)&&customerUuid(value.revisionId)&&customerVersion(value.expectedFinanceSequence,true)&&Array.isArray(value.slices)&&value.slices.length<=1000&&financeAccountReviewReason(value.reason));
 let aliasReview:Readonly<{sequence:string;linkIds:readonly string[]}>|undefined;
 if(aliasAware){require(value.slices.length>0);aliasReview=parseOwnerExternalMatchAliasReview(value.aliasReview);}
 const slices=value.slices.map(slice=>{
  require(exact(slice,['allocationId','allocationOffsetCents','componentKind','componentId','componentOffsetCents','cents'])&&customerUuid(slice.allocationId)&&ownerExternalMatchComponentKinds.some(kind=>kind===slice.componentKind)&&customerUuid(slice.componentId)&&units(slice.allocationOffsetCents)&&units(slice.componentOffsetCents)&&units(slice.cents,true));
  const allocation=range({offsetCents:slice.allocationOffsetCents,cents:slice.cents}),component=range({offsetCents:slice.componentOffsetCents,cents:slice.cents});
  return Object.freeze({allocationId:slice.allocationId,allocationOffsetCents:allocation.offsetCents,componentKind:slice.componentKind as typeof ownerExternalMatchComponentKinds[number],componentId:slice.componentId,componentOffsetCents:component.offsetCents,cents:allocation.cents});
 }).sort((a,b)=>a.allocationId.localeCompare(b.allocationId)|| (BigInt(a.allocationOffsetCents)<BigInt(b.allocationOffsetCents)?-1:BigInt(a.allocationOffsetCents)>BigInt(b.allocationOffsetCents)?1:0)||a.componentKind.localeCompare(b.componentKind)||a.componentId.localeCompare(b.componentId));
 return Object.freeze({reference:Object.freeze({operationId:value.reference.operationId as string,recoveryEpoch:value.reference.recoveryEpoch as string,matchId:value.reference.matchId as string}),envelopeId:value.envelopeId,revisionId:value.revisionId,expectedFinanceSequence:value.expectedFinanceSequence,slices:Object.freeze(slices),reason:value.reason,...(aliasReview?{aliasReview}:{})});
}

export function parseOwnerExternalMatchRelease(value:unknown){
 require(exact(value,['reference','matchId','reason'])&&exact(value.reference,['operationId','recoveryEpoch','releaseId'])&&Object.values(value.reference).every(customerUuid)&&new Set(Object.values(value.reference)).size===3&&customerUuid(value.matchId)&&value.matchId!==value.reference.releaseId&&financeAccountReviewReason(value.reason));
 return Object.freeze({reference:Object.freeze({operationId:value.reference.operationId as string,recoveryEpoch:value.reference.recoveryEpoch as string,releaseId:value.reference.releaseId as string}),matchId:value.matchId,reason:value.reason});
}

export function parseOwnerExternalMatchReference(value:unknown){
 require(exact(value,['kind','operationId','recoveryEpoch','actionId'])&&(value.kind==='match'||value.kind==='release')&&[value.operationId,value.recoveryEpoch,value.actionId].every(customerUuid)&&new Set([value.operationId,value.recoveryEpoch,value.actionId]).size===3);
 return Object.freeze({kind:value.kind,operationId:value.operationId as string,recoveryEpoch:value.recoveryEpoch as string,actionId:value.actionId as string});
}

export function parseOwnerExternalMatchResult(value:unknown,businessId:string,reference:ReturnType<typeof parseOwnerExternalMatchReference>){
 require(customerUuid(businessId));const ref=parseOwnerExternalMatchReference(reference);
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required'))return Object.freeze({state:value.state});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 require(exact(value,['state','receipt']));const r=value.receipt;
 if(value.state==='retired'){
  require(exact(r,['schemaVersion','businessId','operationId','actionId','originalKind','originalEpoch','reviewEpoch','reason','auditEventId'])&&r.schemaVersion===1&&r.businessId===businessId&&r.operationId===ref.operationId&&r.actionId===ref.actionId&&r.originalKind===ref.kind&&r.originalEpoch===ref.recoveryEpoch&&customerUuid(r.reviewEpoch)&&customerUuid(r.auditEventId)&&financeAccountReviewReason(r.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,operationId:ref.operationId,actionId:ref.actionId,originalKind:ref.kind,originalEpoch:ref.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason,auditEventId:r.auditEventId})});
 }
 require(value.state==='committed'&&exact(r,['schemaVersion','businessId','actionId','actionKind','sequence','operationId','recoveryEpoch','envelopeId','revisionId','targetMatchId','body','totals'])&&r.schemaVersion===1&&r.businessId===businessId&&r.actionId===ref.actionId&&r.actionKind===ref.kind&&r.operationId===ref.operationId&&r.recoveryEpoch===ref.recoveryEpoch&&customerVersion(r.sequence)&&r.sequence!=='0'&&customerUuid(r.envelopeId)&&customerUuid(r.revisionId));
 const base={schemaVersion:1 as const,businessId,actionId:ref.actionId,sequence:r.sequence,operationId:ref.operationId,recoveryEpoch:ref.recoveryEpoch,envelopeId:r.envelopeId,revisionId:r.revisionId};
 if(ref.kind==='match'){
  const body=parseOwnerExternalMatchSave(r.body),totals=r.totals;
  require(r.targetMatchId===null&&body.reference.operationId===ref.operationId&&body.reference.recoveryEpoch===ref.recoveryEpoch&&body.reference.matchId===ref.actionId&&body.envelopeId===r.envelopeId&&body.revisionId===r.revisionId&&exact(totals,['businessCents','custodyExternalCents','personalFundingExternalCents','excludedPersonalCents'])&&Object.values(totals).every(item=>typeof item==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(item)));
  const business=totals.businessCents as string,custody=totals.custodyExternalCents as string,personal=totals.personalFundingExternalCents as string,excluded=totals.excludedPersonalCents as string;
  require(BigInt(custody)+BigInt(personal)===BigInt(business)&&BigInt(personal)<=0n);
  return Object.freeze({state:'committed' as const,receipt:Object.freeze({...base,actionKind:'match' as const,targetMatchId:null,body,totals:Object.freeze({businessCents:business,custodyExternalCents:custody,personalFundingExternalCents:personal,excludedPersonalCents:excluded})})});
 }
 const body=parseOwnerExternalMatchRelease(r.body);require(customerUuid(r.targetMatchId)&&body.matchId===r.targetMatchId&&body.reference.operationId===ref.operationId&&body.reference.recoveryEpoch===ref.recoveryEpoch&&body.reference.releaseId===ref.actionId&&exact(r.totals,[]));
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({...base,actionKind:'release' as const,targetMatchId:r.targetMatchId,body,totals:Object.freeze({})})});
}

export function reviewOwnerExternalMatchPlan(snapshotValue:unknown,inventoryValue:unknown,saveValue:unknown,businessId:string){
 const snapshot=parseOwnerExternalEvidenceSnapshot(snapshotValue,businessId),inventory=parseOwnerExternalMatchInventory(inventoryValue,businessId),save=parseOwnerExternalMatchSave(saveValue),receipt=snapshot.receipt;
 require(receipt.envelopeId===inventory.envelopeId&&receipt.revisionId===inventory.revisionId&&receipt.channelId===inventory.channelId&&save.envelopeId===receipt.envelopeId&&save.revisionId===receipt.revisionId&&save.expectedFinanceSequence===inventory.financeSequence);
 require(receipt.content.providerStatus==='confirmed'&&receipt.content.allocations.every(row=>row.scope!=='unknown'));
 const allocations=new Map(receipt.content.allocations.map(row=>[row.id,row])),components=new Map(inventory.components.map(row=>[row.kind+':'+row.id,row])),allocationRanges=new Map<string,Range[]>(),componentRanges=new Map<string,Range[]>();
 let custody=0n,personalFunding=0n;const receiptEvents=new Set<string>();
 for(const slice of save.slices){
  const allocation=allocations.get(slice.allocationId),key=slice.componentKind+':'+slice.componentId,component=components.get(key);require(allocation?.scope==='business'&&component&&(BigInt(allocation.signedCents)>0n)===(BigInt(component.signedCents)>0n));
  const a=range({offsetCents:slice.allocationOffsetCents,cents:slice.cents}),c=range({offsetCents:slice.componentOffsetCents,cents:slice.cents});require(BigInt(a.offsetCents)+BigInt(a.cents)<=magnitude(allocation.signedCents));
  require(component.available.some(available=>BigInt(c.offsetCents)>=BigInt(available.offsetCents)&&BigInt(c.offsetCents)+BigInt(c.cents)<=BigInt(available.offsetCents)+BigInt(available.cents)));
  allocationRanges.set(allocation.id,[...(allocationRanges.get(allocation.id)??[]),a]);componentRanges.set(key,[...(componentRanges.get(key)??[]),c]);
  const signed=(BigInt(allocation.signedCents)>0n?1n:-1n)*BigInt(slice.cents);if(component.kind==='personal_funding')personalFunding+=signed;else custody+=signed;
  if(component.kind==='receipt_gross'||component.kind==='receipt_fee')receiptEvents.add(component.eventId);
 }
 for(const allocation of receipt.content.allocations){if(allocation.scope!=='business')continue;const selected=allocationRanges.get(allocation.id)??[];noOverlap(selected);require(selected.reduce((sum,row)=>sum+BigInt(row.cents),0n)===magnitude(allocation.signedCents));}
 for(const selected of componentRanges.values())noOverlap(selected);
 for(const key of componentRanges.keys()){const component=components.get(key)!;
  if(component.kind==='custody_movement')require(!receiptEvents.has(component.eventId));
 }
 const business=receipt.content.allocations.filter(row=>row.scope==='business').reduce((sum,row)=>sum+BigInt(row.signedCents),0n),excluded=receipt.content.allocations.filter(row=>row.scope==='personal').reduce((sum,row)=>sum+BigInt(row.signedCents),0n);require(custody+personalFunding===business&&business+excluded===BigInt(receipt.content.signedCents));
 return Object.freeze({businessId,save,businessCents:business.toString(),custodyExternalCents:custody.toString(),personalFundingExternalCents:personalFunding.toString(),excludedPersonalCents:excluded.toString(),reservationPerformed:false as const,postingAuthorized:false as const,custodyReconciled:false as const,closeAuthorized:false as const});
}
