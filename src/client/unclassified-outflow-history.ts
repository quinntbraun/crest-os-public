import {exactCustomerObject as exact} from '../customer/customer-contract';
import {replayUnclassifiedOutflowResolutionCapacity} from '../bookkeeping/unclassified-outflow-resolution-capacity';
import type {parseUnclassifiedMoneyRequest} from '../bookkeeping/unclassified-money-contract';
export function parseUnclassifiedOutflowHistory(value:unknown,original:ReturnType<typeof parseUnclassifiedMoneyRequest>){
 const require=(condition:unknown):void=>{if(!condition)throw Error('UNCLASSIFIED_HISTORY_REVIEW_REQUIRED');};
 if(!exact(value,['sourceSha256','binding','historySha256','revision','capacity','supportedCauses','postingAuthorized','cleanCloseEligible']))throw Error('UNCLASSIFIED_HISTORY_REVIEW_REQUIRED');
 const hash=(input:unknown)=>typeof input==='string'&&/^[a-f0-9]{64}$/.test(input);
 require(hash(value.sourceSha256)&&hash(value.historySha256)&&value.postingAuthorized===false&&value.cleanCloseEligible===false);
 if(!exact(value.binding,['businessId','itemId','originalCents','actualOn','groupSequence','asOfOn'])||value.binding.businessId!==original.businessId||value.binding.itemId!==original.reference.itemId||value.binding.originalCents!==original.cents||value.binding.actualOn!==original.actualOn)throw Error('UNCLASSIFIED_HISTORY_REVIEW_REQUIRED');
 if(!exact(value.capacity,['profile','businessId','itemId','originalCents','classifiedCents','unresolvedCents','state','entries','activeAllocations','financialHistoryVerified','postingAuthorized','cleanCloseEligible','completeBooks'])||!Array.isArray(value.capacity.entries))throw Error('UNCLASSIFIED_HISTORY_REVIEW_REQUIRED');
 const capacity=replayUnclassifiedOutflowResolutionCapacity(value.binding,value.capacity.entries);
 for(const key of ['profile','businessId','itemId','originalCents','classifiedCents','unresolvedCents','state','financialHistoryVerified','postingAuthorized','cleanCloseEligible','completeBooks'] as const)require(value.capacity[key]===capacity[key]);
 if(!Array.isArray(value.capacity.activeAllocations)||value.capacity.activeAllocations.length!==capacity.activeAllocations.length)throw Error('UNCLASSIFIED_HISTORY_REVIEW_REQUIRED');
 for(const [index,row]of value.capacity.activeAllocations.entries())require(exact(row,['id','cause','cents','sourceSha256'])&&(['id','cause','cents','sourceSha256'] as const).every(key=>row[key]===capacity.activeAllocations[index]![key]));
 require(value.revision===String(capacity.entries.length)&&Array.isArray(value.supportedCauses)&&JSON.stringify(value.supportedCauses)===JSON.stringify(['owner_distribution','ordinary_expense','fixed_asset','prepaid','bank_error_return','payable_settlement','transfer_dispatch']));
 return Object.freeze({capacity,revision:value.revision as string,sourceSha256:value.sourceSha256 as string,historySha256:value.historySha256 as string});
}
