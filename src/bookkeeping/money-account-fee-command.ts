import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {economicFeeIdentityKey} from './economic-fee-identity.ts';
import {parseMoneyAccountFeeSave,parseMoneyAccountFeeOperation,parseMoneyAccountFeeOutcome} from './money-account-fee-command-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('MONEY_ACCOUNT_FEE_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));return Object.freeze([...args]);}
// Caller owns the acknowledged finance transaction; never retry a submitted write.
export async function saveMoneyAccountFee(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 const authority=scope(args,businessId,epoch),request=parseMoneyAccountFeeSave(input,businessId);require(request.operation.recoveryEpoch===epoch);const body=JSON.stringify(request.body);
 const result=parseMoneyAccountFeeOutcome(await query('SELECT crest_commands.record_fictional_money_account_fee('+auth+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...authority,epoch,request.operation.operationId,body]),businessId,request.operation,epoch,'save');
 if(result.state==='committed'){const r=result.receipt,b=request.body;require(r.actualOn===b.actualOn&&r.channelId===b.channelId&&r.channelVersion===b.channelVersion&&r.cents===b.cents&&r.reason===b.reason&&r.feeEvidence.reference===b.feeEvidence.reference&&r.feeEvidence.sha256===b.feeEvidence.sha256&&economicFeeIdentityKey(r.economicFee,businessId)===economicFeeIdentityKey(b.economicFee,businessId));}return result;
}
export async function recoverMoneyAccountFee(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason?:string){
 const authority=scope(args,businessId,reviewEpoch),operation=parseMoneyAccountFeeOperation(input);require(reason===undefined||financeAccountReviewReason(reason));const values=[...authority,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.feeId,operation.componentId];
 const raw=reason===undefined?await query('SELECT crest_commands.lookup_fictional_money_account_fee_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',values):await query('SELECT crest_commands.retire_fictional_money_account_fee_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...values,reason]);return parseMoneyAccountFeeOutcome(raw,businessId,operation,reviewEpoch,reason===undefined?'lookup':'retire');
}
