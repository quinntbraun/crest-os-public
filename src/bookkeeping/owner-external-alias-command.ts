import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseOwnerExternalAliasBody,parseOwnerExternalAliasReference,parseOwnerExternalAliasResult} from './owner-external-alias-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_ALIAS_REVIEW_REQUIRED');}
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
// The caller owns the acknowledged transaction. No retry/new-ID substitution.
export async function saveOwnerExternalAlias(query:Query,args:readonly unknown[],businessId:string,epoch:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));const body=parseOwnerExternalAliasBody(value),ref=parseOwnerExternalAliasReference({...body.reference,actionKind:body.actionKind});require(ref.recoveryEpoch===epoch);
 const result=parseOwnerExternalAliasResult(await query('SELECT crest_commands.record_fictional_owner_external_alias('+auth+',$9::uuid,$10::jsonb) AS result',[...args,epoch,JSON.stringify(body)]),businessId,ref);
 require(result.state==='committed'||result.state==='conflict');if(result.state==='committed')require(JSON.stringify(result.receipt.body)===JSON.stringify(body));return result;
}
export async function lookupOwnerExternalAlias(query:Query,args:readonly unknown[],businessId:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const ref=parseOwnerExternalAliasReference(value);
 return parseOwnerExternalAliasResult(await query('SELECT crest_commands.lookup_fictional_owner_external_alias_current('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::text) AS result',[...args,ref.recoveryEpoch,ref.operationId,ref.actionId,ref.actionKind]),businessId,ref);
}
export async function retireOwnerExternalAlias(query:Query,args:readonly unknown[],businessId:string,reviewEpoch:string,value:unknown,reason:string){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));const ref=parseOwnerExternalAliasReference(value);
 const result=parseOwnerExternalAliasResult(await query('SELECT crest_commands.retire_fictional_owner_external_alias('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text,$14::text) AS result',[...args,reviewEpoch,ref.recoveryEpoch,ref.operationId,ref.actionId,ref.actionKind,reason]),businessId,ref);
 require(result.state!=='absent');return result;
}
