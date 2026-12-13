import {customerDate} from '../customer/customer-contract.ts';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge.ts';
import {parseUnclassifiedPayableRequest} from '../bookkeeping/unclassified-payable-contract.ts';
import type {parseUnclassifiedClassificationSource} from '../bookkeeping/unclassified-classification-source.ts';
import type {parseUnclassifiedPayableSource} from './unclassified-payable-source.ts';

const issues={
 'payable-correction-target':'Choose a still-active vendor bill application from this withdrawal.',
 'distribution-amount':'Enter a positive correction within the active application and original bill balance.',
 'distribution-on':'Choose a correction date on or after the original application and bill.',
} as const;
export class UnclassifiedPayableCorrectionError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues){super(issues[field]);this.name='UnclassifiedPayableCorrectionError';this.field=field;}}
export function prepareUnclassifiedPayableCorrection(source:ReturnType<typeof parseUnclassifiedClassificationSource>,payable:ReturnType<typeof parseUnclassifiedPayableSource>,input:Readonly<{businessId:string;itemId:string;resolutionId:string;sourceSha256:string;activeCents:string;cents:string;effectiveOn:string}>){
 if(source.businessId!==input.businessId||source.classificationFamily!=='payable'||source.original.reference.itemId!==input.itemId||source.original.reference.resolutionId!==input.resolutionId||source.outcome.receipt.sourceSha256!==input.sourceSha256||!isFinanceCents(input.activeCents)||input.activeCents==='0')throw new UnclassifiedPayableCorrectionError('payable-correction-target');
 const origin=parseUnclassifiedPayableRequest(source.outcome.receipt.body,input.businessId);
 if(origin.action!=='classify'||payable.businessId!==input.businessId||payable.recoveryEpoch!==source.recoveryEpoch||payable.payableId!==origin.payableId||payable.postingAuthorized!==false)throw new UnclassifiedPayableCorrectionError('payable-correction-target');
 // A fully paid bill is eligible: this reverses the match, not a new payment.
 if(!isFinanceCents(input.cents)||input.cents==='0'||BigInt(input.cents)>BigInt(input.activeCents)||BigInt(input.cents)>BigInt(origin.cents)||BigInt(payable.remainingCents)+BigInt(input.cents)>BigInt(payable.originalCents))throw new UnclassifiedPayableCorrectionError('distribution-amount');
 if(!customerDate(input.effectiveOn)||input.effectiveOn<origin.effectiveOn||input.effectiveOn<payable.originEffectiveOn)throw new UnclassifiedPayableCorrectionError('distribution-on');
 return Object.freeze({origin,payableHistorySha256:payable.sourceSha256,expectedPayableCents:payable.remainingCents});
}
