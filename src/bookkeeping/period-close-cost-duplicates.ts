import 'server-only';
import {createHash} from 'node:crypto';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parsePeriodCloseCostDuplicatesWire} from './period-close-cost-duplicates-contract.ts';
export function parsePeriodCloseCostDuplicates(value:unknown,costs:Parameters<typeof parsePeriodCloseCostDuplicatesWire>[1]){
 const parsed=parsePeriodCloseCostDuplicatesWire(value,costs),{sourceSha256,...body}=value as Record<string,unknown>;
 if(createHash('sha256').update(feeSourceJsonb(body)).digest('hex')!==sourceSha256)throw Error('PERIOD_CLOSE_COST_DUPLICATES_REQUIRED');return parsed;
}
