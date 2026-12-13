import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseOwnerExternalEvidenceContent} from './owner-external-evidence-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';

type Row=Record<string,unknown>;
type Reference=Readonly<{revisionId:string;envelopeId:string;sequence:string;ordinal:string|null;entrySha256:string|null}>;
export type OwnerEvidenceOrderWatermark=Readonly<{baselineId:string;ordinal:string;sha256:string}>;
const sha=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EVIDENCE_ORDER_REQUIRED');}
// This verifies supplied order against supplied original revisions. Their existing
// operation/audit/channel verifiers and trusted capture remain independently required.
// It grants no historical authority to an original that lacks this watermark.
export function verifyOwnerExternalEvidenceOrder(value:unknown,businessId:string){
 require(customerUuid(businessId)&&exact(value,['profile','businessId','head','entries','revisions'])&&value.profile==='crest.owner-evidence-order-source.v1'&&value.businessId===businessId);
 const h=value.head;
 require(exact(h,['business_id','baseline_id','baseline_count','baseline_sha256','last_ordinal','last_sha256'])&&h.business_id===businessId&&customerUuid(h.baseline_id)&&customerVersion(h.baseline_count,true)&&customerVersion(h.last_ordinal,true)&&hash(h.baseline_sha256)&&hash(h.last_sha256));
 require(Array.isArray(value.entries)&&Array.isArray(value.revisions)&&value.entries.length===value.revisions.length&&value.entries.length<=20000);
 const revisions=new Map<string,Row>(),chainKeys=new Set<string>();
 for(const r of value.revisions){
  require(exact(r,['business_id','id','envelope_id','sequence','previous_revision_id','channel_version_id','operation_id','created_by','content'])&&r.business_id===businessId&&[r.id,r.envelope_id,r.channel_version_id,r.operation_id,r.created_by].every(customerUuid)&&customerVersion(r.sequence)&&!revisions.has(r.id as string)&&(r.sequence==='1'?r.previous_revision_id===null:customerUuid(r.previous_revision_id)));
  const chainKey=JSON.stringify([r.envelope_id,r.sequence]);require(!chainKeys.has(chainKey));chainKeys.add(chainKey);
  parseOwnerExternalEvidenceContent(r.content);revisions.set(r.id as string,r);
 }
 const entries=new Map<string,Row>();
 for(const e of value.entries){
  require(exact(e,['business_id','revision_id','ordinal','previous_sha256','revision_sha256','entry_sha256'])&&e.business_id===businessId&&customerUuid(e.revision_id)&&!entries.has(e.revision_id)&&hash(e.revision_sha256));
  require(e.ordinal===null?e.previous_sha256===null&&e.entry_sha256===null:customerVersion(e.ordinal)&&hash(e.previous_sha256)&&hash(e.entry_sha256));
  const r=revisions.get(e.revision_id);require(r&&e.revision_sha256===sha([r.business_id,r.id,r.envelope_id,r.sequence,r.previous_revision_id,r.channel_version_id,r.operation_id,r.created_by,r.content]));entries.set(e.revision_id,e);
 }
 for(const r of revisions.values()){
  if(r.previous_revision_id===null)continue;
  const p=revisions.get(r.previous_revision_id as string),e=entries.get(r.id as string)!,previous=entries.get(r.previous_revision_id as string);
  require(p&&previous&&p.envelope_id===r.envelope_id&&BigInt(p.sequence as string)+1n===BigInt(r.sequence as string));
  require(e.ordinal===null?previous.ordinal===null:previous.ordinal===null||BigInt(previous.ordinal as string)<BigInt(e.ordinal as string));
 }
 const baseline=[...entries.values()].filter(e=>e.ordinal===null).sort((a,b)=>(a.revision_id as string)<(b.revision_id as string)?-1:1);
 require(String(baseline.length)===h.baseline_count);
 let digest=sha(['crest.owner-evidence-baseline.v1',businessId,h.baseline_id]);
 for(const e of baseline)digest=sha([digest,e.revision_id,e.revision_sha256]);
 require(digest===h.baseline_sha256);
 const ordered=[...entries.values()].filter(e=>e.ordinal!==null).sort((a,b)=>BigInt(a.ordinal as string)<BigInt(b.ordinal as string)?-1:1);
 require(String(ordered.length)===h.last_ordinal);
 for(const [index,e] of ordered.entries()){
  require(e.ordinal===String(index+1)&&e.previous_sha256===digest);
  digest=sha(['crest.owner-evidence-order.v1',businessId,e.ordinal,e.revision_id,digest,e.revision_sha256]);require(e.entry_sha256===digest);
 }
 require(digest===h.last_sha256);
 const references:readonly Reference[]=Object.freeze([...entries.values()].map(e=>{const r=revisions.get(e.revision_id as string)!;return Object.freeze({revisionId:r.id as string,envelopeId:r.envelope_id as string,sequence:r.sequence as string,ordinal:e.ordinal as string|null,entrySha256:e.entry_sha256 as string|null});}));
 const baselineId=h.baseline_id,baselineSha=h.baseline_sha256,lastOrdinal=h.last_ordinal,lastSha=h.last_sha256;
 const watermark=Object.freeze({baselineId,ordinal:lastOrdinal,sha256:lastSha});
 return Object.freeze({businessId,baselineId,baselineCount:h.baseline_count,watermark,legacyHistoricalMembershipVerified:false as const,sourceCompletenessVerified:false as const,
  selectAt(at:OwnerEvidenceOrderWatermark){
   require(exact(at,['baselineId','ordinal','sha256'])&&at.baselineId===baselineId&&customerVersion(at.ordinal,true)&&BigInt(at.ordinal)<=BigInt(lastOrdinal)&&hash(at.sha256));
   require(at.sha256===(at.ordinal==='0'?baselineSha:references.find(e=>e.ordinal===at.ordinal)?.entrySha256));
   const selected=new Map<string,Reference>();
   for(const r of references){if(r.ordinal!==null&&BigInt(r.ordinal)>BigInt(at.ordinal))continue;const prior=selected.get(r.envelopeId);if(!prior||BigInt(prior.sequence)<BigInt(r.sequence))selected.set(r.envelopeId,r);}
   return Object.freeze({businessId,watermark:Object.freeze({...at}),heads:Object.freeze([...selected.values()].sort((a,b)=>a.envelopeId<b.envelopeId?-1:1)),retainedMembershipVerifiedSinceBaseline:true as const,legacyHistoricalMembershipVerified:false as const,sourceCompletenessVerified:false as const,closeAuthorized:false as const});
  }});
}
