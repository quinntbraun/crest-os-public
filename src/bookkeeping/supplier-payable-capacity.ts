import 'server-only';
import {createHash} from 'node:crypto';
import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('SUPPLIER_PAYABLE_CAPACITY_SOURCE_REQUIRED');}
// This validates a database-proven snapshot. It grants no posting authority.
export async function readSupplierPayableCapacity(query:Query,args:unknown[],business:string,epoch:string,payable:string){
 require(customerUuid(business)&&customerUuid(epoch)&&customerUuid(payable)&&args.length===8&&args[7]===business&&customerUuid(args[2]));
 const raw=await query('SELECT crest_commands.read_fictional_supplier_payable_capacity($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid) AS result',[...args,epoch,payable]);
 require(exact(raw,['profile','businessId','payableId','originalCents','remainingCents','payableMappingId','payableAccountId','originEventId','originEffectiveOn','originIncurredOn','sourceOperationId','sourceReview','entries','postingAuthorized','sourceSha256'])&&raw.profile==='crest.supplier-payable-capacity.v1'&&raw.businessId===business&&raw.payableId===payable&&isFinanceCents(raw.originalCents)&&raw.originalCents!=='0'&&isFinanceCents(raw.remainingCents)&&customerUuid(raw.payableMappingId)&&customerUuid(raw.payableAccountId)&&customerUuid(raw.originEventId)&&customerUuid(raw.sourceOperationId)&&customerDate(raw.originEffectiveOn)&&customerDate(raw.originIncurredOn)&&raw.sourceReview!==null&&typeof raw.sourceReview==='object'&&!Array.isArray(raw.sourceReview)&&Array.isArray(raw.entries)&&raw.entries.length<=10000&&raw.postingAuthorized===false&&typeof raw.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(raw.sourceSha256));
 const {sourceSha256,...body}=raw,content=postgresJsonb(body);require(Buffer.byteLength(content)<=16777216&&createHash('sha256').update(content).digest('hex')===sourceSha256);
 const originEffectiveOn=raw.originEffectiveOn;let paid=0n,sequence=0n;const sources=new Set<string>(),events=new Set<string>();
 const entries=raw.entries.map((entry:unknown)=>{require(exact(entry,['sourceId','eventId','effectiveOn','groupSequence','signedPaidCents'])&&customerUuid(entry.sourceId)&&customerUuid(entry.eventId)&&!sources.has(entry.sourceId)&&!events.has(entry.eventId)&&customerDate(entry.effectiveOn)&&entry.effectiveOn>=originEffectiveOn&&customerVersion(entry.groupSequence)&&BigInt(entry.groupSequence)>=sequence&&typeof entry.signedPaidCents==='string'&&/^-?[1-9][0-9]*$/.test(entry.signedPaidCents)&&isFinanceCents(entry.signedPaidCents.replace(/^-/u,'')));sources.add(entry.sourceId);events.add(entry.eventId);sequence=BigInt(entry.groupSequence);paid+=BigInt(entry.signedPaidCents);return Object.freeze({sourceId:entry.sourceId,eventId:entry.eventId,effectiveOn:entry.effectiveOn,groupSequence:entry.groupSequence,signedPaidCents:entry.signedPaidCents});});
 require(paid>=0n&&paid<=BigInt(raw.originalCents)&&BigInt(raw.originalCents)-paid===BigInt(raw.remainingCents));
 return Object.freeze({sourceSha256,businessId:business,payableId:payable,originalCents:raw.originalCents,remainingCents:raw.remainingCents,payableMappingId:raw.payableMappingId,payableAccountId:raw.payableAccountId,entries:Object.freeze(entries),postingAuthorized:false as const});
}
