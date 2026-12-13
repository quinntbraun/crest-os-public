import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import type {parsePeriodCloseCostDuplicatesWire} from './period-close-cost-duplicates-contract.ts';
type Duplicates=ReturnType<typeof parsePeriodCloseCostDuplicatesWire>;
// A future review writer must reread this under the common finance fence.
// This checked projection records no decision and authorizes no close/posting.
export function parsePeriodCloseDuplicateGroups(value:unknown,duplicates:Duplicates){
 if(!exact(value,['profile','businessId','periodId','periodGeneration','costSourceSha256','duplicateSourceSha256','groups','completeDuplicateInventory','completeExceptionInventory','reviewRecorded','lockAuthorized','sourceSha256'])||value.profile!=='crest.period-close-cost-duplicate-groups.v1'||value.businessId!==duplicates.businessId||value.periodId!==duplicates.periodId||value.periodGeneration!==duplicates.generation||value.costSourceSha256!==duplicates.costSourceSha256||value.duplicateSourceSha256!==duplicates.sourceSha256||value.completeDuplicateInventory!==false||value.completeExceptionInventory!==false||value.reviewRecorded!==false||value.lockAuthorized!==false||!isDeepStrictEqual(value.groups,duplicates.groups))throw Error('PERIOD_CLOSE_DUPLICATE_GROUPS_REQUIRED');
 const {sourceSha256,...body}=value;if(typeof sourceSha256!=='string'||!/^[a-f0-9]{64}$/.test(sourceSha256)||createHash('sha256').update(feeSourceJsonb(body)).digest('hex')!==sourceSha256)throw Error('PERIOD_CLOSE_DUPLICATE_GROUPS_REQUIRED');
 return Object.freeze({profile:'crest.period-close-cost-duplicate-groups.v1' as const,businessId:duplicates.businessId,periodId:duplicates.periodId,generation:duplicates.generation,costSourceSha256:duplicates.costSourceSha256,duplicateSourceSha256:duplicates.sourceSha256,groups:duplicates.groups,sourceSha256,completeDuplicateInventory:false as const,completeExceptionInventory:false as const,reviewRecorded:false as const,lockAuthorized:false as const});
}
export async function readPeriodCloseDuplicateGroups(query:(sql:string,args:unknown[])=>Promise<unknown>,args:readonly unknown[],duplicates:Duplicates){
 if(args.length!==8||args[7]!==duplicates.businessId)throw Error('PERIOD_CLOSE_DUPLICATE_GROUPS_REQUIRED');
 return parsePeriodCloseDuplicateGroups(await query('SELECT crest_commands.read_fictional_period_close_cost_duplicate_groups($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::bigint) AS result',[...args,duplicates.periodId,duplicates.generation]),duplicates);
}
