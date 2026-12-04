import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {replayUnclassifiedOutflowResolutionCapacity} from './unclassified-outflow-resolution-capacity.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_OUTFLOW_RESOLUTION_SOURCE_REQUIRED');}
// Preparation-only reader. A nonempty typed-resolution family must introduce
// and verify its own versioned source profile before this contract can change.
export async function readUnclassifiedOutflowResolutionPreparation(query:Query,args:unknown[],businessId:string,epoch:string,itemId:string){
 require(customerUuid(businessId)&&customerUuid(epoch)&&customerUuid(itemId)&&args.length===8&&args[7]===businessId&&customerUuid(args[2]));
 const raw=await query('SELECT crest_commands.read_fictional_unclassified_outflow_resolution_preparation($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid) AS result',[...args,epoch,itemId]);
 require(exact(raw,['profile','recoveryEpoch','binding','entries','knownEmptyResolutionHistory','typedResolutionPostingSupported','postingAuthorized','cleanCloseEligible','sourceSha256'])&&raw.profile==='crest.unclassified-outflow-resolution-preparation.v1'&&raw.recoveryEpoch===epoch&&raw.binding&&typeof raw.binding==='object'&&!Array.isArray(raw.binding));
 const binding=raw.binding as Record<string,unknown>;require(binding.businessId===businessId&&binding.itemId===itemId&&Array.isArray(raw.entries)&&raw.entries.length===0&&raw.knownEmptyResolutionHistory===true&&raw.typedResolutionPostingSupported===false&&raw.postingAuthorized===false&&raw.cleanCloseEligible===false&&typeof raw.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(raw.sourceSha256));
 const {sourceSha256,...body}=raw,content=postgresJsonb(body);require(Buffer.byteLength(content)<=16777216&&createHash('sha256').update(content).digest('hex')===sourceSha256);
 const capacity=replayUnclassifiedOutflowResolutionCapacity(binding,raw.entries);
 return Object.freeze({sourceSha256,capacity,knownEmptyResolutionHistory:true as const,typedResolutionPostingSupported:false as const,postingAuthorized:false as const,cleanCloseEligible:false as const});
}
