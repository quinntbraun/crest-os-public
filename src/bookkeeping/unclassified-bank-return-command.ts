import 'server-only';
import {parseResolutionRetirement} from './unclassified-resolution-retirement.ts';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseUnclassifiedBankReturnRequest,parseUnclassifiedBankReturnOutcome} from './unclassified-bank-return-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function authority(args:unknown[],business:string,epoch:string){if(args.length!==8||args[7]!==business||!customerUuid(args[2])||!customerUuid(business)||!customerUuid(epoch))throw Error('BANK_ERROR_RETURN_SCOPE_REQUIRED');return[...args];}
// The caller must own and acknowledge COMMIT. Original lookup resolves a lost
// response; no retry or new transaction identity is silently generated.
export async function saveUnclassifiedBankReturn(query:Query,args:unknown[],business:string,epoch:string,input:unknown){
 const auth=authority(args,business,epoch),body=parseUnclassifiedBankReturnRequest(input,business);if(body.reference.recoveryEpoch!==epoch)throw Error('BANK_ERROR_RETURN_SCOPE_REQUIRED');const result=parseUnclassifiedBankReturnOutcome(await query('SELECT crest_commands.record_fictional_unclassified_bank_return($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::jsonb) AS result',[...auth,epoch,body.reference.operationId,JSON.stringify(body)]),body);if(result.state==='committed'&&!isDeepStrictEqual(result.receipt.body,body))throw Error('BANK_ERROR_RETURN_RECEIPT_REQUIRED');return result;
}
export async function recoverUnclassifiedBankReturn(query:Query,args:unknown[],business:string,epoch:string,input:unknown){
 const auth=authority(args,business,epoch),body=parseUnclassifiedBankReturnRequest(input,business),raw=await query('SELECT crest_commands.lookup_fictional_unclassified_bank_return($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::jsonb) AS result',[...auth,epoch,JSON.stringify(body)]);if(exact(raw,['state','receipt'])&&raw.state==='retired')return parseResolutionRetirement(raw,business,body,'bank_return');
 if(exact(raw,['state'])&&raw.state===(body.reference.recoveryEpoch===epoch?'absent':'review_required'))return Object.freeze({state:raw.state as 'absent'|'review_required'});const result=parseUnclassifiedBankReturnOutcome(raw,body);if(result.state==='committed'&&!isDeepStrictEqual(result.receipt.body,body))throw Error('BANK_ERROR_RETURN_RECEIPT_REQUIRED');return result;
}
