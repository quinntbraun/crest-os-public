import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseOwnerActualReturnInput,parseOwnerActualReturnReference,parseOwnerActualReturnResult} from './owner-actual-return-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_ACTUAL_RETURN_REVIEW_REQUIRED');}
function authorize(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));return [...args];}
// Candidate only; caller owns fresh authentication and acknowledged COMMIT.
// Never retry a write with an unknown outcome or substitute different selections.
export async function saveOwnerActualReturn(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 const auth=authorize(args,businessId,epoch),sent=parseOwnerActualReturnInput(value);require(sent.reference.recoveryEpoch===epoch);
 const body=JSON.stringify(sent),raw=await query('SELECT crest_commands.record_fictional_owner_actual_capital_return('+authority+',$9::uuid,$10::jsonb) AS result',[...auth,epoch,body]);
 const result=parseOwnerActualReturnResult(raw,businessId,sent.reference);require(result.state==='committed'||result.state==='conflict');
 if(result.state==='committed'){
  const r=result.receipt;require(r.originalSettlementId===sent.originalSettlementId&&r.actualOn===sent.actualOn&&r.cents===sent.receivedCents&&r.expectedFinanceSequence===sent.expectedFinanceSequence&&r.reason===sent.reason&&isDeepStrictEqual(r.evidence,sent.evidence)&&isDeepStrictEqual(r.custodySlices,sent.custodySlices)&&isDeepStrictEqual(r.contributionSlices,sent.contributionSlices));
 }
 return result;
}
export async function recoverOwnerActualReturn(query:Query,args:unknown[],businessId:string,reviewEpoch:string,value:unknown,reason?:string){
 const auth=authorize(args,businessId,reviewEpoch),ref=parseOwnerActualReturnReference(value),retiring=reason!==undefined;require(!retiring||financeAccountReviewReason(reason));
 const base=[...auth,reviewEpoch,ref.recoveryEpoch,ref.operationId,ref.receiptId],raw=retiring
  ?await query('SELECT crest_commands.retire_fictional_owner_actual_capital_return('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...base,reason])
  :await query('SELECT crest_commands.lookup_fictional_owner_actual_capital_return('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid) AS result',base);
 const result=parseOwnerActualReturnResult(raw,businessId,ref);require(!retiring||result.state!=='absent');
 // A previously retired original retains its earlier review epoch and reason.
 // The database verifies that original audit; a new retirement must match this review.
 if(result.state==='retired')require(customerUuid(result.receipt.reviewEpoch));
 return result;
}
