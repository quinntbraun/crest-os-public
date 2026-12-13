import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {replayTransferPrincipalCapacity} from './transfer-principal-capacity.ts';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_TRANSFER_CAPACITY_REQUIRED');}
export async function readUnclassifiedTransferCapacity(query:(sql:string,args:unknown[])=>Promise<unknown>,args:unknown[],business:string,epoch:string,transfer:string){
 require(customerUuid(business)&&customerUuid(epoch)&&customerUuid(transfer)&&args.length===8&&args[7]===business&&customerUuid(args[2]));
 const raw=await query('SELECT crest_commands.read_fictional_unclassified_transfer_capacity($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid) AS result',[...args,epoch,transfer]);
 require(exact(raw,['profile','recoveryEpoch','binding','entries','remainingTransitCents','postingAuthorized','cleanCloseEligible','sourceSha256'])&&raw.profile==='crest.unclassified-transfer-capacity.v1'&&raw.recoveryEpoch===epoch&&raw.binding&&typeof raw.binding==='object'&&!Array.isArray(raw.binding)&&raw.postingAuthorized===false&&raw.cleanCloseEligible===false&&typeof raw.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(raw.sourceSha256));
 const binding=raw.binding as Record<string,unknown>;require(binding.businessId===business&&binding.transferId===transfer);const {sourceSha256,...body}=raw,content=postgresJsonb(body);require(Buffer.byteLength(content)<=33554432&&createHash('sha256').update(content).digest('hex')===sourceSha256);
 const capacity=replayTransferPrincipalCapacity(binding,raw.entries);require(capacity.remainingTransitCents===raw.remainingTransitCents);return Object.freeze({sourceSha256,capacity,postingAuthorized:false as const,cleanCloseEligible:false as const});
}
