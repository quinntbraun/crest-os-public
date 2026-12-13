import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {replayUnclassifiedOutflowResolutionCapacity,resolutionCauses} from './unclassified-outflow-resolution-capacity.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_RESOLUTION_SOURCE_REQUIRED');}
// The database proves the exact typed cost/journal/audit/tax-range sources.
// This additionally replays cents and dates; it does not authorize clean close.
export async function readUnclassifiedTransferHistory(query:Query,args:unknown[],business:string,epoch:string,item:string){
 require(customerUuid(business)&&customerUuid(epoch)&&customerUuid(item)&&args.length===8&&args[7]===business&&customerUuid(args[2]));
 const raw=await query('SELECT crest_commands.read_fictional_unclassified_outflow_resolution_history_v7($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid) AS result',[...args,epoch,item]);
 require(exact(raw,['profile','recoveryEpoch','binding','entries','revision','historySha256','unresolvedCents','supportedCauses','postingAuthorized','cleanCloseEligible','sourceSha256'])&&raw.profile==='crest.unclassified-outflow-resolution-history.v7'&&raw.recoveryEpoch===epoch&&exact(raw.binding,['businessId','itemId','originalCents','actualOn','groupSequence','asOfOn'])&&raw.binding.businessId===business&&raw.binding.itemId===item&&Array.isArray(raw.entries)&&raw.revision===raw.entries.length.toString()&&resolutionCauses(raw.supportedCauses)&&raw.postingAuthorized===false&&raw.cleanCloseEligible===false&&typeof raw.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(raw.sourceSha256)&&typeof raw.historySha256==='string'&&/^[a-f0-9]{64}$/.test(raw.historySha256));
 const {sourceSha256,...body}=raw,content=postgresJsonb(body);require(Buffer.byteLength(content)<=16777216&&createHash('sha256').update(content).digest('hex')===sourceSha256);
 const binding=raw.binding,capacity=replayUnclassifiedOutflowResolutionCapacity(binding,raw.entries);
 const supportedCauses=resolutionCauses(raw.supportedCauses);
 require(supportedCauses && capacity.unresolvedCents===raw.unresolvedCents && capacity.entries.every(entry=>
   supportedCauses.some(cause=>entry.cause===cause) &&
   (['fixed_asset','prepaid','ordinary_expense'].includes(entry.cause) || entry.economicOn===binding.actualOn)));
 return Object.freeze({sourceSha256,binding:Object.freeze({...binding}),historySha256:raw.historySha256,
   revision:raw.revision,capacity,supportedCauses,postingAuthorized:false as const,cleanCloseEligible:false as const});
}
