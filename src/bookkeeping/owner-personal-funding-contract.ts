import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';

// Shared election fields only. Callers enforce their own exact input/receipt
// shapes; a personal remainder is never an implicit contribution or liability.
export function parseOwnerPersonalFundingFields(value:Record<string,unknown>){
 check((value.kind==='contribution'||value.kind==='reimbursement_due')&&isFinanceCents(value.cents)&&value.cents!=='0'
  &&customerUuid(value.mappingId)&&value.confirmed===true&&financeAccountReviewReason(value.reason)
  &&exact(value.evidence,['reference','sha256'])&&financeAccountReviewReason(value.evidence.reference)
  &&typeof value.evidence.sha256==='string'&&/^[0-9a-f]{64}$/.test(value.evidence.sha256));
 return Object.freeze({kind:value.kind,cents:value.cents,mappingId:value.mappingId,confirmed:true as const,evidence:Object.freeze({reference:value.evidence.reference,sha256:value.evidence.sha256}),reason:value.reason});
}
