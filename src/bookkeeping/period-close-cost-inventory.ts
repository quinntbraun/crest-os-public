import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid} from '../customer/customer-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parsePeriodCloseCostInventoryWire} from './period-close-cost-contract.ts';
import type {PeriodCloseCostBinding} from './period-close-cost-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_COST_REVIEW_REQUIRED');}
export function parsePeriodCloseCostInventory(value:unknown,binding:PeriodCloseCostBinding){
 const parsed=parsePeriodCloseCostInventoryWire(value,binding),{sourceSha256,...material}=value as Record<string,unknown>;
 require(createHash('sha256').update(feeSourceJsonb(material)).digest('hex')===sourceSha256);return parsed;
}
export async function readPeriodCloseCostInventory(query:(sql:string,args:unknown[])=>Promise<unknown>,args:readonly unknown[],binding:PeriodCloseCostBinding,cutoverAware=false,cancellationAware=false){
 require(!cancellationAware||cutoverAware);
 require(args.length===8&&args[7]===binding.businessId&&customerUuid(binding.businessId));
 const result=parsePeriodCloseCostInventory(await query('SELECT crest_commands.'+(cancellationAware?'read_fictional_period_close_cost_inventory_v3':cutoverAware?'read_fictional_period_close_cost_inventory_v2':'read_fictional_period_close_cost_inventory')+'($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::bigint) AS result',[...args,binding.periodId,binding.generation]),binding);
 require(result.profile===(cancellationAware?'crest.period-close-cost-inventory.v3':cutoverAware?'crest.period-close-cost-inventory.v2':'crest.period-close-cost-inventory.v1'));return result;
}
