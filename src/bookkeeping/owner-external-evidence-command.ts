import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseOwnerExternalEvidenceSave,parseOwnerExternalEvidenceReference,parseOwnerExternalEvidenceResult} from './owner-external-evidence-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(v:unknown):asserts v{if(!v)throw Error('OWNER_EXTERNAL_EVIDENCE_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));return [...args];}
// Registered158. Caller owns fresh authorization and acknowledged COMMIT.
export async function saveOwnerExternalEvidence(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 const auth=scope(args,businessId,epoch),save=parseOwnerExternalEvidenceSave(value);require(save.reference.recoveryEpoch===epoch);
 const raw=await query('SELECT crest_commands.save_fictional_owner_external_evidence('+authority+',$9::uuid,$10::jsonb) AS result',[...auth,epoch,JSON.stringify(save)]);
 const result=parseOwnerExternalEvidenceResult(raw,businessId,save.reference);
 require(result.state==='committed'||result.state==='conflict');
 if(result.state==='committed')require(result.receipt.channelId===save.channelId&&result.receipt.previousRevisionId===save.previousRevisionId&&isDeepStrictEqual(result.receipt.identity,save.identity)&&isDeepStrictEqual(result.receipt.content,save.content));
 return result;
}
export async function lookupOwnerExternalEvidence(query:Query,args:unknown[],businessId:string,reviewEpoch:string,value:unknown){
 const auth=scope(args,businessId,reviewEpoch),ref=parseOwnerExternalEvidenceReference(value);
 const raw=await query('SELECT crest_commands.lookup_fictional_owner_external_evidence('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',[...auth,reviewEpoch,ref.recoveryEpoch,ref.operationId,ref.envelopeId,ref.revisionId]);
 const result=parseOwnerExternalEvidenceResult(raw,businessId,ref);require(result.state!=='conflict');return result;
}
export async function retireOwnerExternalEvidence(query:Query,args:unknown[],businessId:string,reviewEpoch:string,value:unknown,reason:string){
 const auth=scope(args,businessId,reviewEpoch),ref=parseOwnerExternalEvidenceReference(value);require(financeAccountReviewReason(reason));
 const raw=await query('SELECT crest_commands.retire_fictional_owner_external_evidence('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...auth,reviewEpoch,ref.recoveryEpoch,ref.operationId,ref.envelopeId,ref.revisionId,reason]);
 const result=parseOwnerExternalEvidenceResult(raw,businessId,ref);require(result.state!=='absent');return result;
}
