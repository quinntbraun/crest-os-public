import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {parseOwnerFundingCorrectionInput,parseOwnerFundingCorrectionReference,parseOwnerFundingCorrectionResult} from './owner-funding-correction-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
// The authenticated caller owns the transaction and acknowledges COMMIT. No retry
// or authority is created here; uncertain writes require original-outcome lookup.
export async function postOwnerFundingCorrection(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));const sent=structuredClone(parseOwnerFundingCorrectionInput(input)),reference=sent.reference,auth=[...args];check(reference.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.correct_fictional_contribution_to_owner_payable('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::date,$15::jsonb,$16::jsonb,$17::text,$18::boolean) AS result',[...auth,epoch,reference.operationId,reference.correctionId,reference.obligationId,sent.payableMappingId,sent.actualOn,JSON.stringify(sent.selectedSlices),JSON.stringify(sent.evidence),sent.reason,true]);
 const result=parseOwnerFundingCorrectionResult(raw,businessId,reference);check(result.state==='committed'||result.state==='conflict');
 if(result.state==='committed'){const received=result.receipt;check(received.actualOn===sent.actualOn&&received.payableMappingId===sent.payableMappingId&&received.reason===sent.reason&&JSON.stringify(received.evidence)===JSON.stringify(sent.evidence)&&JSON.stringify(received.selectedSlices)===JSON.stringify(sent.selectedSlices));}return result;
}
export async function lookupOwnerFundingCorrection(query:Query,args:unknown[],businessId:string,input:unknown){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId));const reference=parseOwnerFundingCorrectionReference(input),auth=[...args];
 const raw=await query('SELECT crest_commands.lookup_fictional_owner_funding_correction('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...auth,reference.recoveryEpoch,reference.operationId,reference.correctionId]);
 return parseOwnerFundingCorrectionResult(raw,businessId,reference);
}

// Only an explicit fresh review may close an absent original operation.
export async function retireOwnerFundingCorrection(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason:string){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));
 const reference=parseOwnerFundingCorrectionReference(input),auth=[...args];
 const raw=await query('SELECT crest_commands.retire_fictional_owner_funding_correction('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...auth,reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.correctionId,reference.obligationId,reason]);
 const result=parseOwnerFundingCorrectionResult(raw,businessId,reference);check(result.state!=='absent');return result;
}
