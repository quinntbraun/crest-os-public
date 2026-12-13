import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseBusinessTransferOptions} from './business-transfer-workspace-contract.ts';
import {checkTransferReceipt,parseBusinessTransferSaveRequest,parseBusinessTransferOutcome} from './business-transfer-command-contract.ts';
import {parseOpeningTransferSaveRequest,parseOpeningTransferOutcome} from './opening-transfer-command-contract.ts';
import {sealSingleEmbeddedFeeIdentity} from './embedded-fee-contract.ts';
import {parseFeeAttributionReceipt} from './fee-attribution-contract.ts';
import {economicFeeIdentityKey} from './economic-fee-identity.ts';
function require(value:unknown):asserts value{if(!value)throw Error('TRANSFER_FEE_REVIEW_REQUIRED');}
export function parseTransferFeeOptions(value:unknown,businessId:string,actualOn:string){
 require(exact(value,['schemaVersion','businessId','actualOn','businessOn','timeZone','period','channels','transitMappingId','feeMappingId','feeAccounts','completeBooks'])&&value.schemaVersion===2&&Array.isArray(value.feeAccounts)&&value.feeAccounts.length<=200);
 const {feeAccounts,...body}=value,base=parseBusinessTransferOptions({...body,schemaVersion:1},businessId,actualOn),seen=new Set<string>();
 const accounts=feeAccounts.map(row=>{require(exact(row,['accountId','providerNamespace','accountCode','label'])&&customerUuid(row.accountId)&&typeof row.providerNamespace==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(row.providerNamespace)&&typeof row.accountCode==='string'&&/^[0-9][A-Za-z0-9.-]{0,31}$/.test(row.accountCode)&&financeAccountReviewReason(row.label)&&[...row.label].length<=200);const key=JSON.stringify([row.accountId,row.providerNamespace]);require(!seen.has(key));seen.add(key);return Object.freeze({accountId:row.accountId,providerNamespace:row.providerNamespace,accountCode:row.accountCode,label:row.label});});
 return Object.freeze({...base,schemaVersion:2 as const,feeAccounts:Object.freeze(accounts)});
}
export function parseTransferOptionsForMode(value:unknown,businessId:string,actualOn:string,enabled=false){return enabled?parseTransferFeeOptions(value,businessId,actualOn):Object.freeze({...parseBusinessTransferOptions(value,businessId,actualOn),feeAccounts:Object.freeze([] as ReturnType<typeof parseTransferFeeOptions>['feeAccounts'][number][])});}
export function parseBusinessTransferFeeSave(value:unknown,businessId:string){require(exact(value,['transfer','feeIdentity']));const transfer=parseBusinessTransferSaveRequest(value.transfer);return Object.freeze({transfer,feeIdentity:sealSingleEmbeddedFeeIdentity(value.feeIdentity,businessId,transfer.operation.operationId,transfer.body.feeCents)});}
export function parseOpeningTransferFeeSave(value:unknown,businessId:string){require(exact(value,['settlement','feeIdentity']));const settlement=parseOpeningTransferSaveRequest(value.settlement);return Object.freeze({settlement,feeIdentity:sealSingleEmbeddedFeeIdentity(value.feeIdentity,businessId,settlement.operation.operationId,settlement.body.feeCents)});}
function attribution(value:unknown,businessId:string,epoch:string,eventId:string,cents:string|null,expected:ReturnType<typeof sealSingleEmbeddedFeeIdentity>){
 if(expected===null){require(value===null&&(cents===null||cents==='0'));return null;}
 const parsed=parseFeeAttributionReceipt(value,businessId,{operationId:expected.operationId,recoveryEpoch:epoch,componentId:expected.componentId});require(parsed.eventId===eventId&&parsed.cents===cents&&parsed.reason===expected.reason&&parsed.feeEvidence.reference===expected.feeEvidence.reference&&parsed.feeEvidence.sha256===expected.feeEvidence.sha256&&economicFeeIdentityKey(parsed.economicFee,businessId)===economicFeeIdentityKey(expected.economicFee,businessId));return parsed;
}
export function parseBusinessTransferFeeOutcome(value:unknown,businessId:string,input:ReturnType<typeof parseBusinessTransferFeeSave>){
 const op=input.transfer.operation;if(exact(value,['state','receipt','feeAttribution'])&&value.state==='committed'){const base=parseBusinessTransferOutcome({state:value.state,receipt:value.receipt},businessId,op,op.recoveryEpoch,'save');require(base.state==='committed');checkTransferReceipt(base.receipt,input.transfer.body);return Object.freeze({...base,feeAttribution:attribution(value.feeAttribution,businessId,op.recoveryEpoch,base.receipt.eventId,input.transfer.body.feeCents,input.feeIdentity)});}const result=parseBusinessTransferOutcome(value,businessId,op,op.recoveryEpoch,'save');require(result.state!=='committed');return result;
}
export function parseOpeningTransferFeeOutcome(value:unknown,businessId:string,input:ReturnType<typeof parseOpeningTransferFeeSave>){
 const op=input.settlement.operation;if(exact(value,['state','receipt','feeAttribution'])&&value.state==='committed'){const base=parseOpeningTransferOutcome({state:value.state,receipt:value.receipt},businessId,op,op.recoveryEpoch,'save');require(base.state==='committed');return Object.freeze({...base,feeAttribution:attribution(value.feeAttribution,businessId,op.recoveryEpoch,base.receipt.eventId,input.settlement.body.feeCents,input.feeIdentity)});}const result=parseOpeningTransferOutcome(value,businessId,op,op.recoveryEpoch,'save');require(result.state!=='committed');return result;
}
