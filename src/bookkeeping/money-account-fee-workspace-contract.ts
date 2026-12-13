import {customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseBusinessTransferOptions} from './business-transfer-workspace-contract.ts';
import {parseMoneyAccountFeeReceipt} from './money-account-fee-command-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('MONEY_ACCOUNT_FEE_WORKSPACE_REVIEW_REQUIRED');}
export function parseMoneyAccountFeeOptions(value:unknown,businessId:string,actualOn:string){
 require(exact(value,['schemaVersion','businessId','actualOn','businessOn','timeZone','period','channels','feeMappingId','unattributedEmbeddedFees','completeBooks'])&&typeof value.unattributedEmbeddedFees==='boolean'&&Array.isArray(value.channels));
 const {unattributedEmbeddedFees,channels,...body}=value;
 const providers=new Map<string,string>();const projected=channels.map(row=>{require(exact(row,['channelId','versionId','version','label','kind','accountId','accountCode','maskedSuffix','providerNamespace'])&&typeof row.channelId==='string'&&typeof row.providerNamespace==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(row.providerNamespace));const {providerNamespace,...channel}=row;providers.set(row.channelId,providerNamespace);return channel;});
 const parsed=parseBusinessTransferOptions({...body,channels:projected,transitMappingId:null},businessId,actualOn);
 return Object.freeze({schemaVersion:1 as const,businessId,actualOn,businessOn:parsed.businessOn,timeZone:parsed.timeZone,period:parsed.period,feeMappingId:parsed.feeMappingId,unattributedEmbeddedFees,channels:Object.freeze(parsed.channels.map(channel=>Object.freeze({...channel,providerNamespace:providers.get(channel.channelId)!}))),completeBooks:false as const});
}
export function parseMoneyAccountFeeDirectory(value:unknown,businessId:string,beforeSequence:string|null){
 require(customerUuid(businessId)&&(beforeSequence===null||customerVersion(beforeSequence))&&exact(value,['schemaVersion','businessId','rows','nextCursor','completeBooks'])&&value.schemaVersion===1&&value.businessId===businessId&&value.completeBooks===false&&Array.isArray(value.rows)&&value.rows.length<=50&&(value.nextCursor===null||customerVersion(value.nextCursor)));
 let prior=beforeSequence===null?null:BigInt(beforeSequence);const ids=new Set<string>();
 const rows=value.rows.map(row=>{require(exact(row,['receipt','commitSequence','channelLabel','accountCode','debitEvidence'])&&customerVersion(row.commitSequence)&&financeAccountReviewReason(row.channelLabel)&&[...row.channelLabel].length<=200&&typeof row.accountCode==='string'&&/^[0-9][A-Za-z0-9.-]{0,31}$/.test(row.accountCode));
 require(row.receipt!==null&&typeof row.receipt==='object'&&!Array.isArray(row.receipt));const r=row.receipt as Record<string,unknown>;require(customerUuid(r.operationId)&&customerUuid(r.feeId)&&customerUuid(r.componentId));const receipt=parseMoneyAccountFeeReceipt(r,businessId,{operationId:r.operationId,feeId:r.feeId,componentId:r.componentId}),current=BigInt(row.commitSequence);require(!ids.has(receipt.feeId)&&(prior===null||current<prior));ids.add(receipt.feeId);prior=current;
 const d=row.debitEvidence;require(exact(d,['namespace','id','rawReference','confirmation'])&&typeof d.namespace==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(d.namespace)&&financeAccountReviewReason(d.id)&&[...d.id].length<=200&&financeAccountReviewReason(d.rawReference)&&financeAccountReviewReason(d.confirmation));
 return Object.freeze({receipt,commitSequence:row.commitSequence,channelLabel:row.channelLabel,accountCode:row.accountCode,debitEvidence:Object.freeze({namespace:d.namespace,id:d.id,rawReference:d.rawReference,confirmation:d.confirmation})});});
 if(value.nextCursor!==null)require(rows.length===50&&value.nextCursor===rows.at(-1)!.commitSequence);
 return Object.freeze({schemaVersion:1 as const,businessId,rows:Object.freeze(rows),nextCursor:value.nextCursor,completeBooks:false as const});
}
