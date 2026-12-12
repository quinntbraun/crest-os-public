import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseCapitalRecognitionRequest,parseCapitalRecognitionOutcome} from './capital-recognition-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function authority(args:unknown[],business:string,epoch:string){if(args.length!==8||args[7]!==business||!customerUuid(args[2])||!customerUuid(business)||!customerUuid(epoch))throw Error('CAPITAL_RECOGNITION_SCOPE_REQUIRED');return[...args];}
// The caller owns and acknowledges COMMIT. Lost responses require original
// lookup, never an automatic retry or a newly generated replacement operation.
export async function saveCapitalRecognition(query:Query,args:unknown[],business:string,epoch:string,input:unknown){
 const auth=authority(args,business,epoch),body=parseCapitalRecognitionRequest(input,business);if(body.reference.recoveryEpoch!==epoch)throw Error('CAPITAL_RECOGNITION_SCOPE_REQUIRED');const result=parseCapitalRecognitionOutcome(await query('SELECT crest_commands.record_fictional_capital_recognition($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::jsonb) AS result',[...auth,epoch,body.reference.operationId,JSON.stringify(body)]),body);if(result.state==='committed'&&!isDeepStrictEqual(result.receipt.body,body))throw Error('CAPITAL_RECOGNITION_RECEIPT_REQUIRED');return result;
}
export async function recoverCapitalRecognition(query:Query,args:unknown[],business:string,epoch:string,input:unknown){
 const auth=authority(args,business,epoch),body=parseCapitalRecognitionRequest(input,business),raw=await query('SELECT crest_commands.lookup_fictional_capital_recognition($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::jsonb) AS result',[...auth,epoch,JSON.stringify(body)]);if(exact(raw,['state'])&&raw.state===(body.reference.recoveryEpoch===epoch?'absent':'review_required'))return Object.freeze({state:raw.state as 'absent'|'review_required'});const result=parseCapitalRecognitionOutcome(raw,body);if(result.state==='committed'&&!isDeepStrictEqual(result.receipt.body,body))throw Error('CAPITAL_RECOGNITION_RECEIPT_REQUIRED');return result;
}
