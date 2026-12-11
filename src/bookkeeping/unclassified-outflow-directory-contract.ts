import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseUnclassifiedMoneyRequest,parseUnclassifiedOutflowOutcome} from './unclassified-money-contract.ts';
export function parseUnclassifiedOutflowDirectory(value:unknown,business:string,actor:string,after:string|null){
 const require=(condition:unknown):void=>{if(!condition)throw Error('UNCLASSIFIED_DIRECTORY_REVIEW_REQUIRED');};
 require(customerUuid(business)&&customerUuid(actor)&&(after===null||customerUuid(after)));
 if(!exact(value,['schemaVersion','businessId','rows','hasMore'])||value.schemaVersion!==1||value.businessId!==business||!Array.isArray(value.rows)||value.rows.length>25||typeof value.hasMore!=='boolean'||value.hasMore&&value.rows.length!==25)throw Error('UNCLASSIFIED_DIRECTORY_REVIEW_REQUIRED');
 let previous=after;
 const rows=value.rows.map(receipt=>{
  if(!receipt||typeof receipt!=='object'||!Object.hasOwn(receipt,'body'))throw Error('UNCLASSIFIED_DIRECTORY_REVIEW_REQUIRED');
  const body=parseUnclassifiedMoneyRequest(receipt.body,business,actor),reference=body.reference;
  const outcome=parseUnclassifiedOutflowOutcome({state:'committed',receipt},business,actor,reference,reference.recoveryEpoch,'lookup');
  if(outcome.state!=='committed'||previous!==null&&outcome.receipt.itemId<=previous)throw Error('UNCLASSIFIED_DIRECTORY_REVIEW_REQUIRED');
  previous=outcome.receipt.itemId;return outcome.receipt;
 });
 return Object.freeze({schemaVersion:1 as const,businessId:business,rows:Object.freeze(rows),hasMore:value.hasMore});
}
