import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parseOwnerCustodyCutoverBoundary} from './owner-custody-cutover-boundary.ts';
import {parseOwnerCustodyInitialIntervalRequest,prepareOwnerCustodyInitialIntervalWire,reviewOwnerCustodyInitialIntervalSourcesWire} from './owner-custody-initial-interval-contract.ts';
export {parseOwnerCustodyInitialIntervalRequest} from './owner-custody-initial-interval-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INITIAL_INTERVAL_REQUIRED');}
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
export function verifyOwnerCustodyInitialSourceHashes(value:unknown,businessId:string,input:unknown){const request=parseOwnerCustodyInitialIntervalRequest(input);require(exact(value,['schemaVersion','purpose','businessId','channelId','throughOn','cutoverBoundary','intervalSource','sourceInventorySha256'])&&value.schemaVersion===6&&value.purpose==='owner.custody.initial.interval.inventory'&&value.businessId===businessId&&value.channelId===request.channelId&&value.throughOn===request.throughOn);const {sourceInventorySha256,...material}=value;require(sourceInventorySha256===digest(material));parseOwnerCustodyCutoverBoundary(value.cutoverBoundary,businessId,request.channelId);const raw=value.intervalSource;require(raw!==null&&typeof raw==='object'&&!Array.isArray(raw));const {sourceInventorySha256:priorHash,...priorMaterial}=raw as Record<string,unknown>;require(priorHash===digest(priorMaterial));}
export function prepareOwnerCustodyInitialInterval(value:unknown,businessId:string,input:unknown){verifyOwnerCustodyInitialSourceHashes(value,businessId,input);return prepareOwnerCustodyInitialIntervalWire(value,businessId,input);}
export function reviewOwnerCustodyInitialIntervalSources(value:unknown,businessId:string,input:unknown,decisions:unknown){verifyOwnerCustodyInitialSourceHashes(value,businessId,input);return reviewOwnerCustodyInitialIntervalSourcesWire(value,businessId,input,decisions);}
export async function readOwnerCustodyInitialInterval(query:(sql:string,args:unknown[])=>Promise<unknown>,args:readonly unknown[],businessId:string,input:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const request=parseOwnerCustodyInitialIntervalRequest(input);
 const raw=await query('SELECT crest_commands.read_fictional_owner_custody_initial_interval_v2($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::date) AS result',[...args,request.channelId,request.throughOn]);return {raw,plan:prepareOwnerCustodyInitialInterval(raw,businessId,request)};
}
