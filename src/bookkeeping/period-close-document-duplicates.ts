import 'server-only';
import {createHash} from 'node:crypto';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parsePeriodCloseDocumentDuplicatesWire} from './period-close-document-duplicates-contract.ts';
export function parsePeriodCloseDocumentDuplicates(value:unknown,costs:Parameters<typeof parsePeriodCloseDocumentDuplicatesWire>[1],duplicates:Parameters<typeof parsePeriodCloseDocumentDuplicatesWire>[2]){
 const parsed=parsePeriodCloseDocumentDuplicatesWire(value,costs,duplicates),{sourceSha256,...body}=value as Record<string,unknown>;
 if(createHash('sha256').update(feeSourceJsonb(body)).digest('hex')!==sourceSha256)throw Error('CLOSE_DOCUMENT_DUPLICATES_REQUIRED');return parsed;
}
