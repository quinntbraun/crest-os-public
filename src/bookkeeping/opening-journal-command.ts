import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid} from '../customer/customer-contract.ts';
import {openingJournalVersionKeys} from './opening-journal-workspace-contract.ts';
import {parseOpeningJournalApproval,parseOpeningJournalPosting,parseOpeningJournalOperation,parseOpeningJournalRetirement,parseOpeningJournalRecovery,parseOpeningJournalStatus} from './opening-journal-command-contract.ts';
type Query=(text:string,values:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function check(value:unknown):asserts value{if(!value)throw Error('OPENING_ORIGINAL_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){check(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));}
export async function readOpeningJournalStatus(query:Query,args:unknown[],businessId:string){
 check(args.length===8&&args[7]===businessId&&customerUuid(businessId));
 return parseOpeningJournalStatus(await query('SELECT crest_commands.read_fictional_opening_journal_status('+authority+') AS result',args),businessId);
}
// These helpers run inside the caller's acknowledged finance transaction. They
// do not retry uncertain writes or turn a database response into COMMIT proof.
export async function approveOpeningJournal(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 scope(args,businessId,epoch);const request=parseOpeningJournalApproval(input);check(request.operation.reference.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.approve_fictional_opening_journal('+authority+',$9::uuid,$10::uuid,$11::bigint,$12::bigint,$13::bigint,$14::bigint,$15::bigint,$16::bigint,$17::uuid,$18::jsonb,$19::text,$20::text,$21::jsonb) AS result',[
  ...args,epoch,request.operation.reference.operationId,...openingJournalVersionKeys.map(key=>request.preparation.versions[key]),request.preparation.cutoverId,JSON.stringify(request.preparation.reviews),request.sourceMaterialSha256,request.planSha256,JSON.stringify(request.decision),
 ]);
 const result=parseOpeningJournalRecovery(raw,businessId,request.operation,epoch,true);
 if(result.state==='committed'){check(result.kind==='approval'&&result.receipt.sourceMaterialSha256===request.sourceMaterialSha256&&result.receipt.planSha256===request.planSha256&&isDeepStrictEqual(result.receipt.decision,request.decision));}
 return result;
}
export async function postOpeningJournal(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 scope(args,businessId,epoch);const request=parseOpeningJournalPosting(input);check(request.operation.reference.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.post_fictional_opening_journal('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::text,$13::text,$14::uuid,$15::bigint,$16::text) AS result',[
  ...args,epoch,request.operation.reference.operationId,request.operation.reference.approvalId,request.sourceMaterialSha256,request.planSha256,request.periodId,request.periodGeneration,request.reason,
 ]);
 const result=parseOpeningJournalRecovery(raw,businessId,request.operation,epoch,true);
 if(result.state==='committed'){check(result.kind==='posting'&&result.receipt.sourceMaterialSha256===request.sourceMaterialSha256&&result.receipt.planSha256===request.planSha256);}
 return result;
}
// These two routines require the next registered schema. No normal HTTP route
// enables them against registered144, whose catalog has no original retirement.
export async function recoverOpeningJournal(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason?:string){
 scope(args,businessId,reviewEpoch);const retiring=reason!==undefined,operation=parseOpeningJournalOperation(input);
 if(retiring)parseOpeningJournalRetirement({operation,reason});
 const values=[...args,reviewEpoch,operation.reference.operationId,operation.reference.recoveryEpoch,operation.kind,operation.kind==='approval'?operation.reference.cutoverId:null,operation.kind==='posting'?operation.reference.approvalId:null];
 const sql=authority+',$9::uuid,$10::uuid,$11::uuid,$12::text,$13::uuid,$14::uuid';
 const raw=retiring?await query('SELECT crest_commands.retire_fictional_opening_journal_original('+sql+',$15::text) AS result',[...values,reason]):await query('SELECT crest_commands.lookup_fictional_opening_journal_original('+sql+') AS result',values);
 return parseOpeningJournalRecovery(raw,businessId,operation,reviewEpoch,retiring);
}
