import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseOwnerReturnReversalSlices} from './owner-capital-return-reversal-contract.ts';
import type {parseOwnerReturnReview} from './owner-return-review-contract.ts';

function require(value:unknown):asserts value{if(!value)throw Error('OWNER_ACTUAL_RETURN_REVIEW_REQUIRED');}
function evidence(value:unknown){require(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&typeof value.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
export function parseOwnerActualReturnReference(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','receiptId','contributionLotId','custodyLotId'])&&Object.values(value).every(customerUuid)&&new Set(Object.values(value)).size===5);
 return Object.freeze({operationId:value.operationId as string,recoveryEpoch:value.recoveryEpoch as string,receiptId:value.receiptId as string,contributionLotId:value.contributionLotId as string,custodyLotId:value.custodyLotId as string});
}
// The database command must independently recheck original ranges, fresh source
// sequence, actual external evidence and the explicitly confirmed owner election.
export function parseOwnerActualReturnInput(value:unknown){
 require(exact(value,['reference','originalSettlementId','actualOn','expectedFinanceSequence','channelId','channelVersion','custodySlices','contributionSlices','fundingElection','externalIdentity','receivedCents','evidence','reason','confirmedReceived','confirmedContribution'])&&customerUuid(value.originalSettlementId)&&customerDate(value.actualOn)&&customerVersion(value.expectedFinanceSequence)&&customerUuid(value.channelId)&&customerVersion(value.channelVersion)&&value.fundingElection==='contribution'&&value.confirmedReceived===true&&value.confirmedContribution===true&&isFinanceCents(value.receivedCents)&&value.receivedCents!=='0'&&financeAccountReviewReason(value.reason));
 const reference=parseOwnerActualReturnReference(value.reference);require(!Object.values(reference).includes(value.originalSettlementId));
 const custodySlices=parseOwnerReturnReversalSlices(value.custodySlices),contributionSlices=parseOwnerReturnReversalSlices(value.contributionSlices),received=BigInt(value.receivedCents);
 require(custodySlices.reduce((sum,row)=>sum+BigInt(row.cents),0n)===received&&contributionSlices.reduce((sum,row)=>sum+BigInt(row.cents),0n)===received);
 const external=value.externalIdentity;require(exact(external,['namespace','id','rawReference'])&&typeof external.namespace==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(external.namespace)&&financeAccountReviewReason(external.id)&&[...external.id].length<=200&&financeAccountReviewReason(external.rawReference)&&[...external.rawReference].length<=1000);
 return Object.freeze({reference,originalSettlementId:value.originalSettlementId,actualOn:value.actualOn,expectedFinanceSequence:value.expectedFinanceSequence,channelId:value.channelId,channelVersion:value.channelVersion,custodySlices,contributionSlices,fundingElection:'contribution' as const,externalIdentity:Object.freeze({namespace:external.namespace,id:external.id,rawReference:external.rawReference}),receivedCents:value.receivedCents,evidence:evidence(value.evidence),reason:value.reason,confirmedReceived:true as const,confirmedContribution:true as const});
}
type Review=ReturnType<typeof parseOwnerReturnReview>;
export function prepareOwnerActualReturn(review:Review,input:{reference:unknown;channelId:string;channelVersion:string;receivedCents:string;fundingElection:'contribution';externalIdentity:unknown;evidence:unknown;reason:string;confirmedReceived:true;confirmedContribution:true}){
 require(review.flow==='external'&&review.originalOn<=review.actualOn&&review.actualOn<=review.businessOn&&isFinanceCents(input.receivedCents)&&input.receivedCents!=='0'&&BigInt(input.receivedCents)<=BigInt(review.availableCents));
 function take(rows:Review['custodySlices']){let remaining=BigInt(input.receivedCents);const selected=[];for(const row of rows){if(!remaining)break;const cents=BigInt(row.cents)<remaining?BigInt(row.cents):remaining;selected.push({originalMovementId:row.originalMovementId,offsetCents:row.offsetCents,cents:cents.toString()});remaining-=cents;}require(remaining===0n);return selected;}
 return parseOwnerActualReturnInput({...input,originalSettlementId:review.settlementId,actualOn:review.actualOn,expectedFinanceSequence:review.financeSequence,custodySlices:take(review.custodySlices),contributionSlices:take(review.contributionSlices)});
}

export function parseOwnerActualReturnResult(value:unknown,businessId:string,reference:ReturnType<typeof parseOwnerActualReturnReference>){
 require(customerUuid(businessId));const ref=parseOwnerActualReturnReference(reference);
 if(exact(value,['state'])&&value.state==='absent')return Object.freeze({state:'absent' as const});
 if(exact(value,['state'])&&value.state==='review_required')return Object.freeze({state:'review_required' as const});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 require(exact(value,['state','receipt']));const r=value.receipt;
 if(value.state==='retired'){
  require(exact(r,['schemaVersion','businessId','operationId','receiptId','originalEpoch','reviewEpoch','reason','auditEventId'])&&r.schemaVersion===1&&r.businessId===businessId&&r.operationId===ref.operationId&&r.receiptId===ref.receiptId&&r.originalEpoch===ref.recoveryEpoch&&customerUuid(r.reviewEpoch)&&customerUuid(r.auditEventId)&&financeAccountReviewReason(r.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,operationId:ref.operationId,receiptId:ref.receiptId,originalEpoch:ref.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason,auditEventId:r.auditEventId})});
 }
 require(value.state==='committed'&&exact(r,['schemaVersion','businessId','operationId','receiptId','originalSettlementId','eventId','actualOn','cents','fundingElection','channelVersionId','contributionLotId','custodyLotId','externalEvidenceId','custodySlices','contributionSlices','expectedFinanceSequence','evidence','reason','confirmedReceived','confirmedContribution'])&&r.schemaVersion===1&&r.businessId===businessId&&r.operationId===ref.operationId&&r.receiptId===ref.receiptId&&r.contributionLotId===ref.contributionLotId&&r.custodyLotId===ref.custodyLotId&&customerUuid(r.originalSettlementId)&&!Object.values(ref).includes(r.originalSettlementId)&&customerUuid(r.eventId)&&customerUuid(r.channelVersionId)&&customerUuid(r.externalEvidenceId)&&customerDate(r.actualOn)&&isFinanceCents(r.cents)&&r.cents!=='0'&&customerVersion(r.expectedFinanceSequence)&&r.fundingElection==='contribution'&&r.confirmedReceived===true&&r.confirmedContribution===true&&financeAccountReviewReason(r.reason));
 const custodySlices=parseOwnerReturnReversalSlices(r.custodySlices),contributionSlices=parseOwnerReturnReversalSlices(r.contributionSlices);
 require(custodySlices.reduce((sum,row)=>sum+BigInt(row.cents),0n)===BigInt(r.cents)&&contributionSlices.reduce((sum,row)=>sum+BigInt(row.cents),0n)===BigInt(r.cents));
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,operationId:ref.operationId,receiptId:ref.receiptId,originalSettlementId:r.originalSettlementId,eventId:r.eventId,actualOn:r.actualOn,cents:r.cents,fundingElection:'contribution' as const,channelVersionId:r.channelVersionId,contributionLotId:ref.contributionLotId,custodyLotId:ref.custodyLotId,externalEvidenceId:r.externalEvidenceId,custodySlices,contributionSlices,expectedFinanceSequence:r.expectedFinanceSequence,evidence:evidence(r.evidence),reason:r.reason,confirmedReceived:true as const,confirmedContribution:true as const})});
}
