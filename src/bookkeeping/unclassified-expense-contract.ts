import {customerDate,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason as text} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {expenseCategories} from './expenses/expense-contract.ts';
import {parseUnclassifiedDistributionRequest,parseUnclassifiedDistributionOutcome} from './unclassified-distribution-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_EXPENSE_REVIEW_REQUIRED');}
export function parseUnclassifiedExpenseRequest(value:unknown,businessId:string){
 require(exact(value,['schemaVersion','businessId','reference','itemId','action','cents','effectiveOn','expectedGeneration','categoryMappingId','categoryPurpose','historySha256','expectedRevision','reversesId','originalSourceSha256','cost','evidence','reason']));
 const {cost,categoryMappingId,categoryPurpose,...rest}=value,base=parseUnclassifiedDistributionRequest({...rest,ownerMappingId:categoryMappingId},businessId);
 require(typeof categoryPurpose==='string'&&expenseCategories.some(category=>category!=='other'&&categoryPurpose==='category_'+category));
 require(exact(cost,['incurredOn','description','vendor','unknownVendorReason','purchaseTaxCents','purchaseTaxTreatment'])&&customerDate(cost.incurredOn)&&cost.incurredOn<=base.effectiveOn&&text(cost.description)&&[...cost.description].length<=500&&((text(cost.vendor)&&[...cost.vendor].length<=200&&cost.unknownVendorReason===null)||(cost.vendor===null&&text(cost.unknownVendorReason)))&&isFinanceCents(cost.purchaseTaxCents)&&BigInt(cost.purchaseTaxCents)<=BigInt(base.cents)&&((cost.purchaseTaxTreatment==='none'&&cost.purchaseTaxCents==='0')||(cost.purchaseTaxTreatment==='verified_nonrecoverable'&&cost.purchaseTaxCents!=='0')));
 const {ownerMappingId,...shared}=base;
 return Object.freeze({...shared,categoryMappingId:ownerMappingId,categoryPurpose,cost:Object.freeze({incurredOn:cost.incurredOn,description:cost.description,vendor:cost.vendor as string|null,unknownVendorReason:cost.unknownVendorReason as string|null,purchaseTaxCents:cost.purchaseTaxCents,purchaseTaxTreatment:cost.purchaseTaxTreatment})});
}
export type UnclassifiedExpenseRequest=ReturnType<typeof parseUnclassifiedExpenseRequest>;
function common(body:UnclassifiedExpenseRequest){const base:Record<string,unknown>={...body,ownerMappingId:body.categoryMappingId};delete base.cost;delete base.categoryPurpose;delete base.categoryMappingId;return parseUnclassifiedDistributionRequest(base,body.businessId);}
export function parseUnclassifiedExpenseOutcome(value:unknown,body:UnclassifiedExpenseRequest){
 body=parseUnclassifiedExpenseRequest(body,body.businessId);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 require(exact(value,['state','receipt'])&&value.state==='committed'&&value.receipt&&typeof value.receipt==='object'&&!Array.isArray(value.receipt));const receipt=value.receipt as Record<string,unknown>,retained=parseUnclassifiedExpenseRequest(receipt.body,body.businessId),checked=parseUnclassifiedDistributionOutcome({...value,receipt:{...receipt,body:common(retained)}},common(body));require(checked.state==='committed');
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({...checked.receipt,body:retained})});
}
