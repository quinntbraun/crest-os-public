import 'server-only';
import {createHash} from 'node:crypto';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parsePeriodCloseOwnerOwnershipWire} from './period-close-owner-ownership-contract.ts';
export function parsePeriodCloseOwnerOwnership(value:unknown,binding:Parameters<typeof parsePeriodCloseOwnerOwnershipWire>[1]){const result=parsePeriodCloseOwnerOwnershipWire(value,binding),{sourceSha256,...body}=value as Record<string,unknown>;if(createHash('sha256').update(feeSourceJsonb(body)).digest('hex')!==sourceSha256)throw Error('PERIOD_CLOSE_OWNERSHIP_REVIEW_REQUIRED');return result;}
