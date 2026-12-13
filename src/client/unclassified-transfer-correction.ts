import {customerDate} from '../customer/customer-contract.ts';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge.ts';
import {parseUnclassifiedTransferRequest} from '../bookkeeping/unclassified-transfer-contract.ts';
import type {parseUnclassifiedClassificationSource} from '../bookkeeping/unclassified-classification-source.ts';
import type {parseBusinessTransferHistory} from '../bookkeeping/business-transfer-command-contract.ts';

const issues={
 'transfer-correction-target':'Choose a still-active transfer identification from this withdrawal.',
 'distribution-amount':'Enter a positive correction within the original classification and principal still in transit. Arrived or returned principal cannot be corrected here.',
 'distribution-on':'Choose a correction date on or after the original transfer identification.',
} as const;
export class UnclassifiedTransferCorrectionError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues){super(issues[field]);this.name='UnclassifiedTransferCorrectionError';this.field=field;}}
export function prepareUnclassifiedTransferCorrection(source:ReturnType<typeof parseUnclassifiedClassificationSource>,transfer:ReturnType<typeof parseBusinessTransferHistory>,input:Readonly<{businessId:string;itemId:string;originChannelId:string;resolutionId:string;sourceSha256:string;activeCents:string;cents:string;effectiveOn:string}>){
 if(source.businessId!==input.businessId||source.classificationFamily!=='transfer'||source.original.reference.itemId!==input.itemId||source.original.reference.resolutionId!==input.resolutionId||source.outcome.receipt.sourceSha256!==input.sourceSha256||!isFinanceCents(input.activeCents)||input.activeCents==='0')throw new UnclassifiedTransferCorrectionError('transfer-correction-target');
 const origin=parseUnclassifiedTransferRequest(source.outcome.receipt.body,input.businessId);
 if(origin.action!=='classify'||transfer.schemaVersion!==2||transfer.businessId!==input.businessId||transfer.transferId!==origin.transferId||transfer.dispatchResolutionId!==input.resolutionId||transfer.dispatchSourceSha256!==input.sourceSha256||transfer.originChannelId!==input.originChannelId||transfer.destinationChannelId!==origin.destinationChannelId)throw new UnclassifiedTransferCorrectionError('transfer-correction-target');
 if(!isFinanceCents(input.cents)||input.cents==='0'||BigInt(input.cents)>BigInt(input.activeCents)||BigInt(input.cents)>BigInt(origin.cents)||BigInt(input.cents)>BigInt(transfer.remainingTransitCents))throw new UnclassifiedTransferCorrectionError('distribution-amount');
 if(!customerDate(input.effectiveOn)||input.effectiveOn<origin.effectiveOn)throw new UnclassifiedTransferCorrectionError('distribution-on');
 return Object.freeze({origin,remainingTransitCents:transfer.remainingTransitCents});
}
