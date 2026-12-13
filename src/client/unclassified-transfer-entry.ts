import {customerUuid} from '../customer/customer-contract';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge';
const issues={
 'transfer-destination':'Choose a different verified business bank account or wallet.',
 'transfer-fee':'Enter a nonnegative expected fee, or leave it blank if it is unknown.',
} as const;
export class UnclassifiedTransferEntryError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues){super(issues[field]);this.name='UnclassifiedTransferEntryError';this.field=field;}}
export function prepareUnclassifiedTransferEntry(input:Readonly<{sourceChannelId:string;destinationChannelId:string;feeExpectationCents:string|null}>){
 if(!customerUuid(input.sourceChannelId)||!customerUuid(input.destinationChannelId)||input.sourceChannelId===input.destinationChannelId)throw new UnclassifiedTransferEntryError('transfer-destination');
 if(input.feeExpectationCents!==null&&!isFinanceCents(input.feeExpectationCents))throw new UnclassifiedTransferEntryError('transfer-fee');
 return Object.freeze({destinationChannelId:input.destinationChannelId,feeExpectationCents:input.feeExpectationCents});
}
