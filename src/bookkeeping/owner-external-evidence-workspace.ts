import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {parseOwnerExternalEvidenceDirectoryRequest,parseOwnerExternalEvidenceDirectory,parseOwnerExternalEvidenceHistoryRequest,parseOwnerExternalEvidenceHistory} from './owner-external-evidence-workspace-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function scope(args:unknown[],businessId:string){if(args.length!==8||args[7]!==businessId||!customerUuid(businessId))throw Error('OWNER_EXTERNAL_EVIDENCE_WORKSPACE_REQUIRED');return [...args];}
export async function readOwnerExternalEvidenceDirectory(query:Query,args:unknown[],businessId:string,value:unknown){
 const auth=scope(args,businessId),request=parseOwnerExternalEvidenceDirectoryRequest(value),raw=await query('SELECT crest_commands.read_fictional_owner_external_evidence_directory('+authority+',$9::uuid,$10::text,$11::uuid) AS result',[...auth,request.channelId,request.filter,request.afterId]);
 return parseOwnerExternalEvidenceDirectory(raw,businessId,request);
}
export async function readOwnerExternalEvidenceHistory(query:Query,args:unknown[],businessId:string,value:unknown){
 const auth=scope(args,businessId),request=parseOwnerExternalEvidenceHistoryRequest(value),raw=await query('SELECT crest_commands.read_fictional_owner_external_evidence_history('+authority+',$9::uuid,$10::bigint) AS result',[...auth,request.envelopeId,request.beforeSequence]);
 return parseOwnerExternalEvidenceHistory(raw,businessId,request);
}
