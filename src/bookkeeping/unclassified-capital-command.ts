import 'server-only';
import {parseResolutionRetirement} from './unclassified-resolution-retirement.ts';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseUnclassifiedCapitalRequest,parseUnclassifiedCapitalOutcome} from './unclassified-capital-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function authority(args:unknown[],business:string,epoch:string){if(!customerUuid(business)||!customerUuid(epoch)||args.length!==8||args[7]!==business||!customerUuid(args[2]))throw Error('UNCLASSIFIED_CAPITAL_SCOPE_REQUIRED');return[...args];}
// A returned receipt is not acknowledged COMMIT. Resolve a lost response by
// original lookup; never automatically retry or invent a replacement operation.
export async function saveUnclassifiedCapital(query:Query,args:unknown[],business:string,epoch:string,input:unknown){
 const auth=authority(args,business,epoch),body=parseUnclassifiedCapitalRequest(input,business);if(body.reference.recoveryEpoch!==epoch)throw Error('UNCLASSIFIED_CAPITAL_SCOPE_REQUIRED');const result=parseUnclassifiedCapitalOutcome(await query('SELECT crest_commands.record_fictional_unclassified_capital($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::jsonb) AS result',[...auth,epoch,body.reference.operationId,JSON.stringify(body)]),body);if(result.state==='committed'&&!isDeepStrictEqual(result.receipt.body,body))throw Error('UNCLASSIFIED_CAPITAL_RECEIPT_REQUIRED');return result;
}
export async function recoverUnclassifiedCapital(query:Query,args:unknown[],business:string,epoch:string,input:unknown){
 const auth=authority(args,business,epoch),body=parseUnclassifiedCapitalRequest(input,business),raw=await query('SELECT crest_commands.lookup_fictional_unclassified_capital($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::jsonb) AS result',[...auth,epoch,JSON.stringify(body)]);if(exact(raw,['state','receipt'])&&raw.state==='retired')return parseResolutionRetirement(raw,business,body,'capital');
 if(exact(raw,['state'])&&raw.state===(body.reference.recoveryEpoch===epoch?'absent':'review_required'))return Object.freeze({state:raw.state as 'absent'|'review_required'});const result=parseUnclassifiedCapitalOutcome(raw,body);if(result.state==='committed'&&!isDeepStrictEqual(result.receipt.body,body))throw Error('UNCLASSIFIED_CAPITAL_RECEIPT_REQUIRED');return result;
}
