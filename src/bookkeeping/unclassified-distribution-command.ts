import 'server-only';
import {parseResolutionRetirement} from './unclassified-resolution-retirement.ts';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseUnclassifiedDistributionRequest,parseUnclassifiedDistributionOutcome} from './unclassified-distribution-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
// The caller must own and acknowledge COMMIT. A lost reply must be reviewed
// against the original operation, never automatically resubmitted as a new save.
export async function saveUnclassifiedOwnerDistribution(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 if(!customerUuid(businessId)||!customerUuid(epoch)||args.length!==8||args[7]!==businessId||!customerUuid(args[2]))throw Error('UNCLASSIFIED_DISTRIBUTION_SCOPE_REQUIRED');
 const authority=[...args],body=parseUnclassifiedDistributionRequest(input,businessId);if(body.reference.recoveryEpoch!==epoch)throw Error('UNCLASSIFIED_DISTRIBUTION_SCOPE_REQUIRED');
 const result=parseUnclassifiedDistributionOutcome(await query('SELECT crest_commands.record_fictional_unclassified_owner_distribution($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::jsonb) AS result',[...authority,epoch,body.reference.operationId,JSON.stringify(body)]),body);
 if(result.state==='committed'&&!isDeepStrictEqual(result.receipt.body,body))throw Error('UNCLASSIFIED_DISTRIBUTION_RECEIPT_REQUIRED');return result;
}
export async function recoverUnclassifiedOwnerDistribution(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown){
 if(!customerUuid(businessId)||!customerUuid(reviewEpoch)||args.length!==8||args[7]!==businessId||!customerUuid(args[2]))throw Error('UNCLASSIFIED_DISTRIBUTION_SCOPE_REQUIRED');
 const authority=[...args],body=parseUnclassifiedDistributionRequest(input,businessId),raw=await query('SELECT crest_commands.lookup_fictional_unclassified_owner_distribution($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::jsonb) AS result',[...authority,reviewEpoch,JSON.stringify(body)]);
 if(exact(raw,['state','receipt'])&&raw.state==='retired')return parseResolutionRetirement(raw,businessId,body,'distribution');
 if(exact(raw,['state'])&&raw.state===(body.reference.recoveryEpoch===reviewEpoch?'absent':'review_required'))return Object.freeze({state:raw.state as 'absent'|'review_required'});
 const result=parseUnclassifiedDistributionOutcome(raw,body);if(result.state==='committed'&&!isDeepStrictEqual(result.receipt.body,body))throw Error('UNCLASSIFIED_DISTRIBUTION_RECEIPT_REQUIRED');return result;
}
