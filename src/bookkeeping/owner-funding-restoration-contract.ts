import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseOwnerObligationSlices} from './owner-repayment-contract.ts';
const maximum=9223372036854775807n;
function document(value:unknown){check(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&typeof value.sha256==='string'&&/^[0-9a-f]{64}$/.test(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
export function parseOwnerFundingRestorationReference(value:unknown){
 check(exact(value,['operationId','recoveryEpoch','correctionId','contributionId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.correctionId)&&(value.contributionId===null||customerUuid(value.contributionId)));
 return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,correctionId:value.correctionId,contributionId:value.contributionId});
}
export function parseOwnerFundingRestorationInput(value:unknown){
 check(exact(value,['reference','actualOn','contributionMappingId','selectedSlices','evidence','reason','confirmed'])&&customerDate(value.actualOn)&&(value.contributionMappingId===null||customerUuid(value.contributionMappingId))&&financeAccountReviewReason(value.reason)&&value.confirmed===true);
 const reference=parseOwnerFundingRestorationReference(value.reference),selectedSlices=parseOwnerObligationSlices(value.selectedSlices),amount=selectedSlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n);
 check((reference.contributionId===null)===(value.contributionMappingId===null)&&amount>0n&&isFinanceCents(amount.toString()));
 return Object.freeze({reference,actualOn:value.actualOn,contributionMappingId:value.contributionMappingId,selectedSlices,evidence:document(value.evidence),reason:value.reason,confirmed:true as const});
}
export function parseOwnerFundingRestorationResult(value:unknown,businessId:string,reference:ReturnType<typeof parseOwnerFundingRestorationReference>){
 check(customerUuid(businessId));
 if(exact(value,['state'])&&value.state==='absent')return Object.freeze({state:'absent' as const});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state','receipt'])&&value.state==='retired'){
  const r=value.receipt;
  check(exact(r,['schemaVersion','kind','businessId','operationId','correctionId','contributionId','originalEpoch','reviewEpoch','reason'])&&r.schemaVersion===1&&r.kind==='obligation_to_contribution'
   &&r.businessId===businessId&&r.operationId===reference.operationId&&r.correctionId===reference.correctionId&&r.contributionId===reference.contributionId&&r.originalEpoch===reference.recoveryEpoch&&customerUuid(r.reviewEpoch)&&financeAccountReviewReason(r.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,kind:'obligation_to_contribution' as const,businessId,operationId:reference.operationId,correctionId:reference.correctionId,contributionId:reference.contributionId,originalEpoch:reference.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason})});
 }
 check(exact(value,['state','receipt'])&&value.state==='committed'&&new TextEncoder().encode(JSON.stringify(value.receipt)).length<=65536);const r=value.receipt;
 check(exact(r,['schemaVersion','kind','businessId','operationId','correctionId','ownerId','eventId','actualOn','cents','contributionAccountId','payableAccountId','contributionId','contributionMappingId','newContributionCents','selectedSlices','evidence','reason','confirmed','restoredSlices'])
  &&r.schemaVersion===2&&r.kind==='obligation_to_contribution'&&r.businessId===businessId&&r.operationId===reference.operationId&&r.correctionId===reference.correctionId&&r.contributionId===reference.contributionId
  &&customerUuid(r.ownerId)&&customerUuid(r.eventId)&&customerDate(r.actualOn)&&isFinanceCents(r.cents)&&r.cents!=='0'&&customerUuid(r.contributionAccountId)&&customerUuid(r.payableAccountId)&&r.contributionAccountId!==r.payableAccountId
  &&isFinanceCents(r.newContributionCents)&&BigInt(r.newContributionCents)<=BigInt(r.cents)&&financeAccountReviewReason(r.reason)&&r.confirmed===true);
 check(r.newContributionCents==='0'?r.contributionId===null&&r.contributionMappingId===null:customerUuid(r.contributionId)&&customerUuid(r.contributionMappingId));
 const selectedSlices=parseOwnerObligationSlices(r.selectedSlices);check(selectedSlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n)===BigInt(r.cents));
 check(Array.isArray(r.restoredSlices)&&r.restoredSlices.length<=256);const ids=new Set<string>();
 const restoredSlices=r.restoredSlices.map(item=>{
  check(exact(item,['movementId','originalMovementId','contributionLotId','offsetCents','cents','obligationId','obligationOffsetCents'])&&customerUuid(item.movementId)&&!ids.has(item.movementId)&&customerUuid(item.originalMovementId)&&customerUuid(item.contributionLotId)&&customerUuid(item.obligationId)
   &&isFinanceCents(item.offsetCents)&&isFinanceCents(item.obligationOffsetCents)&&isFinanceCents(item.cents)&&item.cents!=='0'&&BigInt(item.offsetCents)+BigInt(item.cents)<=maximum&&BigInt(item.obligationOffsetCents)+BigInt(item.cents)<=maximum);
  const obligationId=item.obligationId,obligationOffset=item.obligationOffsetCents,amount=item.cents;
  check(selectedSlices.some(slice=>slice.obligationId===obligationId&&BigInt(slice.offsetCents)<=BigInt(obligationOffset)&&BigInt(slice.offsetCents)+BigInt(slice.cents)>=BigInt(obligationOffset)+BigInt(amount)));ids.add(item.movementId);
  return Object.freeze({movementId:item.movementId,originalMovementId:item.originalMovementId,contributionLotId:item.contributionLotId,offsetCents:item.offsetCents,cents:item.cents,obligationId:item.obligationId,obligationOffsetCents:item.obligationOffsetCents});
 });
 for(let i=0;i<restoredSlices.length;i++)for(let j=0;j<i;j++){const a=restoredSlices[i]!,b=restoredSlices[j]!;
  check(a.contributionLotId!==b.contributionLotId||BigInt(a.offsetCents)>=BigInt(b.offsetCents)+BigInt(b.cents)||BigInt(b.offsetCents)>=BigInt(a.offsetCents)+BigInt(a.cents));
  check(a.obligationId!==b.obligationId||BigInt(a.obligationOffsetCents)>=BigInt(b.obligationOffsetCents)+BigInt(b.cents)||BigInt(b.obligationOffsetCents)>=BigInt(a.obligationOffsetCents)+BigInt(a.cents));
 }
 check(restoredSlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n)+BigInt(r.newContributionCents)===BigInt(r.cents));
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:2 as const,kind:'obligation_to_contribution' as const,businessId,operationId:reference.operationId,correctionId:reference.correctionId,ownerId:r.ownerId,eventId:r.eventId,actualOn:r.actualOn,cents:r.cents,contributionAccountId:r.contributionAccountId,payableAccountId:r.payableAccountId,contributionId:r.contributionId,contributionMappingId:r.contributionMappingId,newContributionCents:r.newContributionCents,selectedSlices,evidence:document(r.evidence),reason:r.reason,confirmed:true as const,restoredSlices:Object.freeze(restoredSlices)})});
}
