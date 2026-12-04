import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {replayUnclassifiedOutflowResolutionCapacity} from './unclassified-outflow-resolution-capacity.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_RESOLUTION_SOURCE_REQUIRED');}
// The database proves the exact typed cost/journal/audit/tax-range sources.
// This additionally replays cents and dates; it does not authorize clean close.
export async function readUnclassifiedTransferHistory(query:Query,args:unknown[],business:string,epoch:string,item:string){
 require(customerUuid(business)&&customerUuid(epoch)&&customerUuid(item)&&args.length===8&&args[7]===business&&customerUuid(args[2]));
 const raw=await query('SELECT crest_commands.read_fictional_unclassified_outflow_resolution_history_v7($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid) AS result',[...args,epoch,item]);
 require(exact(raw,['profile','recoveryEpoch','binding','entries','revision','historySha256','unresolvedCents','supportedCauses','postingAuthorized','cleanCloseEligible','sourceSha256'])&&raw.profile==='crest.unclassified-outflow-resolution-history.v7'&&raw.recoveryEpoch===epoch&&exact(raw.binding,['businessId','itemId','originalCents','actualOn','groupSequence','asOfOn'])&&raw.binding.businessId===business&&raw.binding.itemId===item&&Array.isArray(raw.entries)&&raw.revision===raw.entries.length.toString()&&Array.isArray(raw.supportedCauses)&&raw.supportedCauses.length===7&&raw.supportedCauses[0]==='owner_distribution'&&raw.supportedCauses[1]==='ordinary_expense'&&raw.supportedCauses[2]==='fixed_asset'&&raw.supportedCauses[3]==='prepaid'&&raw.supportedCauses[4]==='bank_error_return'&&raw.supportedCauses[5]==='payable_settlement'&&raw.supportedCauses[6]==='transfer_dispatch'&&raw.postingAuthorized===false&&raw.cleanCloseEligible===false&&typeof raw.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(raw.sourceSha256)&&typeof raw.historySha256==='string'&&/^[a-f0-9]{64}$/.test(raw.historySha256));
 const {sourceSha256,...body}=raw,content=postgresJsonb(body);require(Buffer.byteLength(content)<=16777216&&createHash('sha256').update(content).digest('hex')===sourceSha256);
 const binding=raw.binding,capacity=replayUnclassifiedOutflowResolutionCapacity(binding,raw.entries);require(capacity.unresolvedCents===raw.unresolvedCents&&capacity.entries.every(entry=>(entry.cause==='transfer_dispatch'||entry.cause==='payable_settlement'||entry.cause==='bank_error_return')&&entry.economicOn===binding.actualOn||entry.cause==='fixed_asset'||entry.cause==='prepaid'||entry.cause==='ordinary_expense'||entry.cause==='owner_distribution'&&entry.economicOn===binding.actualOn));
 return Object.freeze({sourceSha256,binding:Object.freeze({...raw.binding}),historySha256:raw.historySha256,revision:raw.revision,capacity,supportedCauses:Object.freeze(['owner_distribution','ordinary_expense','fixed_asset','prepaid','bank_error_return','payable_settlement','transfer_dispatch'] as const),postingAuthorized:false as const,cleanCloseEligible:false as const});
}
