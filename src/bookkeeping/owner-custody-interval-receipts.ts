import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseOwnerCustodyIntervalMatching} from './owner-custody-interval-matching.ts';
import type {parseOwnerCustodyIntervalRequest} from './owner-custody-interval-boundaries.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INTERVAL_RECEIPTS_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
// Validated descriptions, never additional cash capacity or posting authority.
export function parseOwnerCustodyIntervalReceipts(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,sourceWindow?:'initial_cutover_source'){
 const base=parseOwnerCustodyIntervalMatching(value,businessId,request,sourceWindow),input=value as Record<string,unknown>;
 require(Array.isArray(input.movements)&&Array.isArray(input.embeddedReceipts));const movementIds=new Set<string>();
 const movements=input.movements.map(row=>{
  require(exact(row,['id','eventId','channelVersionId','ownerId','accountId','effectiveOn','financeSequence','template','direction','cause','flow','cents','evidenceId','sourceSha256'])&&[row.id,row.eventId,row.channelVersionId].every(customerUuid)&&!movementIds.has(row.id as string)&&row.ownerId===base.ownerId&&row.accountId===base.accountId&&customerDate(row.effectiveOn)&&customerVersion(row.financeSequence)&&BigInt(row.financeSequence)<=BigInt(base.financeSequence)&&customerVersion(row.cents)&&hash(row.sourceSha256)&&(row.evidenceId===null||customerUuid(row.evidenceId))&&(row.direction==='increase'||row.direction==='decrease'));
  for(const field of ['template','cause','flow']as const)require(typeof row[field]==='string'&&/^[A-Za-z0-9_]{1,80}$/.test(row[field]));movementIds.add(row.id as string);
  return Object.freeze({id:row.id as string,eventId:row.eventId as string,effectiveOn:row.effectiveOn,cents:row.cents,direction:row.direction,template:row.template,flow:row.flow,cause:row.cause,sourceSha256:row.sourceSha256});
 });
 const payments=new Set<string>(),events=new Set<string>(),feeIds=new Set<string>();
 const receipts=input.embeddedReceipts.map(row=>{
  require(exact(row,['paymentId','eventId','effectiveOn','grossCents','feeCents','netCents','zeroNetEvidenceId','feeComponents'])&&customerUuid(row.paymentId)&&customerUuid(row.eventId)&&!payments.has(row.paymentId)&&!events.has(row.eventId)&&customerDate(row.effectiveOn)&&customerVersion(row.grossCents)&&customerVersion(row.feeCents)&&customerVersion(row.netCents,true)&&(row.zeroNetEvidenceId===null||customerUuid(row.zeroNetEvidenceId))&&Array.isArray(row.feeComponents)&&row.feeComponents.length<=1000);
  payments.add(row.paymentId);events.add(row.eventId);require(BigInt(row.grossCents)===BigInt(row.netCents)+BigInt(row.feeCents));
  const cash=movements.filter(movement=>movement.eventId===row.eventId);require(row.netCents==='0'?cash.length===0:cash.length===1&&cash[0]!.cents===row.netCents&&cash[0]!.direction==='increase'&&cash[0]!.cause==='receipt'&&cash[0]!.flow==='external'&&cash[0]!.template==='P03'&&cash[0]!.effectiveOn===row.effectiveOn);require(row.netCents==='0'||row.zeroNetEvidenceId===null);
  let attributed=0n;
  const fees=row.feeComponents.map(component=>{
   require(exact(component,['id','cents','expectedRemainingCents','sourceSha256'])&&customerUuid(component.id)&&!feeIds.has(component.id)&&customerVersion(component.cents)&&customerVersion(component.expectedRemainingCents)&&hash(component.sourceSha256));feeIds.add(component.id);
   const from=BigInt(row.feeCents as string)-BigInt(component.expectedRemainingCents),to=from+BigInt(component.cents);require(from>=0n&&to<=BigInt(row.feeCents as string));attributed+=BigInt(component.cents);
   return Object.freeze({id:component.id,cents:component.cents,originalFeeOffsetCents:from.toString(),sourceSha256:component.sourceSha256});
  }).sort((a,b)=>BigInt(a.originalFeeOffsetCents)<BigInt(b.originalFeeOffsetCents)?-1:BigInt(a.originalFeeOffsetCents)>BigInt(b.originalFeeOffsetCents)?1:0);
  let previous=0n;for(const fee of fees){require(BigInt(fee.originalFeeOffsetCents)>=previous);previous=BigInt(fee.originalFeeOffsetCents)+BigInt(fee.cents);}require(attributed<=BigInt(row.feeCents));
  const complete=attributed===BigInt(row.feeCents),netId=cash[0]?.id??null,related=base.matching.filter(envelope=>envelope.claims.some(claim=>claim.componentId===row.paymentId||fees.some(fee=>fee.id===claim.componentId)||netId!==null&&claim.componentId===netId));
  const netMatched=netId!==null&&related.some(envelope=>envelope.claims.some(claim=>claim.componentKind==='custody_movement'&&claim.componentId===netId)),grossMatched=related.some(envelope=>envelope.claims.some(claim=>claim.componentKind==='receipt_gross'&&claim.componentId===row.paymentId||claim.componentKind==='receipt_fee'&&fees.some(fee=>fee.id===claim.componentId)));require(!(netMatched&&grossMatched));
  const basis=netMatched?'net' as const:grossMatched?'gross_fee' as const:'unmatched' as const;
  const components:Readonly<{kind:'custody_movement'|'receipt_gross'|'receipt_fee';id:string;eventId:string;effectiveOn:string;signedCents:string}>[]=netMatched?[Object.freeze({kind:'custody_movement',id:netId!,eventId:row.eventId,effectiveOn:row.effectiveOn,signedCents:row.netCents})]:complete?[Object.freeze({kind:'receipt_gross',id:row.paymentId,eventId:row.eventId,effectiveOn:row.effectiveOn,signedCents:row.grossCents}),...fees.map(fee=>Object.freeze({kind:'receipt_fee' as const,id:fee.id,eventId:row.eventId as string,effectiveOn:row.effectiveOn as string,signedCents:(-BigInt(fee.cents)).toString()}))]:[];
  return Object.freeze({paymentId:row.paymentId,eventId:row.eventId,effectiveOn:row.effectiveOn,grossCents:row.grossCents,feeCents:row.feeCents,netCents:row.netCents,custodyMovementId:netId,fees:Object.freeze(fees),unattributedFeeCents:(BigInt(row.feeCents)-attributed).toString(),attributionComplete:complete,zeroNetEvidenceMissing:row.netCents==='0'&&row.zeroNetEvidenceId===null,matchingBasis:basis,components:Object.freeze(components),relatedEnvelopeIds:Object.freeze(related.map(envelope=>envelope.envelopeId))});
 });
 return Object.freeze({...base,receipts:Object.freeze(receipts),receiptAttributionReviewCount:receipts.filter(row=>!row.attributionComplete||row.zeroNetEvidenceMissing).length,suppliedReceiptComponentsVerified:true as const,postingAuthorized:false as const,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}
