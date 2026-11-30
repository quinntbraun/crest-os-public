import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {parseOwnerRepaymentInput,parseOwnerRepaymentReference,parseOwnerRepaymentResult} from './owner-repayment-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
// Caller owns an authenticated acknowledged finance transaction; never retry uncertain payments.
export async function saveOwnerRepayment(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));const sent=structuredClone(parseOwnerRepaymentInput(value)),r=sent.reference,auth=[...args];check(r.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.reimburse_fictional_owner('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::date,$15::text,$16::jsonb,$17::jsonb,$18::jsonb,$19::text,$20::jsonb) AS result',[...auth,epoch,r.operationId,r.settlementId,sent.channelId,sent.channelVersion,sent.actualOn,sent.flow,JSON.stringify(sent.custodySlices),JSON.stringify(sent.obligationSlices),JSON.stringify(sent.evidence),sent.reason,sent.externalIdentity===null?null:JSON.stringify(sent.externalIdentity)]);
 const result=parseOwnerRepaymentResult(raw,businessId,r);check(result.state==='conflict'||result.state==='committed');
 if(result.state==='committed'){const received=result.receipt;check(received.actualOn===sent.actualOn&&received.flow===sent.flow&&received.reason===sent.reason&&JSON.stringify(received.evidence)===JSON.stringify(sent.evidence)&&JSON.stringify(received.custody.selectedSlices)===JSON.stringify(sent.custodySlices)&&JSON.stringify(received.obligations)===JSON.stringify(sent.obligationSlices));}return result;
}
export async function recoverOwnerRepayment(query:Query,args:unknown[],businessId:string,reviewEpoch:string,value:unknown,reason?:string){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&(reason===undefined||financeAccountReviewReason(reason)));const r=parseOwnerRepaymentReference(value),auth=[...args],retiring=reason!==undefined;
 const raw=retiring?await query('SELECT crest_commands.retire_fictional_owner_repayment('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...auth,reviewEpoch,r.operationId,r.recoveryEpoch,r.settlementId,reason]):await query('SELECT crest_commands.lookup_fictional_owner_repayment('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...auth,r.recoveryEpoch,r.operationId,r.settlementId]);
 const result=parseOwnerRepaymentResult(raw,businessId,r);check(!retiring||result.state!=='absent');if(retiring&&result.state==='retired')check(result.receipt.reviewEpoch===reviewEpoch);return result;
}
