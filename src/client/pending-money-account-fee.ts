import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseMoneyAccountFeeOperation} from '../bookkeeping/money-account-fee-command-contract';
export const pendingMoneyAccountFeeKey='crest.money-account-fee.pending-reference.v1';
export function pendingMoneyAccountFee(input:unknown){
 if(!exact(input,['schemaVersion','businessId','binding','operation'])||input.schemaVersion!==1||!customerUuid(input.businessId)||typeof input.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.binding))throw Error('MONEY_ACCOUNT_FEE_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:input.businessId,binding:input.binding,operation:parseMoneyAccountFeeOperation(input.operation)});
}
export type PendingMoneyAccountFee=ReturnType<typeof pendingMoneyAccountFee>;
// Opaque references only. Amounts, names, evidence, reasons and credentials stay out.
export function createPendingMoneyAccountFeeStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingMoneyAccountFeeKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingMoneyAccountFee(JSON.parse(raw));}catch{throw Error('MONEY_ACCOUNT_FEE_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingMoneyAccountFee){if(JSON.stringify(read())!==JSON.stringify(pendingMoneyAccountFee(entry)))throw Error('MONEY_ACCOUNT_FEE_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingMoneyAccountFee){const sealed=pendingMoneyAccountFee(entry);if(read()!==null)throw Error('MONEY_ACCOUNT_FEE_PENDING_REVIEW_REQUIRED');storage.setItem(pendingMoneyAccountFeeKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingMoneyAccountFee){require(entry);storage.removeItem(pendingMoneyAccountFeeKey);if(read()!==null)throw Error('MONEY_ACCOUNT_FEE_PENDING_REVIEW_REQUIRED');}};
}
