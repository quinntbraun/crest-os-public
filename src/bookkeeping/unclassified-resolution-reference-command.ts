import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {parseUnclassifiedResolutionReference,parseUnclassifiedResolutionReferenceOutcome,unclassifiedResolutionFamily} from './unclassified-resolution-reference.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';

// The HTTP owner supplies fresh verified authority and owns the transaction.
export async function recoverUnclassifiedResolutionReference(query:(sql:string,args:unknown[])=>Promise<unknown>,args:unknown[],business:string,reviewEpoch:string,input:unknown){
 if(args.length!==8||args[7]!==business||!customerUuid(args[2])||!customerUuid(reviewEpoch))throw Error('UNCLASSIFIED_RESOLUTION_REFERENCE_SCOPE_REQUIRED');
 const original=parseUnclassifiedResolutionReference(input,business),reference=original.reference;
 const raw=await query('SELECT crest_commands.lookup_unclassified_resolution_reference($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::text,$11::uuid,$12::uuid,$13::uuid,$14::uuid) AS result',[...args,reviewEpoch,unclassifiedResolutionFamily(original),reference.operationId,reference.recoveryEpoch,reference.itemId,reference.resolutionId]);
 return parseUnclassifiedResolutionReferenceOutcome(raw,original,reviewEpoch);
}
export async function retireUnclassifiedResolutionReference(query:(sql:string,args:unknown[])=>Promise<unknown>,args:unknown[],business:string,reviewEpoch:string,input:unknown,reason:string){
 if(args.length!==8||args[7]!==business||!customerUuid(args[2])||!customerUuid(reviewEpoch)||!financeAccountReviewReason(reason))throw Error('UNCLASSIFIED_RESOLUTION_REFERENCE_SCOPE_REQUIRED');
 const original=parseUnclassifiedResolutionReference(input,business),reference=original.reference;
 const raw=await query('SELECT crest_commands.retire_unclassified_resolution_reference($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::text,$11::uuid,$12::uuid,$13::uuid,$14::uuid,$15::text) AS result',[...args,reviewEpoch,unclassifiedResolutionFamily(original),reference.operationId,reference.recoveryEpoch,reference.itemId,reference.resolutionId,reason]);
 const outcome=parseUnclassifiedResolutionReferenceOutcome(raw,original,reviewEpoch);
 if(outcome.state==='retired'&&(outcome.retirement.reason!==reason||outcome.retirement.recoveryEpoch!==reviewEpoch))throw Error('UNCLASSIFIED_RESOLUTION_REFERENCE_SCOPE_REQUIRED');
 if(outcome.state!=='retired'&&outcome.state!=='committed'&&outcome.state!=='conflict')throw Error('UNCLASSIFIED_RESOLUTION_REFERENCE_SCOPE_REQUIRED');return outcome;
}
