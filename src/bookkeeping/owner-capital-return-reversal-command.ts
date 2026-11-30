import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {parseOwnerCapitalReturnReversalInput,parseOwnerCapitalReturnReversalReference,parseOwnerCapitalReturnReversalResult} from './owner-capital-return-reversal-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
// Caller owns authenticated transaction and acknowledged COMMIT; never auto-retry.
export async function saveOwnerCapitalReturnReversal(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));const sent=structuredClone(parseOwnerCapitalReturnReversalInput(value)),r=sent.reference,auth=[...args];check(r.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.reverse_fictional_owner_capital_return('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::date,$14::text,$15::jsonb,$16::jsonb,$17::jsonb,$18::text,$19::boolean) AS result',[...auth,epoch,r.operationId,r.reversalId,sent.originalSettlementId,sent.actualOn,sent.kind,JSON.stringify(sent.custodySlices),JSON.stringify(sent.contributionSlices),JSON.stringify(sent.evidence),sent.reason,true]);
 const result=parseOwnerCapitalReturnReversalResult(raw,businessId,r);check(result.state==='conflict'||result.state==='committed');
 if(result.state==='committed'){const received=result.receipt;check(received.originalSettlementId===sent.originalSettlementId&&received.actualOn===sent.actualOn&&received.reason===sent.reason&&JSON.stringify(received.evidence)===JSON.stringify(sent.evidence)&&JSON.stringify(received.custodySlices)===JSON.stringify(sent.custodySlices)&&JSON.stringify(received.contributionSlices)===JSON.stringify(sent.contributionSlices));}return result;
}
export async function recoverOwnerCapitalReturnReversal(query:Query,args:unknown[],businessId:string,reviewEpoch:string,value:unknown,reason?:string){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&(reason===undefined||financeAccountReviewReason(reason)));const r=parseOwnerCapitalReturnReversalReference(value),auth=[...args],retiring=reason!==undefined;
 const raw=retiring?await query('SELECT crest_commands.retire_fictional_owner_capital_return_reversal('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...auth,reviewEpoch,r.operationId,r.recoveryEpoch,r.reversalId,reason]):await query('SELECT crest_commands.lookup_fictional_owner_capital_return_reversal('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...auth,r.recoveryEpoch,r.operationId,r.reversalId]);
 const result=parseOwnerCapitalReturnReversalResult(raw,businessId,r);check(!retiring||result.state!=='absent');if(retiring&&result.state==='retired')check(result.receipt.reviewEpoch===reviewEpoch);return result;
}
