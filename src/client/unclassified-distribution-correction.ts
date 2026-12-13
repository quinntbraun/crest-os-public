import {customerDate} from '../customer/customer-contract.ts';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge.ts';
import {parseUnclassifiedDistributionRequest} from '../bookkeeping/unclassified-distribution-contract.ts';
import type {parseUnclassifiedClassificationSource} from '../bookkeeping/unclassified-classification-source.ts';

const issues={
 'distribution-correction-target':'Choose a still-active owner distribution from this withdrawal.',
 'distribution-amount':'Enter a positive correction within the active owner distribution.',
 'distribution-on':'Choose a correction date on or after the original owner distribution.',
} as const;
export class UnclassifiedDistributionCorrectionError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues){super(issues[field]);this.name='UnclassifiedDistributionCorrectionError';this.field=field;}}
export function prepareUnclassifiedDistributionCorrection(source:ReturnType<typeof parseUnclassifiedClassificationSource>,input:Readonly<{businessId:string;itemId:string;resolutionId:string;sourceSha256:string;activeCents:string;cents:string;effectiveOn:string}>){
 if(source.businessId!==input.businessId||source.classificationFamily!=='distribution'||source.original.reference.itemId!==input.itemId||source.original.reference.resolutionId!==input.resolutionId||source.outcome.receipt.sourceSha256!==input.sourceSha256||!isFinanceCents(input.activeCents)||input.activeCents==='0')throw new UnclassifiedDistributionCorrectionError('distribution-correction-target');
 const origin=parseUnclassifiedDistributionRequest(source.outcome.receipt.body,input.businessId);
 if(origin.action!=='classify')throw new UnclassifiedDistributionCorrectionError('distribution-correction-target');
 if(!isFinanceCents(input.cents)||input.cents==='0'||BigInt(input.cents)>BigInt(input.activeCents)||BigInt(input.cents)>BigInt(origin.cents))throw new UnclassifiedDistributionCorrectionError('distribution-amount');
 if(!customerDate(input.effectiveOn)||input.effectiveOn<origin.effectiveOn)throw new UnclassifiedDistributionCorrectionError('distribution-on');
 return origin;
}
