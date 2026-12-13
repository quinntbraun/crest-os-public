import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseUnclassifiedMoneyRequest} from './unclassified-money-contract.ts';
import {parseUnclassifiedInflowOperation,parseUnclassifiedInflowOutcome} from './unclassified-inflow-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_INFLOW_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch)&&customerUuid(args[2]));return Object.freeze({args:Object.freeze([...args]),actor:args[2]});}

// The caller owns COMMIT acknowledgment. Never retry a submitted unknown outcome.
// Normal routes stay unavailable until the matching database workflow is accepted.
export async function saveUnclassifiedInflow(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 const authority=scope(args,businessId,epoch),body=parseUnclassifiedMoneyRequest(input,businessId,authority.actor);
 require(body.kind==='inflow'&&body.reference.recoveryEpoch===epoch);const operation=parseUnclassifiedInflowOperation(body.reference),serialized=JSON.stringify(body);
 const result=parseUnclassifiedInflowOutcome(await query('SELECT crest_commands.record_fictional_unclassified_inflow('+auth+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...authority.args,epoch,operation.operationId,serialized]),businessId,authority.actor,operation,epoch,'save');
 if(result.state==='committed')require(isDeepStrictEqual(result.receipt.body,body));return result;
}
export async function recoverUnclassifiedInflow(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason?:string){
 const authority=scope(args,businessId,reviewEpoch),operation=parseUnclassifiedInflowOperation(input);require(reason===undefined||financeAccountReviewReason(reason));
 const values=[...authority.args,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.itemId,operation.fundingOriginId];
 const result=reason===undefined?await query('SELECT crest_commands.lookup_fictional_unclassified_inflow_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',values):await query('SELECT crest_commands.retire_fictional_unclassified_inflow_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...values,reason]);
 return parseUnclassifiedInflowOutcome(result,businessId,authority.actor,operation,reviewEpoch,reason===undefined?'lookup':'retire');
}
