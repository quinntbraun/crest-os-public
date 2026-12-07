import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {customerVersion} from '../customer/customer-contract.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(v:unknown):asserts v{if(!v)throw Error('CUSTODY_INTERVAL_SNAPSHOT_SOURCE_REQUIRED');}
function object(v:unknown){require(v!==null&&typeof v==='object'&&!Array.isArray(v));return v as Record<string,unknown>;}
// Call only after the immutable review operation, payload hash and exact audit
// have been checked. Per-envelope sequence is NOT a global commit watermark.
// Verify the saved membership against actual retained originals; do not infer
// historical absence/latest membership from a different envelope's sequence.
export function retainedCustodyEvidenceSet(recorded:readonly unknown[],revisions:readonly Row[],roots:ReadonlyMap<string,Row>,channelId:string,watermark:bigint){
 require(watermark>=0n&&revisions.every(row=>typeof row.id==='string'));const byId=new Map(revisions.map(row=>[row.id,row]));require(byId.size===revisions.length);const result=new Map<string,Row>();let previous='';
 for(const value of recorded){const saved=object(value);require(typeof saved.envelopeId==='string'&&saved.envelopeId>previous);previous=saved.envelopeId;const root=roots.get(saved.envelopeId),reference=object(object(saved.snapshot).reference);require(root&&root.channel_id===channelId&&reference.envelopeId===saved.envelopeId&&typeof reference.revisionId==='string');const revision=byId.get(reference.revisionId);require(revision&&revision.envelope_id===saved.envelopeId&&revision.operation_id===reference.operationId&&customerVersion(revision.sequence)&&BigInt(revision.sequence)<=watermark);result.set(saved.envelopeId,revision);}
 return result;
}
