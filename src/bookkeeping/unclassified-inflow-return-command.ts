import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {parseUnclassifiedInflowReturnRequest,parseUnclassifiedInflowReturnOutcome} from './unclassified-inflow-return-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_INFLOW_RETURN_COMMAND_REQUIRED');}
function authority(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch)&&customerUuid(args[2]));return Object.freeze({args:Object.freeze([...args]),actor:args[2]});}
const digest=(value:unknown)=>createHash('sha256').update(postgresJsonb(value)).digest('hex');
// Caller owns the acknowledged transaction. An unknown outcome is never retried.
export async function saveUnclassifiedInflowReturn(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 const owner=authority(args,businessId,epoch),body=parseUnclassifiedInflowReturnRequest(input,businessId,owner.actor);require(body.reference.recoveryEpoch===epoch);
 const result=parseUnclassifiedInflowReturnOutcome(await query('SELECT crest_commands.record_fictional_unclassified_inflow_return('+auth+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...owner.args,epoch,body.reference.operationId,JSON.stringify(body)]),body,owner.actor);
 if(result.state==='committed')require(isDeepStrictEqual(result.receipt.body,body)&&digest(result.receipt.ranges)===body.rangeSelectionSha256);return result;
}
export async function recoverUnclassifiedInflowReturn(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown){
 const owner=authority(args,businessId,reviewEpoch),body=parseUnclassifiedInflowReturnRequest(input,businessId,owner.actor);
 const raw=await query('SELECT crest_commands.lookup_fictional_unclassified_inflow_return('+auth+',$9::uuid,$10::jsonb) AS result',[...owner.args,reviewEpoch,JSON.stringify(body)]);
 if(exact(raw,['state'])&&raw.state===(body.reference.recoveryEpoch===reviewEpoch?'absent':'review_required'))return Object.freeze({state:raw.state as 'absent'|'review_required'});
 const result=parseUnclassifiedInflowReturnOutcome(raw,body,owner.actor);if(result.state==='committed')require(isDeepStrictEqual(result.receipt.body,body)&&digest(result.receipt.ranges)===body.rangeSelectionSha256);return result;
}
