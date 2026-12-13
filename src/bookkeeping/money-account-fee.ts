import {parseEconomicFeeIdentity,economicFeeIdentityKey} from './economic-fee-identity.ts';
export {parseEconomicFeeIdentity,economicFeeIdentityKey} from './economic-fee-identity.ts';
// ACCOUNTING4 P20 and embedded-versus-separate fee exclusivity.
// Pure source preparation. A retained command must re-read and verify all sources.
import {createHash} from 'node:crypto';
import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason as reviewed} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseMoneyChannel} from './finance-money-channel-contract.ts';
import {parseFinanceMappingAt} from './finance-mapping-contract.ts';
import {parseInvoiceSetupPeriod} from './invoice-setup-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('MONEY_ACCOUNT_FEE_REVIEW_REQUIRED');}
const digest=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const namespace=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(value);
const reference=(value:unknown):value is string=>reviewed(value)&&[...value].length<=200;
export function prepareMoneyAccountFee(input:unknown,context:unknown){
 require(exact(input,['schemaVersion','businessId','reference','actualOn','sourceSha256','channel','cents','economicFee','debitEvidence','feeEvidence','reason'])&&input.schemaVersion===1&&customerUuid(input.businessId)&&customerDate(input.actualOn)&&digest(input.sourceSha256)&&isFinanceCents(input.cents)&&input.cents!=='0'&&reviewed(input.reason));
 require(exact(input.reference,['operationId','recoveryEpoch','feeId'])&&customerUuid(input.reference.operationId)&&customerUuid(input.reference.recoveryEpoch)&&customerUuid(input.reference.feeId));const operation=Object.freeze({operationId:input.reference.operationId,recoveryEpoch:input.reference.recoveryEpoch,feeId:input.reference.feeId});
 require(exact(context,['businessId','recoveryEpoch','businessOn','sourceSha256','period','channel','feeMapping','feeComponents'])&&context.businessId===input.businessId&&context.recoveryEpoch===operation.recoveryEpoch&&digest(context.sourceSha256)&&context.sourceSha256===input.sourceSha256&&customerDate(context.businessOn)&&input.actualOn<=context.businessOn);
 const period=parseInvoiceSetupPeriod(context.period,'current');require(period.state==='open'&&typeof period.generation==='string'&&BigInt(period.generation)%2n===0n&&period.startsOn<=input.actualOn&&input.actualOn<=period.throughOn);
 require(exact(context.channel,['versionId','effectiveUntil','channel'])&&customerUuid(context.channel.versionId)&&(context.channel.effectiveUntil===null||customerDate(context.channel.effectiveUntil)&&input.actualOn<context.channel.effectiveUntil));
 const channel=parseMoneyChannel(context.channel.channel,input.businessId);require(channel.active&&channel.effectiveFrom<=input.actualOn&&channel.ownershipScope==='dedicated_business'&&(channel.kind==='bank'||channel.kind==='wallet'));
 require(exact(input.channel,['channelId','version'])&&input.channel.channelId===channel.channelId&&input.channel.version===channel.version);
 const mapping=parseFinanceMappingAt(context.feeMapping,'fee',input.actualOn);require(mapping&&mapping.accountCode==='5300'&&mapping.accountType==='expense'&&mapping.normalSide==='debit'&&mapping.controlKind===null&&mapping.currency==='USD'&&mapping.accountId!==channel.accountId);
 const economicFee=parseEconomicFeeIdentity(input.economicFee,input.businessId),identity=economicFeeIdentityKey(economicFee,input.businessId);require(economicFee.providerNamespace===channel.providerNamespace&&economicFee.externalAccountId===channel.accountId);
 require(Array.isArray(context.feeComponents));const identities=new Set<string>(),componentIds=new Set<string>(),sourceIds=new Set<string>();
 for(const value of context.feeComponents){
  require(exact(value,['componentId','eventId','operationId','mode','cents','economicFee','sourceSha256'])&&customerUuid(value.componentId)&&customerUuid(value.eventId)&&customerUuid(value.operationId)&&(value.mode==='embedded'||value.mode==='standalone')&&isFinanceCents(value.cents)&&value.cents!=='0'&&digest(value.sourceSha256));
  const key=economicFeeIdentityKey(value.economicFee,input.businessId);require(!identities.has(key)&&!componentIds.has(value.componentId));identities.add(key);componentIds.add(value.componentId);sourceIds.add(value.operationId);
 }
 require(!identities.has(identity)&&!componentIds.has(operation.feeId)&&!sourceIds.has(operation.operationId));
 require(exact(input.debitEvidence,['namespace','id','rawReference','confirmedOn','signedCents','confirmation'])&&namespace(input.debitEvidence.namespace)&&reference(input.debitEvidence.id)&&reviewed(input.debitEvidence.rawReference)&&input.debitEvidence.confirmedOn===input.actualOn&&input.debitEvidence.signedCents===(-BigInt(input.cents)).toString()&&reviewed(input.debitEvidence.confirmation));
 require(exact(input.feeEvidence,['reference','sha256'])&&reference(input.feeEvidence.reference)&&digest(input.feeEvidence.sha256));
 const debitEvidence=Object.freeze({providerNamespace:channel.providerNamespace!,externalAccountId:channel.accountId,namespace:input.debitEvidence.namespace,id:input.debitEvidence.id,rawReference:input.debitEvidence.rawReference,confirmedOn:input.actualOn,signedCents:(-BigInt(input.cents)).toString(),confirmation:input.debitEvidence.confirmation,normalizationRule:'exact_case_v1' as const});
 const body=Object.freeze({profile:'crest.money-account-fee-plan.v1' as const,businessId:input.businessId,reference:operation,template:'P20' as const,mode:'standalone' as const,actualOn:input.actualOn,sourceSha256:input.sourceSha256,period:Object.freeze({...period}),channel:Object.freeze({versionId:context.channel.versionId,effectiveUntil:context.channel.effectiveUntil,channel}),feeMapping:Object.freeze({...mapping}),economicFee,cents:input.cents,debitEvidence,feeEvidence:Object.freeze({...input.feeEvidence}),reason:input.reason,journal:Object.freeze([Object.freeze({accountId:mapping.accountId!,role:'fee' as const,debitCents:input.cents,creditCents:'0'}),Object.freeze({accountId:channel.accountId,role:'actual_money' as const,debitCents:'0',creditCents:input.cents})]),moneyMovements:Object.freeze([Object.freeze({accountId:channel.accountId,signedCents:debitEvidence.signedCents})]),postingAuthorized:false as const,completeBooks:false as const});
 return Object.freeze({...body,planSha256:createHash('sha256').update(JSON.stringify(body)).digest('hex')});
}
