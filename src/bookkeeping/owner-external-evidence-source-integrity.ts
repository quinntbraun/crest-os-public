import {ownerMixedFeeSourceInventory} from './owner-mixed-fee-source-columns.ts';
// Reconstruct retained evidence and audit ancestry; no real-world coverage claim.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,customerInstant,customerVersion,customerDate} from '../customer/customer-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {ownerExternalEvidenceBusinessSourceInventory} from './owner-external-evidence-source-columns.ts';
import {parseOwnerExternalEvidenceSave,parseOwnerExternalEvidenceResult,reviewOwnerExternalEvidence} from './owner-external-evidence-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';

type Capture=Pick<CurrentBusinessRows,'businessId'|'sources'>&Readonly<{profile:string}>;
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(v:unknown):asserts v{if(!v)throw Error('OWNER_EXTERNAL_EVIDENCE_SOURCE_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function json(value:string|null|undefined){require(typeof value==='string');return parseRecoveryJson(value);}
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
export function verifyOwnerExternalEvidenceSourceIntegrity(capture:Capture,options:Readonly<{allowMixedFees?:boolean}>={}){
 require((capture.profile==='crest.owner-external-evidence-business-candidate.v1'||capture.profile==='crest.current-business-rows.v16')&&customerUuid(capture.businessId)&&capture.sources.length===213);
 const sources=new Map(capture.sources.map(source=>[source.source,source]));require(sources.size===213);
 let records=0,allocationCount=0;
 for(const descriptor of ownerMixedFeeSourceInventory(ownerExternalEvidenceBusinessSourceInventory,options.allowMixedFees)){
  const source=sources.get(descriptor.source);require(source&&isDeepStrictEqual(source.columns,descriptor.columns));records+=source.rows.length;require(records<=100000);
  for(const row of source.rows)require((source.source==='crest.businesses'?row.id:row.business_id)===capture.businessId&&isDeepStrictEqual(Object.keys(row).sort(),[...source.columns].sort())&&Object.values(row).every(value=>value===null||typeof value==='string'));
 }
 const rows=(name:string)=>{const source=sources.get(name);require(source);return source.rows;};
 function index(name:string,key='id'){
  const result=new Map<string,Row>();for(const row of rows(name)){const id=text(row,key);require(customerUuid(id)&&!result.has(id));result.set(id,row);}return result;
 }
 const roots=index('crest.owner_external_envelopes'),revisions=index('crest.owner_external_evidence_revisions'),channels=index('crest.money_channel_versions'),operations=index('crest_private.operations','operation_id');
 const audits=rows('crest_private.audit_events'),groups=rows('crest.atomic_finance_groups'),chains=new Map<string,Row[]>(),seenOperations=new Set<string>(),identities=new Set<string>();
 let investigationItems=0,unconfirmedEnvelopes=0,retirements=0;
 for(const root of roots.values()){
  require(customerUuid(root.channel_id)&&customerUuid(root.operation_id)&&customerUuid(root.created_by)&&customerInstant(root.created_at));
  const key=JSON.stringify([root.channel_id,root.id_namespace,root.external_id]);require(!identities.has(key));identities.add(key);
 }
 for(const r of revisions.values()){
  const root=roots.get(text(r,'envelope_id')),v=channels.get(text(r,'channel_version_id')),op=operations.get(text(r,'operation_id'));
  require(root&&v&&op&&customerVersion(r.sequence)&&customerUuid(r.created_by)&&customerInstant(r.created_at));
  require(v.channel_id===root.channel_id&&v.ownership_scope==='mixed_personal'&&v.active==='true'&&typeof v.ownership_evidence==='string'&&v.ownership_evidence.length>0&&customerInstant(v.created_at)&&customerDate(v.effective_from)&&customerVersion(v.version));
  require(op.command_type==='finance.owner.external_evidence.save'&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===r.created_by&&op.created_by===r.created_by&&op.origin==='manual'&&op.import_row_id===null&&customerUuid(op.recovery_epoch)&&!seenOperations.has(text(op,'operation_id')));
  const input=parseOwnerExternalEvidenceSave({reference:{operationId:op.operation_id,recoveryEpoch:op.recovery_epoch,envelopeId:root.id,revisionId:r.id},channelId:v.channel_id,channelVersion:v.version,identity:{namespace:root.id_namespace,id:root.external_id},previousRevisionId:r.previous_revision_id,content:json(r.content)});
  require(isDeepStrictEqual(json(r.content),input.content)&&text(v,'effective_from')<=input.content.externalOn);
  // Retain the exact immutable channel version. Source timestamps cannot prove
  // historical visibility, and later channel edits cannot erase this evidence.
  const expected={schemaVersion:1,businessId:capture.businessId,operationId:r.operation_id,envelopeId:root.id,revisionId:r.id,previousRevisionId:r.previous_revision_id,sequence:r.sequence,channelId:v.channel_id,channelVersionId:v.id,identity:input.identity,content:input.content};
  const parsed=parseOwnerExternalEvidenceResult({state:'committed',receipt:json(op.result)},capture.businessId,input.reference);
  require(parsed.state==='committed'&&isDeepStrictEqual(parsed.receipt,expected)&&isDeepStrictEqual(json(op.result),expected)&&op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,op.recovery_epoch,input])&&!groups.some(group=>group.operation_id===op.operation_id));
  verifyRetainedFinancialSourceAudit(audits,op,'owner_external_evidence_revisions',text(r,'id'),'record',input.content.reason,expected);
  allocationCount+=input.content.allocations.length;require(allocationCount<=100000);seenOperations.add(text(op,'operation_id'));
  const chain=chains.get(text(root,'id'))??[];chain.push(r);chains.set(text(root,'id'),chain);
 }
 require(chains.size===roots.size);
 for(const[id,chain]of chains){
  chain.sort((a,b)=>BigInt(text(a,'sequence'))<BigInt(text(b,'sequence'))?-1:1);const root=roots.get(id)!;
  for(let i=0;i<chain.length;i++){
   const r=chain[i]!;require(r.sequence===String(i+1)&&r.previous_revision_id===(i===0?null:chain[i-1]!.id));
   if(i===0)require(root.operation_id===r.operation_id&&root.created_by===r.created_by);
   // Sequence and predecessor enforce ancestry even after a wall-clock setback.
  }
  const review=reviewOwnerExternalEvidence(json(chain.at(-1)!.content));investigationItems+=review.investigationIds.length;
  if(review.content.providerStatus!=='confirmed')unconfirmedEnvelopes++;
 }
 for(const op of operations.values())if(op.command_type==='finance.owner.external_evidence.retire'){
  const raw=json(op.result);require(raw&&typeof raw==='object'&&!Array.isArray(raw));const r=raw as Record<string,unknown>;
  const reference={operationId:r.operationId,recoveryEpoch:r.originalEpoch,envelopeId:r.envelopeId,revisionId:r.revisionId};
  const result=parseOwnerExternalEvidenceResult({state:'retired',receipt:raw},capture.businessId,reference as Parameters<typeof parseOwnerExternalEvidenceResult>[2]);
  require(result.state==='retired');const receipt=result.receipt;
  require(op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&customerUuid(op.actor_id)&&op.created_by===op.actor_id&&op.origin==='manual'&&op.import_row_id===null&&op.recovery_epoch===receipt.reviewEpoch&&receipt.originalEpoch===receipt.reviewEpoch&&!seenOperations.has(text(op,'operation_id'))&&!revisions.has(receipt.revisionId)&&![...revisions.values()].some(row=>row.operation_id===op.operation_id)&&![...roots.values()].some(row=>row.operation_id===op.operation_id)&&!groups.some(row=>row.operation_id===op.operation_id));
  require(op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,op.recovery_epoch,receipt.originalEpoch,receipt.operationId,receipt.envelopeId,receipt.revisionId,receipt.reason]));
  const audit=verifyRetainedFinancialSourceAudit(audits,op,'owner_external_evidence_revisions',receipt.revisionId,'retire',receipt.reason,receipt);require(audit.id===receipt.auditEventId);
  seenOperations.add(text(op,'operation_id'));retirements++;
 }
 for(const op of operations.values())if(op.command_type==='finance.owner.external_evidence.save'||op.command_type==='finance.owner.external_evidence.retire')require(seenOperations.has(text(op,'operation_id')));
 for(const audit of audits)if(audit.entity_kind==='owner_external_evidence_revisions')require(seenOperations.has(text(audit,'operation_id')));
 return Object.freeze({profile:'crest.supplied-owner-external-evidence-sources.v1' as const,envelopes:roots.size,revisions:revisions.size,retirements,allocationCount,investigationItems,unconfirmedEnvelopes,canonicalIdentityVerified:true as const,exactPartitionsVerified:true as const,revisionChainsVerified:true as const,originalReceiptsPayloadsAndAuditsVerified:true as const,financialPostingsAbsentVerified:true as const,historicalAuthorizationVerified:false as const,allocationMatchesVerified:false as const,externalCoverageVerified:false as const,assurance:'internal_consistency_only' as const,completeBackup:false as const});
}
