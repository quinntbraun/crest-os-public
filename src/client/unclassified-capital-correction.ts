import {customerDate} from '../customer/customer-contract.ts';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge.ts';
import type {parseUnclassifiedCapitalReviewSource} from './unclassified-capital-review-source.ts';
const issues={
 'capital-correction-target':'Choose a still-active equipment or prepaid classification from this withdrawal.',
 'distribution-amount':'Enter a positive correction within the remaining unrecognized cost and active classification.',
 'distribution-on':'Choose a correction date on or after the original cost classification.',
} as const;
export class UnclassifiedCapitalCorrectionError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues,message:string=issues[field]){super(message);this.name='UnclassifiedCapitalCorrectionError';this.field=field;}}
export function prepareUnclassifiedCapitalCorrection(source:ReturnType<typeof parseUnclassifiedCapitalReviewSource>,input:Readonly<{itemId:string;activeCents:string;cents:string;effectiveOn:string}>){
 if(source.origin.itemId!==input.itemId||!isFinanceCents(input.activeCents)||input.activeCents==='0')throw new UnclassifiedCapitalCorrectionError('capital-correction-target');
 if(!isFinanceCents(input.cents)||input.cents==='0'||BigInt(input.cents)>BigInt(input.activeCents)||BigInt(input.cents)>BigInt(source.availableCents))throw new UnclassifiedCapitalCorrectionError('distribution-amount');
 // Preserve the existing typed contract; never apportion original tax facts in the editor.
 if(BigInt(input.cents)<BigInt(source.origin.cost.purchaseTaxCents))throw new UnclassifiedCapitalCorrectionError('distribution-amount','This small correction needs a separate review of the original purchase-tax details. Nothing has been recorded.');
 if(!customerDate(input.effectiveOn)||input.effectiveOn<source.origin.effectiveOn)throw new UnclassifiedCapitalCorrectionError('distribution-on');
 return source.origin;
}
