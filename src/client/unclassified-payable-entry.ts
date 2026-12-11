import {customerDate} from '../customer/customer-contract.ts';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge.ts';
import type {parseUnclassifiedPayableSource} from './unclassified-payable-source.ts';
const issues={
 'payable-target':'Choose an existing unpaid vendor bill and load its current balance.',
 'distribution-amount':'Enter a positive amount no greater than this bill’s verified unpaid balance.',
 'distribution-on':'Choose a classification date on or after this bill entered the books.',
} as const;
export class UnclassifiedPayableEntryError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues){super(issues[field]);this.name='UnclassifiedPayableEntryError';this.field=field;}}
export function prepareUnclassifiedPayableEntry(source:ReturnType<typeof parseUnclassifiedPayableSource>,input:Readonly<{payableId:string;cents:string;effectiveOn:string}>){
 if(source.payableId!==input.payableId||source.postingAuthorized!==false||source.remainingCents==='0')throw new UnclassifiedPayableEntryError('payable-target');
 if(!isFinanceCents(input.cents)||input.cents==='0'||BigInt(input.cents)>BigInt(source.remainingCents))throw new UnclassifiedPayableEntryError('distribution-amount');
 if(!customerDate(input.effectiveOn)||input.effectiveOn<source.originEffectiveOn)throw new UnclassifiedPayableEntryError('distribution-on');
 return Object.freeze({payableId:source.payableId,payableHistorySha256:source.sourceSha256,expectedPayableCents:source.remainingCents});
}
