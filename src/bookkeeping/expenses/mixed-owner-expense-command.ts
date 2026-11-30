import 'server-only';
import {customerUuid} from '../../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from '../finance-account-contract.ts';
import {parseSameDayExpenseReference} from './same-day-expense-contract.ts';
import {mixedOwnerExpenseMatchesInput,parseMixedOwnerExpenseInput,parseMixedOwnerExpenseResult} from './mixed-owner-expense-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
// Caller owns the authenticated, acknowledged finance transaction. Unknown outcomes are recovered, never resubmitted.
export async function saveMixedOwnerExpense(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));
 const sent=structuredClone(parseMixedOwnerExpenseInput(value)),e=sent.expense,r=e.reference,auth=[...args];check(r.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.post_fictional_mixed_owner_expense('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::uuid,$15::bigint,$16::uuid,$17::date,$18::date,$19::text,$20::bigint,$21::uuid,$22::text,$23::text,$24::text,$25::jsonb,$26::jsonb,$27::jsonb) AS result',
  [...auth,epoch,r.operationId,r.postedExpenseId,e.expenseId,e.expenseRevision,e.channelId,e.channelVersion,e.mappingId,e.incurredOn,e.paidOn,e.purchaseTaxTreatment,e.purchaseTaxCents,e.receiptId,e.missingReceiptReason,e.unknownVendorReason,e.reviewReason,JSON.stringify(e.externalIdentity),JSON.stringify(sent.selectedSlices),JSON.stringify(sent.personalFunding)]);
 const result=parseMixedOwnerExpenseResult(raw,businessId,r);check(result.state==='conflict'||result.state==='retired'||result.state==='committed'&&mixedOwnerExpenseMatchesInput(result,sent));return result;
}
export async function recoverMixedOwnerExpense(query:Query,args:unknown[],businessId:string,reviewEpoch:string,value:unknown,reason?:string){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&(reason===undefined||financeAccountReviewReason(reason)));
 const reference=parseSameDayExpenseReference(value),auth=[...args],retiring=reason!==undefined;
 const raw=retiring?await query('SELECT crest_commands.retire_fictional_same_day_expense('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
  [...auth,reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.postedExpenseId,reason])
  :await query('SELECT crest_commands.lookup_fictional_same_day_expense('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...auth,reference.recoveryEpoch,reference.operationId,reference.postedExpenseId]);
 const result=parseMixedOwnerExpenseResult(raw,businessId,reference);check(!retiring||result.state!=='absent');
 if(retiring&&result.state==='retired')check(result.receipt.reviewEpoch===reviewEpoch);return result;
}
