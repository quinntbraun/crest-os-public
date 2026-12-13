import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {replayUnclassifiedOutflowResolutionCapacity} from './unclassified-outflow-resolution-capacity.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_DISTRIBUTION_SOURCE_REQUIRED');}
// Database proof covers retained source, journal and audit. The independent
// replay also checks integer amounts, parent capacity and every dated prefix.
export async function readUnclassifiedDistributionHistory(query:Query,args:unknown[],businessId:string,epoch:string,itemId:string){
 require(customerUuid(businessId)&&customerUuid(epoch)&&customerUuid(itemId)&&args.length===8&&args[7]===businessId&&customerUuid(args[2]));
 const raw=await query('SELECT crest_commands.read_fictional_unclassified_outflow_resolution_history($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid) AS result',[...args,epoch,itemId]);
 require(exact(raw,['profile','recoveryEpoch','binding','entries','revision','historySha256','unresolvedCents','supportedCauses','postingAuthorized','cleanCloseEligible','sourceSha256'])&&raw.profile==='crest.unclassified-outflow-resolution-history.v2'&&raw.recoveryEpoch===epoch&&exact(raw.binding,['businessId','itemId','originalCents','actualOn','groupSequence','asOfOn'])&&raw.binding.businessId===businessId&&raw.binding.itemId===itemId&&Array.isArray(raw.entries)&&raw.revision===raw.entries.length.toString()&&Array.isArray(raw.supportedCauses)&&raw.supportedCauses.length===1&&raw.supportedCauses[0]==='owner_distribution'&&raw.postingAuthorized===false&&raw.cleanCloseEligible===false&&typeof raw.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(raw.sourceSha256)&&typeof raw.historySha256==='string'&&/^[a-f0-9]{64}$/.test(raw.historySha256));
 const {sourceSha256,...body}=raw,content=postgresJsonb(body);require(Buffer.byteLength(content)<=16777216&&createHash('sha256').update(content).digest('hex')===sourceSha256);
 const binding=raw.binding,capacity=replayUnclassifiedOutflowResolutionCapacity(binding,raw.entries);require(capacity.unresolvedCents===raw.unresolvedCents&&capacity.entries.every(entry=>entry.cause==='owner_distribution'&&entry.economicOn===binding.actualOn));
 return Object.freeze({sourceSha256,historySha256:raw.historySha256,revision:raw.revision,capacity,supportedCauses:Object.freeze(['owner_distribution'] as const),postingAuthorized:false as const,cleanCloseEligible:false as const});
}
