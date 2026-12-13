import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parsePeriodReopeningBody,parsePeriodReopeningReference,parsePeriodReopeningResultWire} from './period-reopening-contract.ts';
import type {PeriodReopeningBody,PeriodReopeningReference} from './period-reopening-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_REOPEN_REVIEW_REQUIRED');}
function authorize(args:readonly unknown[],businessId:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId));}

export function parsePeriodReopeningResult(value:unknown,businessId:string,reference:PeriodReopeningReference){
 const result=parsePeriodReopeningResultWire(value,businessId,reference);
 if(result.state==='committed')require(createHash('sha256').update(feeSourceJsonb(result.receipt.priorLock)).digest('hex')===result.receipt.priorLockSha256);
 return result;
}
function matches(body:PeriodReopeningBody,receipt:Extract<ReturnType<typeof parsePeriodReopeningResult>,{state:'committed'}>['receipt']){
 require(receipt.periodId===body.periodId&&receipt.lockedGeneration===body.expectedGeneration&&receipt.reason===body.reason);
}
export async function recoverPeriodReopening(query:Query,args:readonly unknown[],businessId:string,value:unknown){
 authorize(args,businessId);const ref=parsePeriodReopeningReference(value);
 return parsePeriodReopeningResult(await query('SELECT crest_commands.lookup_fictional_period_reopening_current('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,ref.recoveryEpoch,ref.operationId,ref.reopeningId]),businessId,ref);
}
// The caller owns COMMIT and must not acknowledge this result before it succeeds.
export async function savePeriodReopening(query:Query,args:readonly unknown[],businessId:string,epoch:string,value:unknown){
 authorize(args,businessId);require(customerUuid(epoch));const body=parsePeriodReopeningBody(value);require(body.reference.recoveryEpoch===epoch);
 // Lock before the original lookup to avoid upgrading concurrent shared session locks.
 const locked=await query('SELECT crest_commands.lock_fictional_period_reopening_save('+authority+',$9::uuid) AS result',[...args,epoch]);
 require(exact(locked,['actorId','businessId','sessionId','recoveryEpoch','capability'])&&locked.actorId===args[2]&&locked.businessId===businessId&&locked.sessionId===args[1]&&locked.recoveryEpoch===epoch&&locked.capability==='finance.post');
 const original=await recoverPeriodReopening(query,args,businessId,body.reference);
 if(original.state==='committed'){matches(body,original.receipt);return original;}
 require(original.state==='absent');
 const result=parsePeriodReopeningResult(await query('SELECT crest_commands.reopen_fictional_accounting_period('+authority+',$9::uuid,$10::jsonb) AS result',[...args,epoch,JSON.stringify(body)]),businessId,body.reference);
 require(result.state==='committed'||result.state==='conflict');
 if(result.state==='committed'){matches(body,result.receipt);require(result.receipt.actorId===args[2]);}
 return result;
}
export async function retirePeriodReopening(query:Query,args:readonly unknown[],businessId:string,reviewEpoch:string,value:unknown,reason:string){
 authorize(args,businessId);require(customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));const ref=parsePeriodReopeningReference(value);
 const result=parsePeriodReopeningResult(await query('SELECT crest_commands.retire_fictional_period_reopening('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...args,reviewEpoch,ref.recoveryEpoch,ref.operationId,ref.reopeningId,reason]),businessId,ref);
 require(result.state==='committed'||result.state==='retired'||result.state==='review_required');return result;
}
