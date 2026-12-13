import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge.ts';
export function parseUnclassifiedPayableSource(input:unknown,business:string,epoch:string,payable:string){
 if(!customerUuid(business)||!customerUuid(epoch)||!customerUuid(payable)||!exact(input,['schemaVersion','businessId','recoveryEpoch','family','payableId','sourceSha256','originalCents','remainingCents','originEffectiveOn','originIncurredOn','postingAuthorized'])
  ||input.schemaVersion!==1||input.businessId!==business||input.recoveryEpoch!==epoch||input.family!=='payable'||input.payableId!==payable
  ||typeof input.sourceSha256!=='string'||!/^[a-f0-9]{64}$/.test(input.sourceSha256)||!isFinanceCents(input.originalCents)||input.originalCents==='0'||!isFinanceCents(input.remainingCents)||BigInt(input.remainingCents)>BigInt(input.originalCents)
  ||!customerDate(input.originEffectiveOn)||!customerDate(input.originIncurredOn)||input.postingAuthorized!==false)throw Error('UNCLASSIFIED_PAYABLE_SOURCE_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:business,recoveryEpoch:epoch,family:'payable' as const,payableId:payable,sourceSha256:input.sourceSha256,originalCents:input.originalCents,remainingCents:input.remainingCents,originEffectiveOn:input.originEffectiveOn,originIncurredOn:input.originIncurredOn,postingAuthorized:false as const});
}
