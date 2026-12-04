import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
const digest=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const aggregate=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]*)$/.test(value);
function require(value:unknown):asserts value{if(!value)throw Error('TRANSFER_TRANSIT_CONTROL_REVIEW_REQUIRED');}
export function transferTransitControlHashInput(raw:unknown){require(raw&&typeof raw==='object'&&!Array.isArray(raw));const body={...raw as Record<string,unknown>};delete body.sourceSha256;const content=postgresJsonb(body);require(new TextEncoder().encode(content).length<=1048576);return content;}
export function parseTransferTransitControlWire(raw:unknown,business:string,throughOn:string){require(customerUuid(business)&&customerDate(throughOn));
 require(exact(raw,['profile','businessId','throughOn','sourceInventorySha256','rows','ledgerAgrees','postingAuthorized','cleanCloseEligible','sourceSha256'])&&raw.profile==='crest.transfer-transit-control.v1'&&raw.businessId===business&&raw.throughOn===throughOn&&digest(raw.sourceInventorySha256)&&Array.isArray(raw.rows)&&raw.ledgerAgrees===true&&raw.postingAuthorized===false&&raw.cleanCloseEligible===false&&digest(raw.sourceSha256));
 const sourceSha256=raw.sourceSha256;transferTransitControlHashInput(raw);
 const seen=new Set<string>();let total=0n;
 const rows=raw.rows.map((row:unknown)=>{require(exact(row,['accountId','sourceCents','ledgerCents','componentCount'])&&customerUuid(row.accountId)&&!seen.has(row.accountId)&&aggregate(row.sourceCents)&&row.sourceCents===row.ledgerCents&&customerVersion(row.componentCount,true)&&(row.componentCount!=='0'||row.sourceCents==='0'));seen.add(row.accountId);total+=BigInt(row.sourceCents);return Object.freeze({accountId:row.accountId,sourceCents:row.sourceCents,ledgerCents:row.ledgerCents as string,componentCount:row.componentCount});});
 return Object.freeze({sourceSha256,sourceInventorySha256:raw.sourceInventorySha256,businessId:business,throughOn,rows:Object.freeze(rows),totalTransitCents:total.toString(),ledgerAgrees:true as const,postingAuthorized:false as const,cleanCloseEligible:false as const});
}
export function transferTransitControlWire(result:ReturnType<typeof parseTransferTransitControlWire>){return Object.freeze({profile:'crest.transfer-transit-control.v1' as const,businessId:result.businessId,throughOn:result.throughOn,sourceInventorySha256:result.sourceInventorySha256,rows:result.rows,ledgerAgrees:true as const,postingAuthorized:false as const,cleanCloseEligible:false as const,sourceSha256:result.sourceSha256});}
