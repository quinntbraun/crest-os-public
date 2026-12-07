import 'server-only';
import {createHash} from 'node:crypto';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parsePeriodCloseSuspenseInventoryWire} from './period-close-suspense-contract.ts';
export function parsePeriodCloseSuspenseInventory(value:unknown,binding:Parameters<typeof parsePeriodCloseSuspenseInventoryWire>[1]){
 const parsed=parsePeriodCloseSuspenseInventoryWire(value,binding),{sourceSha256,...body}=value as Record<string,unknown>;
 if(createHash('sha256').update(feeSourceJsonb(body)).digest('hex')!==sourceSha256)throw Error('PERIOD_CLOSE_SUSPENSE_REVIEW_REQUIRED');return parsed;
}
