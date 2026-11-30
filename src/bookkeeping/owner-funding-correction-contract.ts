import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseOwnerContributionSlices} from './owner-capital-return-contract.ts';

function document(value:unknown){check(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&typeof value.sha256==='string'&&/^[0-9a-f]{64}$/.test(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
export function parseOwnerFundingCorrectionReference(value:unknown){
 check(exact(value,['operationId','recoveryEpoch','correctionId','obligationId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.correctionId)&&customerUuid(value.obligationId));
 return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,correctionId:value.correctionId,obligationId:value.obligationId});
}
export function parseOwnerFundingCorrectionInput(value:unknown){
 check(exact(value,['reference','actualOn','payableMappingId','selectedSlices','evidence','reason','confirmed'])&&customerDate(value.actualOn)&&customerUuid(value.payableMappingId)&&financeAccountReviewReason(value.reason)&&value.confirmed===true);
 const selectedSlices=parseOwnerContributionSlices(value.selectedSlices),amount=selectedSlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n);check(isFinanceCents(amount.toString())&&amount>0n);
 return Object.freeze({reference:parseOwnerFundingCorrectionReference(value.reference),actualOn:value.actualOn,payableMappingId:value.payableMappingId,selectedSlices,evidence:document(value.evidence),reason:value.reason,confirmed:true as const});
}
export function parseOwnerFundingCorrectionResult(value:unknown,businessId:string,reference:ReturnType<typeof parseOwnerFundingCorrectionReference>){
 check(customerUuid(businessId));
 if(exact(value,['state'])&&value.state==='absent')return Object.freeze({state:'absent' as const});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state','receipt'])&&value.state==='retired'){
  const r=value.receipt;
  check(exact(r,['schemaVersion','kind','businessId','operationId','correctionId','obligationId','originalEpoch','reviewEpoch','reason'])&&r.schemaVersion===1&&r.kind==='contribution_to_obligation'
   &&r.businessId===businessId&&r.operationId===reference.operationId&&r.correctionId===reference.correctionId&&r.obligationId===reference.obligationId&&r.originalEpoch===reference.recoveryEpoch&&customerUuid(r.reviewEpoch)&&financeAccountReviewReason(r.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,kind:'contribution_to_obligation' as const,businessId,operationId:reference.operationId,correctionId:reference.correctionId,obligationId:reference.obligationId,originalEpoch:reference.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason})});
 }
 check(exact(value,['state','receipt'])&&value.state==='committed');const r=value.receipt;
 check(exact(r,['schemaVersion','kind','businessId','operationId','correctionId','ownerId','eventId','actualOn','cents','contributionAccountId','payableMappingId','payableAccountId','obligationId','selectedSlices','evidence','reason','confirmed'])&&r.schemaVersion===1&&r.kind==='contribution_to_obligation'
  &&r.businessId===businessId&&r.operationId===reference.operationId&&r.correctionId===reference.correctionId&&r.obligationId===reference.obligationId&&customerUuid(r.ownerId)&&customerUuid(r.eventId)&&customerDate(r.actualOn)&&isFinanceCents(r.cents)&&r.cents!=='0'
  &&customerUuid(r.contributionAccountId)&&customerUuid(r.payableAccountId)&&r.contributionAccountId!==r.payableAccountId&&customerUuid(r.payableMappingId)&&financeAccountReviewReason(r.reason)&&r.confirmed===true);
 const selectedSlices=parseOwnerContributionSlices(r.selectedSlices);check(selectedSlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n)===BigInt(r.cents));
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,kind:'contribution_to_obligation' as const,businessId,operationId:reference.operationId,correctionId:reference.correctionId,ownerId:r.ownerId,eventId:r.eventId,actualOn:r.actualOn,cents:r.cents,contributionAccountId:r.contributionAccountId,payableMappingId:r.payableMappingId,payableAccountId:r.payableAccountId,obligationId:reference.obligationId,selectedSlices,evidence:document(r.evidence),reason:r.reason,confirmed:true as const})});
}
