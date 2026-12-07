import {customerDate} from '../customer/customer-contract';
import {financeAccountReviewReason} from '../bookkeeping/finance-account-contract';
import {expenseCategoryMappingPurpose} from '../bookkeeping/finance-mapping-contract';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge';
import type {UnclassifiedExpenseRequest} from '../bookkeeping/unclassified-expense-contract';

const issues={
 'expense-category':'Choose the business expense category.',
 'expense-incurred':'Enter the purchase date, on or before the classification date.',
 'expense-description':'Describe the business purchase using up to 500 characters.',
 'expense-vendor':'Enter the vendor using up to 200 characters, or select that the vendor is unknown.',
 'expense-unknown-vendor':'Explain why the vendor is unknown.',
 'expense-tax-treatment':'Choose how purchase tax is documented. Recoverable or uncertain tax needs a separate review.',
 'expense-tax':'Enter verified nonrecoverable purchase tax greater than zero and no greater than the total expense amount.',
 'expense-tax-confirmed':'Confirm that the purchase tax is verified as nonrecoverable and included in the total.',
} as const;
export class UnclassifiedExpenseEntryError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues){super(issues[field]);this.name='UnclassifiedExpenseEntryError';this.field=field;}}
type Input=Readonly<{categoryPurpose:string;incurredOn:string;description:string;vendor:string;vendorUnknown:boolean;unknownVendorReason:string;purchaseTaxTreatment:string;purchaseTaxCents:string;purchaseTaxConfirmed:boolean;cents:string;effectiveOn:string}>;
// Form feedback only. The existing typed request parser and database posting
// engine remain authoritative; no tax policy, amount or account is inferred.
export function prepareUnclassifiedExpenseEntry(input:Input){
 const fail=(field:keyof typeof issues):never=>{throw new UnclassifiedExpenseEntryError(field);};
 if(!expenseCategoryMappingPurpose(input.categoryPurpose))fail('expense-category');
 if(!customerDate(input.incurredOn)||!customerDate(input.effectiveOn)||input.incurredOn>input.effectiveOn)fail('expense-incurred');
 if(!financeAccountReviewReason(input.description)||[...input.description].length>500)fail('expense-description');
 if(!input.vendorUnknown&&(!financeAccountReviewReason(input.vendor)||[...input.vendor].length>200))fail('expense-vendor');
 if(input.vendorUnknown&&!financeAccountReviewReason(input.unknownVendorReason))fail('expense-unknown-vendor');
 if(input.purchaseTaxTreatment!=='none'&&input.purchaseTaxTreatment!=='verified_nonrecoverable')fail('expense-tax-treatment');
 if(!isFinanceCents(input.cents)||!isFinanceCents(input.purchaseTaxCents)||BigInt(input.purchaseTaxCents)>BigInt(input.cents)||input.purchaseTaxTreatment==='none'&&input.purchaseTaxCents!=='0'||input.purchaseTaxTreatment==='verified_nonrecoverable'&&input.purchaseTaxCents==='0')fail('expense-tax');
 if(input.purchaseTaxTreatment==='verified_nonrecoverable'&&!input.purchaseTaxConfirmed)fail('expense-tax-confirmed');
 const cost:UnclassifiedExpenseRequest['cost']=Object.freeze({incurredOn:input.incurredOn,description:input.description,vendor:input.vendorUnknown?null:input.vendor,unknownVendorReason:input.vendorUnknown?input.unknownVendorReason:null,purchaseTaxCents:input.purchaseTaxCents,purchaseTaxTreatment:input.purchaseTaxTreatment==='none'?'none':'verified_nonrecoverable'});
 return Object.freeze({categoryPurpose:input.categoryPurpose,cost});
}
