import {customerDate} from '../customer/customer-contract.ts';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge.ts';
import {parseUnclassifiedBankReturnRequest} from '../bookkeeping/unclassified-bank-return-contract.ts';
import type {parseUnclassifiedClassificationSource} from '../bookkeeping/unclassified-classification-source.ts';

const issues={
 'bank-reversal-target':'Choose a still-active recorded bank return from this withdrawal.',
 'distribution-amount':'Enter a positive confirmed bank debit within the remaining recorded return.',
 'distribution-on':'Choose the actual bank reversal date, on or after the recorded return.',
} as const;
export class UnclassifiedBankReversalError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues){super(issues[field]);this.name='UnclassifiedBankReversalError';this.field=field;}}
export function prepareUnclassifiedBankReversal(source:ReturnType<typeof parseUnclassifiedClassificationSource>,input:Readonly<{businessId:string;itemId:string;resolutionId:string;sourceSha256:string;activeCents:string;cents:string;effectiveOn:string}>){
 if(source.businessId!==input.businessId||source.classificationFamily!=='bank_return'||source.original.reference.itemId!==input.itemId||source.original.reference.resolutionId!==input.resolutionId||source.outcome.receipt.sourceSha256!==input.sourceSha256||!isFinanceCents(input.activeCents)||input.activeCents==='0')throw new UnclassifiedBankReversalError('bank-reversal-target');
 const origin=parseUnclassifiedBankReturnRequest(source.outcome.receipt.body,input.businessId);
 if(origin.action!=='classify')throw new UnclassifiedBankReversalError('bank-reversal-target');
 if(!isFinanceCents(input.cents)||input.cents==='0'||BigInt(input.cents)>BigInt(input.activeCents)||BigInt(input.cents)>BigInt(origin.cents))throw new UnclassifiedBankReversalError('distribution-amount');
 if(!customerDate(input.effectiveOn)||input.effectiveOn<origin.effectiveOn)throw new UnclassifiedBankReversalError('distribution-on');
 return origin;
}
