import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseMoneyAccountFeeOperation} from './money-account-fee-command-contract.ts';
import {parseOwnerMixedFeeSave,parseOwnerMixedFeeOutcome,ownerMixedFeeReceiptMatchesSave} from './owner-mixed-fee-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_MIXED_FEE_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));return [...args];}

// Held161 only: the authenticated caller owns COMMIT acknowledgment. No normal
// HTTP route, command grant, personal election default or automatic write retry.
export async function saveOwnerMixedFee(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 const auth=scope(args,businessId,epoch),sent=parseOwnerMixedFeeSave(input,businessId);require(sent.operation.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.record_fictional_owner_mixed_fee('+authority+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...auth,epoch,sent.operation.operationId,JSON.stringify(sent.body)]);
 const result=parseOwnerMixedFeeOutcome(raw,businessId,sent.operation,epoch,'save');
 if(result.state==='committed')require(ownerMixedFeeReceiptMatchesSave(result.receipt,sent));
 return result;
}
export async function recoverOwnerMixedFee(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason?:string){
 const auth=scope(args,businessId,reviewEpoch),operation=parseMoneyAccountFeeOperation(input);require(reason===undefined||financeAccountReviewReason(reason));
 const values=[...auth,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.feeId,operation.componentId];
 const raw=reason===undefined?await query('SELECT crest_commands.lookup_fictional_owner_mixed_fee_original('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',values):await query('SELECT crest_commands.retire_fictional_owner_mixed_fee_original('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...values,reason]);
 return parseOwnerMixedFeeOutcome(raw,businessId,operation,reviewEpoch,reason===undefined?'lookup':'retire');
}
