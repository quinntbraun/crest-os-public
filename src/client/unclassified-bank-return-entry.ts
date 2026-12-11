import {customerDate,customerUuid} from '../customer/customer-contract';
import {financeAccountReviewReason} from '../bookkeeping/finance-account-contract';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge';
import {parseOwnerExternalEvidenceIdentity} from '../bookkeeping/owner-external-evidence-contract';

const issues={
 'bank-return-channel':'Choose the business bank account or payment wallet for this confirmed transaction.',
 'bank-return-namespace':'Enter the transaction reference system using letters, numbers, dots, underscores or hyphens.',
 'bank-return-id':'Enter the bank’s unique transaction ID, using up to 200 characters.',
 'bank-return-reference':'Copy the bank’s transaction description or reference.',
 'bank-return-confirmed':'Confirm that the bank has completed this transaction.',
} as const;
export class UnclassifiedBankReturnEntryError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues){super(issues[field]);this.name='UnclassifiedBankReturnEntryError';this.field=field;}}
type Input=Readonly<{channelId:string;namespace:string;id:string;rawReference:string;confirmed:boolean;cents:string;effectiveOn:string}>;
// Entry feedback only. The existing bank-return parser and posting engine
// remain authoritative. This does not infer a bank movement, account ownership or tax.
export function prepareUnclassifiedBankReturnEntry(input:Input){
 const fail=(field:keyof typeof issues):never=>{throw new UnclassifiedBankReturnEntryError(field);};
 if(!customerUuid(input.channelId))fail('bank-return-channel');
 if(!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(input.namespace))fail('bank-return-namespace');
 if(!financeAccountReviewReason(input.id)||[...input.id].length>200)fail('bank-return-id');
 if(!financeAccountReviewReason(input.rawReference))fail('bank-return-reference');
 if(!input.confirmed)fail('bank-return-confirmed');
 if(!isFinanceCents(input.cents)||input.cents==='0'||!customerDate(input.effectiveOn))throw Error('BANK_RETURN_AMOUNT_DATE_REQUIRED');
 return Object.freeze({channelId:input.channelId,identity:parseOwnerExternalEvidenceIdentity({namespace:input.namespace,id:input.id}),rawReference:input.rawReference,confirmedOn:input.effectiveOn,signedCents:input.cents,providerStatus:'confirmed' as const});
}
