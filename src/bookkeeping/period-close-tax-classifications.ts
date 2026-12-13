import 'server-only';
import {createHash} from 'node:crypto';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parsePeriodCloseTaxClassificationsWire} from './period-close-tax-classifications-contract.ts';
export function parsePeriodCloseTaxClassifications(value:unknown,binding:Parameters<typeof parsePeriodCloseTaxClassificationsWire>[1]){const parsed=parsePeriodCloseTaxClassificationsWire(value,binding),{sourceSha256,...body}=value as Record<string,unknown>,text=feeSourceJsonb(body);if(Buffer.byteLength(text)>2097152||createHash('sha256').update(text).digest('hex')!==sourceSha256)throw Error('PERIOD_CLOSE_TAX_CLASSIFICATIONS_REQUIRED');return parsed;}
