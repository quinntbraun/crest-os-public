import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseMoneyAccountFeeOperation} from '../bookkeeping/money-account-fee-command-contract';
export const pendingOwnerFundedFeeKey='crest.owner-funded-fee.pending-reference.v1';
export function pendingOwnerFundedFee(input:unknown){
 if(!exact(input,['schemaVersion','businessId','binding','fundingMode','operation'])||input.schemaVersion!==1||!customerUuid(input.businessId)||typeof input.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.binding)||(input.fundingMode!=='custody'&&input.fundingMode!=='mixed'))throw Error('OWNER_FUNDED_FEE_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:input.businessId,binding:input.binding,fundingMode:input.fundingMode,operation:parseMoneyAccountFeeOperation(input.operation)});
}
export type PendingOwnerFundedFee=ReturnType<typeof pendingOwnerFundedFee>;
// Keep only opaque identity and command kind. Never persist amounts or evidence.
export function createPendingOwnerFundedFeeStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOwnerFundedFeeKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==9)throw Error();return pendingOwnerFundedFee(JSON.parse(raw));}catch{throw Error('OWNER_FUNDED_FEE_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingOwnerFundedFee){if(JSON.stringify(read())!==JSON.stringify(pendingOwnerFundedFee(entry)))throw Error('OWNER_FUNDED_FEE_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingOwnerFundedFee){const sealed=pendingOwnerFundedFee(entry);if(read()!==null)throw Error('OWNER_FUNDED_FEE_PENDING_REVIEW_REQUIRED');storage.setItem(pendingOwnerFundedFeeKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingOwnerFundedFee){require(entry);storage.removeItem(pendingOwnerFundedFeeKey);if(read()!==null)throw Error('OWNER_FUNDED_FEE_PENDING_REVIEW_REQUIRED');}};
}
