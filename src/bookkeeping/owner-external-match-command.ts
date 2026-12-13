import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseOwnerExternalMatchSave,parseOwnerExternalMatchRelease,parseOwnerExternalMatchReference,parseOwnerExternalMatchResult} from './owner-external-match-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_MATCH_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));return [...args];}
// Registered159. Caller owns fresh authorization and acknowledged COMMIT. None of
// these functions opens a transaction, retries a write or admits an HTTP route.
export async function saveOwnerExternalMatch(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 const auth=scope(args,businessId,epoch),save=parseOwnerExternalMatchSave(value);require(save.reference.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.save_fictional_owner_external_match('+authority+',$9::uuid,$10::jsonb) AS result',[...auth,epoch,JSON.stringify(save)]);
 const reference=parseOwnerExternalMatchReference({kind:'match',operationId:save.reference.operationId,recoveryEpoch:epoch,actionId:save.reference.matchId}),result=parseOwnerExternalMatchResult(raw,businessId,reference);
 require(result.state==='committed'||result.state==='conflict');if(result.state==='committed')require(result.receipt.actionKind==='match'&&isDeepStrictEqual(result.receipt.body,save));return result;
}
export async function releaseOwnerExternalMatch(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 const auth=scope(args,businessId,epoch),release=parseOwnerExternalMatchRelease(value);require(release.reference.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.release_fictional_owner_external_match('+authority+',$9::uuid,$10::jsonb) AS result',[...auth,epoch,JSON.stringify(release)]);
 const reference=parseOwnerExternalMatchReference({kind:'release',operationId:release.reference.operationId,recoveryEpoch:epoch,actionId:release.reference.releaseId}),result=parseOwnerExternalMatchResult(raw,businessId,reference);
 require(result.state==='committed'||result.state==='conflict');if(result.state==='committed')require(result.receipt.actionKind==='release'&&isDeepStrictEqual(result.receipt.body,release));return result;
}
export async function recoverOwnerExternalMatch(query:Query,args:unknown[],businessId:string,reviewEpoch:string,value:unknown,reason:string|null=null){
 const auth=scope(args,businessId,reviewEpoch),reference=parseOwnerExternalMatchReference(value);require(reason===null||financeAccountReviewReason(reason));
 const raw=await query('SELECT crest_commands.'+(reason===null?'lookup_fictional_owner_external_match':'retire_fictional_owner_external_match')+'('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text'+(reason===null?'':',$14::text')+') AS result',[...auth,reviewEpoch,reference.recoveryEpoch,reference.operationId,reference.actionId,reference.kind,...reason===null?[]:[reason]]);
 const result=parseOwnerExternalMatchResult(raw,businessId,reference);require(result.state!=='conflict'&&(reason===null||result.state!=='absent'));return result;
}
