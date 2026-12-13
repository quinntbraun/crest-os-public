import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseCapitalRecognitionReference,parseCapitalRecognitionReferenceOutcome} from './capital-recognition-reference.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function authority(args:unknown[],business:string,epoch:string){if(args.length!==8||args[7]!==business||!customerUuid(args[2])||!customerUuid(business)||!customerUuid(epoch))throw Error('CAPITAL_RECOGNITION_REFERENCE_SCOPE_REQUIRED');return[...args];}
export async function recoverCapitalRecognitionReference(query:Query,args:unknown[],business:string,epoch:string,input:unknown){
 const auth=authority(args,business,epoch),original=parseCapitalRecognitionReference(input,business),r=original.reference,raw=await query('SELECT crest_commands.lookup_capital_recognition_reference176($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',[...auth,epoch,r.operationId,r.recoveryEpoch,r.originId,r.recognitionId]);return parseCapitalRecognitionReferenceOutcome(raw,original,epoch);
}
export async function retireCapitalRecognitionReference(query:Query,args:unknown[],business:string,epoch:string,input:unknown,reason:string){
 const auth=authority(args,business,epoch);if(!financeAccountReviewReason(reason))throw Error('CAPITAL_RECOGNITION_REFERENCE_SCOPE_REQUIRED');const original=parseCapitalRecognitionReference(input,business),r=original.reference,raw=await query('SELECT crest_commands.retire_capital_recognition_reference176($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...auth,epoch,r.operationId,r.recoveryEpoch,r.originId,r.recognitionId,reason]),outcome=parseCapitalRecognitionReferenceOutcome(raw,original,epoch);
 if(outcome.state==='retired'&&(outcome.retirement.reason!==reason||outcome.retirement.recoveryEpoch!==epoch)||outcome.state!=='retired'&&outcome.state!=='committed'&&outcome.state!=='conflict')throw Error('CAPITAL_RECOGNITION_REFERENCE_SCOPE_REQUIRED');return outcome;
}
