import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseCustodyExpenseSlices} from './expenses/owner-custody-expense-contract.ts';

function document(value:unknown){check(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&typeof value.sha256==='string'&&/^[0-9a-f]{64}$/.test(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
function contributions(value:unknown){
 check(Array.isArray(value)&&value.length>0&&value.length<=256);
 const slices=value.map(item=>{check(exact(item,['contributionLotId','offsetCents','cents'])&&customerUuid(item.contributionLotId)&&isFinanceCents(item.offsetCents)&&isFinanceCents(item.cents)&&item.cents!=='0'&&BigInt(item.offsetCents)+BigInt(item.cents)<=9223372036854775807n);return Object.freeze({contributionLotId:item.contributionLotId,offsetCents:item.offsetCents,cents:item.cents});});
 for(let i=0;i<slices.length;i++)for(let j=0;j<i;j++){const a=slices[i]!,b=slices[j]!;check(a.contributionLotId!==b.contributionLotId||BigInt(a.offsetCents)>=BigInt(b.offsetCents)+BigInt(b.cents)||BigInt(b.offsetCents)>=BigInt(a.offsetCents)+BigInt(a.cents));}
 return Object.freeze(slices);
}
export {contributions as parseOwnerContributionSlices};
export function parseOwnerCapitalReturnReference(value:unknown){check(exact(value,['operationId','recoveryEpoch','settlementId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.settlementId));return {operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,settlementId:value.settlementId};}
export function parseOwnerCapitalReturnInput(value:unknown){
 check(exact(value,['reference','channelId','channelVersion','actualOn','flow','custodySlices','contributionSlices','evidence','reason','externalIdentity'])
  &&customerUuid(value.channelId)&&customerVersion(value.channelVersion)&&customerDate(value.actualOn)&&(value.flow==='external'||value.flow==='noncash_designation')&&financeAccountReviewReason(value.reason));
 const custodySlices=parseCustodyExpenseSlices(value.custodySlices),contributionSlices=contributions(value.contributionSlices),cents=custodySlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n);
 check(cents===contributionSlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n));
 const external=value.externalIdentity;
 let externalIdentity:Readonly<{namespace:string;id:string;rawReference:string}>|null=null;
 if(value.flow==='noncash_designation')check(external===null);
 else{check(exact(external,['namespace','id','rawReference'])&&typeof external.namespace==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(external.namespace)&&financeAccountReviewReason(external.id)&&[...external.id].length<=200&&financeAccountReviewReason(external.rawReference));externalIdentity=Object.freeze({namespace:external.namespace,id:external.id,rawReference:external.rawReference});}
 return {reference:parseOwnerCapitalReturnReference(value.reference),channelId:value.channelId,channelVersion:value.channelVersion,actualOn:value.actualOn,flow:value.flow,custodySlices,contributionSlices,evidence:document(value.evidence),reason:value.reason,externalIdentity};
}
export function parseOwnerCapitalReturnResult(value:unknown,businessId:string,reference:ReturnType<typeof parseOwnerCapitalReturnReference>){
 check(customerUuid(businessId));
 if(exact(value,['state'])&&value.state==='absent')return {state:'absent' as const};
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return {state:'conflict' as const,reason:'operation' as const};
 check(exact(value,['state','receipt']));const r=value.receipt;
 if(value.state==='retired'){
  check(exact(r,['schemaVersion','businessId','operationId','settlementId','originalEpoch','reviewEpoch','reason'])&&r.schemaVersion===1&&r.businessId===businessId&&r.operationId===reference.operationId&&r.settlementId===reference.settlementId&&r.originalEpoch===reference.recoveryEpoch&&customerUuid(r.reviewEpoch)&&financeAccountReviewReason(r.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,operationId:reference.operationId,settlementId:reference.settlementId,originalEpoch:reference.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason})});
 }
 check(value.state==='committed'&&exact(r,['schemaVersion','kind','businessId','settlementId','eventId','channelVersionId','ownerId','mappingId','accountId','actualOn','cents','flow','evidence','reason','externalEvidenceId','custody','contributions'])&&r.schemaVersion===2&&r.kind==='capital_return'&&r.businessId===businessId&&r.settlementId===reference.settlementId
  &&customerUuid(r.eventId)&&customerUuid(r.channelVersionId)&&customerUuid(r.ownerId)&&customerUuid(r.mappingId)&&customerUuid(r.accountId)&&customerDate(r.actualOn)&&isFinanceCents(r.cents)&&r.cents!=='0'&&(r.flow==='external'||r.flow==='noncash_designation')&&financeAccountReviewReason(r.reason)
  &&(r.flow==='external'?customerUuid(r.externalEvidenceId):r.externalEvidenceId===null)&&exact(r.custody,['movementId','selectedSlices'])&&customerUuid(r.custody.movementId));
 const custodySlices=parseCustodyExpenseSlices(r.custody.selectedSlices),contributionSlices=contributions(r.contributions);
 check(custodySlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n)===BigInt(r.cents)&&contributionSlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n)===BigInt(r.cents));
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:2 as const,kind:'capital_return' as const,businessId,settlementId:reference.settlementId,eventId:r.eventId,channelVersionId:r.channelVersionId,ownerId:r.ownerId,mappingId:r.mappingId,accountId:r.accountId,actualOn:r.actualOn,cents:r.cents,flow:r.flow,evidence:document(r.evidence),reason:r.reason,externalEvidenceId:r.externalEvidenceId,custody:Object.freeze({movementId:r.custody.movementId,selectedSlices:custodySlices}),contributions:contributionSlices})});
}
