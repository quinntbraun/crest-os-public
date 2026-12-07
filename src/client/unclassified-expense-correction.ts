import {customerDate} from '../customer/customer-contract.ts';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge.ts';
import {parseUnclassifiedExpenseRequest} from '../bookkeeping/unclassified-expense-contract.ts';
import type {parseUnclassifiedClassificationSource} from '../bookkeeping/unclassified-classification-source.ts';

const issues={
 'expense-correction-target':'Choose a still-active business expense from this withdrawal.',
 'distribution-amount':'Enter a positive correction within the active business expense.',
 'distribution-on':'Choose a correction date on or after the original expense classification.',
} as const;
export class UnclassifiedExpenseCorrectionError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues,message:string=issues[field]){super(message);this.name='UnclassifiedExpenseCorrectionError';this.field=field;}}
export function prepareUnclassifiedExpenseCorrection(source:ReturnType<typeof parseUnclassifiedClassificationSource>,input:Readonly<{businessId:string;itemId:string;resolutionId:string;sourceSha256:string;activeCents:string;cents:string;effectiveOn:string}>){
 if(source.businessId!==input.businessId||source.classificationFamily!=='expense'||source.original.reference.itemId!==input.itemId||source.original.reference.resolutionId!==input.resolutionId||source.outcome.receipt.sourceSha256!==input.sourceSha256||!isFinanceCents(input.activeCents)||input.activeCents==='0')throw new UnclassifiedExpenseCorrectionError('expense-correction-target');
 const origin=parseUnclassifiedExpenseRequest(source.outcome.receipt.body,input.businessId);
 if(origin.action!=='classify')throw new UnclassifiedExpenseCorrectionError('expense-correction-target');
 if(!isFinanceCents(input.cents)||input.cents==='0'||BigInt(input.cents)>BigInt(input.activeCents)||BigInt(input.cents)>BigInt(origin.cents))throw new UnclassifiedExpenseCorrectionError('distribution-amount');
 // Retain the existing typed contract; do not invent a prorated tax fact.
 if(BigInt(input.cents)<BigInt(origin.cost.purchaseTaxCents))throw new UnclassifiedExpenseCorrectionError('distribution-amount','This small correction needs a separate review of the original purchase-tax details. Nothing has been recorded.');
 if(!customerDate(input.effectiveOn)||input.effectiveOn<origin.effectiveOn)throw new UnclassifiedExpenseCorrectionError('distribution-on');
 return origin;
}
