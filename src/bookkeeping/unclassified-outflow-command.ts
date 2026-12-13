import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseUnclassifiedMoneyRequest,parseUnclassifiedOutflowOperation,parseUnclassifiedOutflowOutcome} from './unclassified-money-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_OUTFLOW_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(customerUuid(businessId)&&customerUuid(epoch)&&args.length===8&&args[7]===businessId&&customerUuid(args[2]));return Object.freeze({args:Object.freeze([...args]),actor:args[2]});}
// The caller owns the acknowledged transaction. A returned receipt is not a
// COMMIT acknowledgment, and an interrupted submission must never be retried.
export async function saveUnclassifiedOutflow(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 const authority=scope(args,businessId,epoch),body=parseUnclassifiedMoneyRequest(input,businessId,authority.actor);require(body.kind==='outflow'&&body.reference.recoveryEpoch===epoch);const serialized=JSON.stringify(body);
 const result=parseUnclassifiedOutflowOutcome(await query('SELECT crest_commands.record_fictional_unclassified_outflow('+auth+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...authority.args,epoch,body.reference.operationId,serialized]),businessId,authority.actor,body.reference,epoch,'save');
 if(result.state==='committed')require(isDeepStrictEqual(result.receipt.body,body));return result;
}
export async function recoverUnclassifiedOutflow(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason?:string){
 const authority=scope(args,businessId,reviewEpoch),operation=parseUnclassifiedOutflowOperation(input);require(reason===undefined||financeAccountReviewReason(reason));const values=[...authority.args,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.itemId];
 const result=reason===undefined?await query('SELECT crest_commands.lookup_fictional_unclassified_outflow_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid) AS result',values):await query('SELECT crest_commands.retire_fictional_unclassified_outflow_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...values,reason]);
 return parseUnclassifiedOutflowOutcome(result,businessId,authority.actor,operation,reviewEpoch,reason===undefined?'lookup':'retire');
}
