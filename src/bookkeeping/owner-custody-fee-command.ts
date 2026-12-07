import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {economicFeeIdentityKey} from './economic-fee-identity.ts';
import {parseMoneyAccountFeeOperation} from './money-account-fee-command-contract.ts';
import {parseOwnerCustodyFeeSave,parseOwnerCustodyFeeOutcome} from './owner-custody-fee-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_FEE_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));return [...args];}

// Unregistered161 bridge only. The caller owns the authenticated transaction and
// acknowledged COMMIT. No HTTP route, feature grant or write retry is created here.
export async function saveOwnerCustodyFee(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 const auth=scope(args,businessId,epoch),sent=parseOwnerCustodyFeeSave(input,businessId);require(sent.operation.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.record_fictional_owner_custody_fee('+authority+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...auth,epoch,sent.operation.operationId,JSON.stringify(sent.body)]);
 const result=parseOwnerCustodyFeeOutcome(raw,businessId,sent.operation,epoch,'save');
 if(result.state==='committed'){
  const r=result.receipt,b=sent.body;require(r.actualOn===b.actualOn&&r.channelId===b.channelId&&r.channelVersion===b.channelVersion&&r.cents===b.cents&&r.reason===b.reason&&isDeepStrictEqual(r.feeEvidence,b.feeEvidence)&&economicFeeIdentityKey(r.economicFee,businessId)===economicFeeIdentityKey(b.economicFee,businessId)&&isDeepStrictEqual(r.custody.selectedSlices,b.selectedSlices));
 }
 return result;
}
export async function recoverOwnerCustodyFee(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason?:string){
 const auth=scope(args,businessId,reviewEpoch),operation=parseMoneyAccountFeeOperation(input);require(reason===undefined||financeAccountReviewReason(reason));
 const values=[...auth,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.feeId,operation.componentId];
 const raw=reason===undefined?await query('SELECT crest_commands.lookup_fictional_owner_custody_fee_original('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',values):await query('SELECT crest_commands.retire_fictional_owner_custody_fee_original('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...values,reason]);
 return parseOwnerCustodyFeeOutcome(raw,businessId,operation,reviewEpoch,reason===undefined?'lookup':'retire');
}
