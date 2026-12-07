import 'server-only';
import {createHash} from 'node:crypto';
import {customerDate,customerUuid} from '../customer/customer-contract.ts';
import {parseTransferTransitControlWire,transferTransitControlHashInput} from './transfer-transit-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('TRANSFER_TRANSIT_CONTROL_REVIEW_REQUIRED');}
// Source proofs and exact component equality belong to the database. This seals
// the result for transport without granting posting or clean-close authority.
export async function readTransferTransitControl(query:(sql:string,args:unknown[])=>Promise<unknown>,args:unknown[],business:string,throughOn:string){
 require(customerUuid(business)&&customerDate(throughOn)&&args.length===8&&args[7]===business&&customerUuid(args[2]));
 const raw=await query('SELECT crest_commands.read_fictional_transfer_transit_control($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::date) AS result',[...args,throughOn]);
 const result=parseTransferTransitControlWire(raw,business,throughOn);require(createHash('sha256').update(transferTransitControlHashInput(raw)).digest('hex')===result.sourceSha256);return result;
}
