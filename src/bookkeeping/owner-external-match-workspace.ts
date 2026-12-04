import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {parseOwnerExternalMatchWorkspaceRequest,parseOwnerExternalMatchWorkspace,parseOwnerExternalMatchHistoryRequest,parseOwnerExternalMatchHistory} from './owner-external-match-workspace-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function scope(args:unknown[],businessId:string){if(args.length!==8||args[7]!==businessId||!customerUuid(businessId))throw Error('OWNER_EXTERNAL_MATCH_WORKSPACE_REQUIRED');return [...args];}
export async function readOwnerExternalMatchWorkspace(query:Query,args:unknown[],businessId:string,value:unknown){
 const auth=scope(args,businessId),request=parseOwnerExternalMatchWorkspaceRequest(value),raw=await query('SELECT crest_commands.read_fictional_owner_external_match_workspace('+authority+',$9::uuid,$10::date,$11::date) AS result',[...auth,request.envelopeId,request.fromOn,request.throughOn]);return parseOwnerExternalMatchWorkspace(raw,businessId,request);
}
export async function readOwnerExternalMatchHistory(query:Query,args:unknown[],businessId:string,value:unknown){
 const auth=scope(args,businessId),request=parseOwnerExternalMatchHistoryRequest(value),raw=await query('SELECT crest_commands.read_fictional_owner_external_match_history('+authority+',$9::uuid,$10::bigint) AS result',[...auth,request.envelopeId,request.beforeSequence]);return parseOwnerExternalMatchHistory(raw,businessId,request);
}
