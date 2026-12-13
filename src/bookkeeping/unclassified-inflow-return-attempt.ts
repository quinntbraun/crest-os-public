import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {parseUnclassifiedInflowReturnRequest,parseUnclassifiedInflowReturnOutcome} from './unclassified-inflow-return-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_INFLOW_RETURN_ATTEMPT_REQUIRED');}
export function parseUnclassifiedInflowReturnAttempt(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','returnId','moneyMovementId','itemId','fundingOriginId'])&&Object.values(value).every(customerUuid));
 require(new Set([value.operationId,value.recoveryEpoch,value.returnId,value.moneyMovementId]).size===4&&value.itemId!==value.fundingOriginId);
 return Object.freeze({operationId:value.operationId as string,recoveryEpoch:value.recoveryEpoch as string,returnId:value.returnId as string,moneyMovementId:value.moneyMovementId as string,itemId:value.itemId as string,fundingOriginId:value.fundingOriginId as string});
}
export type UnclassifiedInflowReturnAttempt=ReturnType<typeof parseUnclassifiedInflowReturnAttempt>;
function authority(args:unknown[],business:string){require(customerUuid(business)&&args.length===8&&args[7]===business&&customerUuid(args[2]));return {args:[...args],actor:args[2] as string};}
function outcome(raw:unknown,business:string,actor:string,attempt:UnclassifiedInflowReturnAttempt,reviewEpoch:string,read:boolean){
 require(customerUuid(reviewEpoch));
 if(exact(raw,['state','reason'])&&raw.state==='conflict'&&raw.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(raw,['state'])&&read&&raw.state===(attempt.recoveryEpoch===reviewEpoch?'absent':'review_required'))return Object.freeze({state:raw.state as 'absent'|'review_required'});
 require(exact(raw,['state','receipt']));const r=raw.receipt;
 if(raw.state==='retired'){
  require(exact(r,['schemaVersion','state','businessId','actorId','operationId','originalEpoch','reviewEpoch','returnId','moneyMovementId','itemId','fundingOriginId','auditEventId'])&&r.schemaVersion===1&&r.state==='retired'&&r.businessId===business&&r.actorId===actor&&r.operationId===attempt.operationId&&r.originalEpoch===attempt.recoveryEpoch&&customerUuid(r.reviewEpoch)&&r.returnId===attempt.returnId&&r.moneyMovementId===attempt.moneyMovementId&&r.itemId===attempt.itemId&&r.fundingOriginId===attempt.fundingOriginId&&customerUuid(r.auditEventId));
  // reviewEpoch records the original retirement, even after a later recovery.
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,state:'retired' as const,businessId:business,actorId:actor,operationId:attempt.operationId,originalEpoch:attempt.recoveryEpoch,reviewEpoch:r.reviewEpoch as string,returnId:attempt.returnId,moneyMovementId:attempt.moneyMovementId,itemId:attempt.itemId,fundingOriginId:attempt.fundingOriginId,auditEventId:r.auditEventId as string})});
 }
 require(raw.state==='committed'&&r&&typeof r==='object'&&!Array.isArray(r)&&'body' in r);
 const body=parseUnclassifiedInflowReturnRequest(r.body,business,actor);
 require(body.reference.operationId===attempt.operationId&&body.reference.recoveryEpoch===attempt.recoveryEpoch&&body.reference.returnId===attempt.returnId&&body.reference.moneyMovementId===attempt.moneyMovementId&&body.itemId===attempt.itemId&&body.fundingOriginId===attempt.fundingOriginId);
 const result=parseUnclassifiedInflowReturnOutcome(raw,body,actor);require(result.state==='committed');
 require(createHash('sha256').update(postgresJsonb(result.receipt.ranges)).digest('hex')===body.rangeSelectionSha256);return result;
}

// Only opaque IDs are needed after a lost draft; the server derives current epoch.
export async function reviewUnclassifiedInflowReturnAttempt(query:Query,args:unknown[],business:string,input:unknown){
 const owner=authority(args,business),attempt=parseUnclassifiedInflowReturnAttempt(input);
 const raw=await query('SELECT crest_commands.read_fictional_unclassified_inflow_return_attempt('+auth+',$9::jsonb) AS result',[...owner.args,JSON.stringify(attempt)]);
 require(exact(raw,['schemaVersion','purpose','businessId','attempt','reviewEpoch','outcome'])&&raw.schemaVersion===1&&raw.purpose==='unclassified_inflow_return.original.read'&&raw.businessId===business&&customerUuid(raw.reviewEpoch)&&isDeepStrictEqual(parseUnclassifiedInflowReturnAttempt(raw.attempt),attempt));
 return Object.freeze({schemaVersion:1 as const,purpose:'unclassified_inflow_return.original.read' as const,businessId:business,attempt,reviewEpoch:raw.reviewEpoch as string,outcome:outcome(raw.outcome,business,owner.actor,attempt,raw.reviewEpoch as string,true)});
}
export async function retireUnclassifiedInflowReturnAttempt(query:Query,args:unknown[],business:string,reviewEpoch:string,input:unknown,reason:string){
 const owner=authority(args,business),attempt=parseUnclassifiedInflowReturnAttempt(input);require(customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));
 const raw=await query('SELECT crest_commands.retire_fictional_unclassified_inflow_return_attempt('+auth+',$9::uuid,$10::jsonb,$11::text) AS result',[...owner.args,reviewEpoch,JSON.stringify(attempt),reason]);
 return outcome(raw,business,owner.actor,attempt,reviewEpoch,false);
}
