import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid} from '../customer/customer-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parseOwnerCustodyCutoverBoundaryWire} from './owner-custody-cutover-boundary-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_CUTOVER_BOUNDARY_REQUIRED');}
export function parseOwnerCustodyCutoverBoundary(value:unknown,businessId:string,channelId:string){const parsed=parseOwnerCustodyCutoverBoundaryWire(value,businessId,channelId),{sourceSha256,...material}=value as Record<string,unknown>;require(createHash('sha256').update(feeSourceJsonb(material)).digest('hex')===sourceSha256);return parsed;}
export async function readOwnerCustodyCutoverBoundary(query:(sql:string,args:unknown[])=>Promise<unknown>,args:readonly unknown[],businessId:string,channelId:string){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(channelId));
 return parseOwnerCustodyCutoverBoundary(await query('SELECT crest_commands.read_fictional_owner_custody_cutover_boundary($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid) AS result',[...args,channelId]),businessId,channelId);
}
