import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {economicFeeIdentityKey} from './economic-fee-identity.ts';
import {recoverFeeAttribution} from './fee-attribution-command.ts';
import type {sealSingleEmbeddedFeeIdentity} from './embedded-fee-contract.ts';

type Query=Parameters<typeof recoverFeeAttribution>[0];
function require(value:unknown):asserts value{if(!value)throw Error('EMBEDDED_FEE_ORIGINAL_REVIEW_REQUIRED');}

// The caller owns the original posting transaction. A retained attribution keeps
// its original fingerprint even when a later schema adds nullable source fields.
export async function recoverSingleEmbeddedFeeOriginal(query:Query,args:unknown[],businessId:string,epoch:string,eventId:string,feeCents:string,attribution:NonNullable<ReturnType<typeof sealSingleEmbeddedFeeIdentity>>){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch)&&customerUuid(eventId)&&isFinanceCents(feeCents)&&feeCents!=='0');
 const original=await recoverFeeAttribution(query,[...args],businessId,epoch,{operationId:attribution.operationId,recoveryEpoch:epoch,componentId:attribution.componentId});
 if(original.state==='absent')return null;
 require(original.state==='committed');
 const receipt=original.receipt;
 require(receipt.eventId===eventId&&receipt.cents===feeCents&&receipt.reason===attribution.reason&&receipt.feeEvidence.reference===attribution.feeEvidence.reference&&receipt.feeEvidence.sha256===attribution.feeEvidence.sha256&&economicFeeIdentityKey(receipt.economicFee,businessId)===economicFeeIdentityKey(attribution.economicFee,businessId));
 return receipt;
}
