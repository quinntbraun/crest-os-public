import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {customerInstant,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {ownerExternalAliasBusinessSourceInventory} from './owner-external-alias-source-columns.ts';
import {parseOwnerExternalAliasBody,parseOwnerExternalAliasResult} from './owner-external-alias-contract.ts';
import {parseOwnerExternalEvidenceSnapshot} from './owner-external-evidence-workspace-contract.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';
type Capture=Pick<CurrentBusinessRows,'businessId'|'sources'|'recordCount'>&Readonly<{profile:string}>;
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_ALIAS_SOURCE_INTEGRITY_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function json(value:string|null|undefined){require(typeof value==='string');return parseRecoveryJson(value);}
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
// Reconstruct every original from portable source rows. No live database, current
// session or supplied receipt/proof is trusted as its own verification evidence.
export function prepareOwnerExternalAliasSourceProofs(capture:Capture){
 require(['crest.current-business-rows.v20','crest.owner-external-alias-business-candidate.v1'].includes(capture.profile)&&customerUuid(capture.businessId)&&capture.sources.length===215);
 const sources=new Map(capture.sources.map(source=>[source.source,source]));require(sources.size===215);let records=0;
 for(const descriptor of ownerExternalAliasBusinessSourceInventory){const source=sources.get(descriptor.source);require(source&&isDeepStrictEqual(source.columns,descriptor.columns));records+=source.rows.length;require(records<=100000);
  for(const row of source.rows)require((source.source==='crest.businesses'?row.id:row.business_id)===capture.businessId&&isDeepStrictEqual(Object.keys(row).sort(),[...source.columns].sort())&&Object.values(row).every(value=>value===null||typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value));
 }require(records===capture.recordCount);
 const rows=(name:string)=>{const source=sources.get(name);require(source);return source.rows;};
 function index(name:string,key='id'){const result=new Map<string,Row>();for(const row of rows(name)){const id=text(row,key);require(customerUuid(id)&&!result.has(id));result.set(id,row);}return result;}
 function get(map:Map<string,Row>,id:string|null|undefined){require(typeof id==='string');const row=map.get(id);require(row);return row;}
 const roots=index('crest.owner_external_envelopes'),revisions=index('crest.owner_external_evidence_revisions'),channels=index('crest.money_channel_versions'),operations=index('crest_private.operations','operation_id'),actions=index('crest.owner_external_alias_actions');
 const audits=rows('crest_private.audit_events'),groups=rows('crest.atomic_finance_groups'),snapshots=new Map<string,ReturnType<typeof parseOwnerExternalEvidenceSnapshot>>();
 function snapshot(id:string){const prior=snapshots.get(id);if(prior)return prior;const r=get(revisions,id),root=get(roots,r.envelope_id),v=get(channels,r.channel_version_id),op=get(operations,r.operation_id);
  const content=json(r.content);require(content!==null&&typeof content==='object'&&!Array.isArray(content));
  const expected={schemaVersion:1,businessId:capture.businessId,operationId:r.operation_id,envelopeId:root.id,revisionId:r.id,previousRevisionId:r.previous_revision_id,sequence:r.sequence,channelId:v.channel_id,channelVersionId:v.id,identity:{namespace:root.id_namespace,id:root.external_id},content};
  const reference={operationId:r.operation_id,recoveryEpoch:op.recovery_epoch,envelopeId:root.id,revisionId:r.id};
  const parsedContent=content as {allocations:{scope:string}[];providerStatus:string};require(Array.isArray(parsedContent.allocations));
  const value={reference,receipt:expected,channel:{channelId:v.channel_id,versionId:v.id,version:v.version,label:v.label,kind:v.kind,providerNamespace:v.provider_namespace,maskedSuffix:v.masked_suffix},unknownAllocationCount:parsedContent.allocations.filter(row=>row.scope==='unknown').length,reviewNeeded:parsedContent.providerStatus!=='confirmed'||parsedContent.allocations.some(row=>row.scope==='unknown')};
  const parsed=parseOwnerExternalEvidenceSnapshot(value,capture.businessId);require(v.ownership_scope==='mixed_personal'&&v.active==='true'&&typeof v.ownership_evidence==='string'&&v.ownership_evidence.length>0&&op.command_type==='finance.owner.external_evidence.save'&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===r.created_by&&op.created_by===r.created_by&&op.origin==='manual'&&op.import_row_id===null&&isDeepStrictEqual(json(op.result),expected));
  const body={reference,channelId:v.channel_id,channelVersion:v.version,identity:expected.identity,previousRevisionId:r.previous_revision_id,content};
  require(op.payload_hash===digest(['finance.owner.external_evidence.save',1,capture.businessId,r.created_by,op.recovery_epoch,body]));verifyRetainedFinancialSourceAudit(audits,op,'owner_external_evidence_revisions',text(r,'id'),'record',parsed.receipt.content.reason,expected);snapshots.set(id,parsed);return parsed;
 }
 function sourceProof(body:ReturnType<typeof parseOwnerExternalAliasBody>){const a=snapshot(body.aliasRevisionId),c=snapshot(body.canonicalRevisionId),av=get(channels,a.receipt.channelVersionId),cv=get(channels,c.receipt.channelVersionId),ac=a.receipt.content,cc=c.receipt.content;
  require(a.reference.envelopeId===body.aliasEnvelopeId&&c.reference.envelopeId===body.canonicalEnvelopeId&&isDeepStrictEqual([a.channel.channelId,a.channel.kind,a.channel.providerNamespace,a.channel.maskedSuffix],[c.channel.channelId,c.channel.kind,c.channel.providerNamespace,c.channel.maskedSuffix])&&isDeepStrictEqual([av.owner_actor_id,av.account_id,av.ownership_scope],[cv.owner_actor_id,cv.account_id,cv.ownership_scope])&&ac.externalOn===cc.externalOn&&ac.signedCents===cc.signedCents&&ac.providerStatus==='confirmed'&&cc.providerStatus==='confirmed'&&a.unknownAllocationCount===0&&c.unknownAllocationCount===0);
  const sum=(content:typeof ac,scope:string)=>content.allocations.filter(row=>row.scope===scope).reduce((n,row)=>n+BigInt(row.signedCents),0n).toString(),business=sum(ac,'business'),personal=sum(ac,'personal');require(business===sum(cc,'business')&&personal===sum(cc,'personal'));
  return {sourceSha256:digest([a,c]),externalOn:ac.externalOn,signedCents:ac.signedCents,businessCents:business,excludedPersonalCents:personal};
 }
 const ordered=[...actions.values()];for(const action of ordered)require(customerVersion(action.sequence)&&action.sequence!=='0');ordered.sort((a,b)=>BigInt(text(a,'sequence'))<BigInt(text(b,'sequence'))?-1:1);
 const verified=new Map<string,{row:Row;body:ReturnType<typeof parseOwnerExternalAliasBody>}>(),active=new Map<string,string>(),released=new Map<string,bigint>(),seenOperations=new Set<string>(),retiredIds=new Set<string>();let links=0,releases=0,retirements=0;
 for(const [index,row]of ordered.entries()){
  require(row.sequence===String(index+1)&&customerInstant(row.created_at)&&customerUuid(row.created_by)&&customerUuid(row.recovery_epoch));const op=get(operations,row.operation_id),body=parseOwnerExternalAliasBody(json(row.body));
  require(isDeepStrictEqual(json(row.body),body)&&isDeepStrictEqual([body.reference.operationId,body.reference.recoveryEpoch,body.reference.actionId,body.actionKind,body.aliasEnvelopeId,body.aliasRevisionId,body.canonicalEnvelopeId,body.canonicalRevisionId,body.targetLinkId],[row.operation_id,row.recovery_epoch,row.id,row.action_kind,row.alias_envelope_id,row.alias_revision_id,row.canonical_envelope_id,row.canonical_revision_id,row.target_link_id]));
  let proof:unknown;
  if(body.actionKind==='link'){require(!active.has(body.aliasEnvelopeId)&&!active.has(body.canonicalEnvelopeId)&&![...active.values()].some(id=>verified.get(id)!.body.canonicalEnvelopeId===body.aliasEnvelopeId));proof=sourceProof(body);active.set(body.aliasEnvelopeId,text(row,'id'));links++;}
  else{const target=verified.get(body.targetLinkId!);require(target&&target.body.actionKind==='link'&&active.get(body.aliasEnvelopeId)===target.row.id&&!released.has(body.targetLinkId!)&&isDeepStrictEqual([target.body.aliasEnvelopeId,target.body.aliasRevisionId,target.body.canonicalEnvelopeId,target.body.canonicalRevisionId],[body.aliasEnvelopeId,body.aliasRevisionId,body.canonicalEnvelopeId,body.canonicalRevisionId]));proof={};released.set(body.targetLinkId!,BigInt(row.sequence!));active.delete(body.aliasEnvelopeId);releases++;}
  const expected={schemaVersion:1,businessId:capture.businessId,actionId:row.id,actionKind:body.actionKind,sequence:row.sequence,operationId:row.operation_id,recoveryEpoch:row.recovery_epoch,aliasEnvelopeId:body.aliasEnvelopeId,aliasRevisionId:body.aliasRevisionId,canonicalEnvelopeId:body.canonicalEnvelopeId,canonicalRevisionId:body.canonicalRevisionId,targetLinkId:body.targetLinkId,body,proof};
  const command='finance.owner.external_alias.'+body.actionKind;require(op.command_type===command&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===row.created_by&&op.created_by===row.created_by&&op.origin==='manual'&&op.import_row_id===null&&op.recovery_epoch===row.recovery_epoch&&!seenOperations.has(text(op,'operation_id'))&&isDeepStrictEqual(json(op.result),expected)&&op.payload_hash===digest([command,1,capture.businessId,row.created_by,row.recovery_epoch,body])&&!groups.some(group=>group.operation_id===row.operation_id));
  require(parseOwnerExternalAliasResult({state:'committed',receipt:expected},capture.businessId,{...body.reference,actionKind:body.actionKind}).state==='committed');verifyRetainedFinancialSourceAudit(audits,op,'owner_external_alias_actions',text(row,'id'),body.actionKind==='link'?'record':'release',body.reason,expected);seenOperations.add(text(op,'operation_id'));verified.set(text(row,'id'),{row,body});
 }
 for(const op of operations.values())if(op.command_type==='finance.owner.external_alias.retire'){
  const raw=json(op.result);require(raw!==null&&typeof raw==='object'&&!Array.isArray(raw));const r=raw as Record<string,unknown>,result=parseOwnerExternalAliasResult({state:'retired',receipt:raw},capture.businessId,{operationId:op.operation_id,recoveryEpoch:r.originalEpoch,actionId:r.actionId,actionKind:r.originalKind});require(result.state==='retired');const receipt=result.receipt;
  require(op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&customerUuid(op.actor_id)&&op.created_by===op.actor_id&&op.origin==='manual'&&op.import_row_id===null&&op.recovery_epoch===receipt.reviewEpoch&&!seenOperations.has(text(op,'operation_id'))&&!actions.has(receipt.actionId)&&!retiredIds.has(receipt.actionId)&&![...actions.values()].some(row=>row.operation_id===op.operation_id)&&!groups.some(row=>row.operation_id===op.operation_id)&&op.payload_hash===digest(['finance.owner.external_alias.retire',1,capture.businessId,op.actor_id,receipt.reviewEpoch,receipt.originalEpoch,receipt.operationId,receipt.actionId,receipt.originalKind,receipt.reason]));
  const audit=verifyRetainedFinancialSourceAudit(audits,op,'owner_external_alias_actions',receipt.actionId,'retire',receipt.reason,receipt);require(audit.id===receipt.auditEventId);retiredIds.add(receipt.actionId);seenOperations.add(text(op,'operation_id'));retirements++;
 }
 for(const op of operations.values())if(op.command_type?.startsWith('finance.owner.external_alias.'))require(seenOperations.has(text(op,'operation_id')));
 for(const audit of audits)if(audit.entity_kind==='owner_external_alias_actions')require(seenOperations.has(text(audit,'operation_id')));
 const resolve=(envelopeId:string,revisionId:string,sequence:string,linkIds:readonly string[])=>{
  require(customerVersion(sequence)&&BigInt(sequence)<=BigInt(ordered.length)&&linkIds.length>0&&linkIds.length<=1000&&new Set(linkIds).size===linkIds.length);
  const watermark=BigInt(sequence),historical=[...verified.values()].filter(({row,body})=>body.actionKind==='link'&&BigInt(text(row,'sequence'))<=watermark&&(!released.has(text(row,'id'))||released.get(text(row,'id'))!>watermark));require(!historical.some(({body})=>body.aliasEnvelopeId===envelopeId));
  return Object.freeze(linkIds.map(id=>{const original=verified.get(id);require(original&&historical.includes(original)&&original.body.canonicalEnvelopeId===envelopeId&&original.body.canonicalRevisionId===revisionId);return Object.freeze({...snapshot(original.body.aliasRevisionId).receipt.identity});}));
 };
 return Object.freeze({resolve,snapshotAtRevision:snapshot,activeAliasEnvelopeIds:Object.freeze([...active.keys()]),verification:Object.freeze({profile:'crest.supplied-owner-external-alias-sources.v1' as const,actions:actions.size,links,releases,retirements,activeLinks:active.size,originalSourcePayloadAndAuditVerified:true as const,immutableTopologyReplayed:true as const,historicalAuthorizationVerified:false as const,externalCoverageVerified:false as const,completeBackup:false as const})});
}
