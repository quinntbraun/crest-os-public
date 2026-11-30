import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';

function document(value:unknown){check(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&typeof value.sha256==='string'&&/^[0-9a-f]{64}$/.test(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
export function parseOwnerReturnReversalSlices(value:unknown){
 check(Array.isArray(value)&&value.length>0&&value.length<=256);
 const slices=value.map(item=>{check(exact(item,['originalMovementId','offsetCents','cents'])&&customerUuid(item.originalMovementId)&&isFinanceCents(item.offsetCents)&&isFinanceCents(item.cents)&&item.cents!=='0'&&BigInt(item.offsetCents)+BigInt(item.cents)<=9223372036854775807n);return Object.freeze({originalMovementId:item.originalMovementId,offsetCents:item.offsetCents,cents:item.cents});});
 check(slices.reduce((sum,item)=>sum+BigInt(item.cents),0n)<=9223372036854775807n);
 for(let i=0;i<slices.length;i++)for(let j=0;j<i;j++){const a=slices[i]!,b=slices[j]!;check(a.originalMovementId!==b.originalMovementId||BigInt(a.offsetCents)>=BigInt(b.offsetCents)+BigInt(b.cents)||BigInt(b.offsetCents)>=BigInt(a.offsetCents)+BigInt(a.cents));}
 return Object.freeze(slices);
}
export function parseOwnerCapitalReturnReversalReference(value:unknown){check(exact(value,['operationId','recoveryEpoch','reversalId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.reversalId));return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,reversalId:value.reversalId});}
export function parseOwnerCapitalReturnReversalInput(value:unknown){
 check(exact(value,['reference','originalSettlementId','actualOn','kind','custodySlices','contributionSlices','evidence','reason','confirmed'])&&customerUuid(value.originalSettlementId)&&customerDate(value.actualOn)&&value.kind==='erroneous_no_movement'&&value.confirmed===true&&financeAccountReviewReason(value.reason));
 const custodySlices=parseOwnerReturnReversalSlices(value.custodySlices),contributionSlices=parseOwnerReturnReversalSlices(value.contributionSlices);
 check(custodySlices.reduce((sum,item)=>sum+BigInt(item.cents),0n)===contributionSlices.reduce((sum,item)=>sum+BigInt(item.cents),0n));
 return Object.freeze({reference:parseOwnerCapitalReturnReversalReference(value.reference),originalSettlementId:value.originalSettlementId,actualOn:value.actualOn,kind:'erroneous_no_movement' as const,custodySlices,contributionSlices,evidence:document(value.evidence),reason:value.reason,confirmed:true as const});
}
export function parseOwnerCapitalReturnReversalResult(value:unknown,businessId:string,reference:ReturnType<typeof parseOwnerCapitalReturnReversalReference>){
 check(customerUuid(businessId));
 if(exact(value,['state'])&&value.state==='absent')return Object.freeze({state:'absent' as const});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 check(exact(value,['state','receipt']));const r=value.receipt;
 if(value.state==='retired'){
  check(exact(r,['schemaVersion','businessId','operationId','reversalId','originalEpoch','reviewEpoch','reason'])&&r.schemaVersion===1&&r.businessId===businessId&&r.operationId===reference.operationId&&r.reversalId===reference.reversalId&&r.originalEpoch===reference.recoveryEpoch&&customerUuid(r.reviewEpoch)&&financeAccountReviewReason(r.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,operationId:reference.operationId,reversalId:reference.reversalId,originalEpoch:reference.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason})});
 }
 check(value.state==='committed'&&exact(r,['schemaVersion','kind','businessId','operationId','reversalId','originalSettlementId','eventId','actualOn','cents','custodySlices','contributionSlices','originalExternalEvidenceId','evidenceDisposition','evidence','reason','confirmed'])&&r.schemaVersion===1&&r.businessId===businessId&&r.operationId===reference.operationId&&r.reversalId===reference.reversalId&&customerUuid(r.originalSettlementId)&&customerUuid(r.eventId)&&customerDate(r.actualOn)&&isFinanceCents(r.cents)&&r.cents!=='0'&&(r.originalExternalEvidenceId===null||customerUuid(r.originalExternalEvidenceId))&&r.evidenceDisposition==='erroneous_no_movement');
 const parsed=parseOwnerCapitalReturnReversalInput({reference,originalSettlementId:r.originalSettlementId,actualOn:r.actualOn,kind:r.kind,custodySlices:r.custodySlices,contributionSlices:r.contributionSlices,evidence:r.evidence,reason:r.reason,confirmed:r.confirmed});
 check(parsed.custodySlices.reduce((sum,item)=>sum+BigInt(item.cents),0n)===BigInt(r.cents));
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,kind:parsed.kind,businessId,operationId:reference.operationId,reversalId:reference.reversalId,originalSettlementId:parsed.originalSettlementId,eventId:r.eventId,actualOn:parsed.actualOn,cents:r.cents,custodySlices:parsed.custodySlices,contributionSlices:parsed.contributionSlices,originalExternalEvidenceId:r.originalExternalEvidenceId,evidenceDisposition:'erroneous_no_movement' as const,evidence:parsed.evidence,reason:parsed.reason,confirmed:true as const})});
}
