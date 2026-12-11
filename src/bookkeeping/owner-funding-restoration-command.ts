import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {parseOwnerFundingRestorationInput,parseOwnerFundingRestorationReference,parseOwnerFundingRestorationResult} from './owner-funding-restoration-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
// Caller acknowledges its authenticated transaction's COMMIT; never retry an
// uncertain correction or invent a new contribution to replace restored slices.
export async function postOwnerFundingRestoration(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));const sent=structuredClone(parseOwnerFundingRestorationInput(input)),reference=sent.reference,auth=[...args];check(reference.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.correct_fictional_owner_payable_to_contribution('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::date,$15::jsonb,$16::jsonb,$17::text,$18::boolean) AS result',[...auth,epoch,reference.operationId,reference.correctionId,reference.contributionId,sent.contributionMappingId,sent.actualOn,JSON.stringify(sent.selectedSlices),JSON.stringify(sent.evidence),sent.reason,true]);
 const result=parseOwnerFundingRestorationResult(raw,businessId,reference);check(result.state==='committed'||result.state==='conflict');
 if(result.state==='committed'){const received=result.receipt;check(received.actualOn===sent.actualOn&&received.contributionMappingId===sent.contributionMappingId&&received.reason===sent.reason&&JSON.stringify(received.evidence)===JSON.stringify(sent.evidence)&&JSON.stringify(received.selectedSlices)===JSON.stringify(sent.selectedSlices));}return result;
}
export async function lookupOwnerFundingRestoration(query:Query,args:unknown[],businessId:string,input:unknown){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId));const reference=parseOwnerFundingRestorationReference(input),auth=[...args];
 const raw=await query('SELECT crest_commands.lookup_fictional_owner_funding_restoration('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...auth,reference.recoveryEpoch,reference.operationId,reference.correctionId]);
 return parseOwnerFundingRestorationResult(raw,businessId,reference);
}

// Only an explicit fresh review may close an absent original operation.
export async function retireOwnerFundingRestoration(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason:string){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));
 const reference=parseOwnerFundingRestorationReference(input),auth=[...args];
 const raw=await query('SELECT crest_commands.retire_fictional_owner_funding_restoration('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...auth,reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.correctionId,reference.contributionId,reason]);
 const result=parseOwnerFundingRestorationResult(raw,businessId,reference);check(result.state!=='absent');return result;
}
