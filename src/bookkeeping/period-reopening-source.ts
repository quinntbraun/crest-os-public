import {verifyDocumentDuplicateReviewSources} from './period-close-document-review-source.ts';
import {verifyDuplicateReviewSources} from './period-close-duplicate-review-source.ts';
import {verifySupplierCancellationSources} from './expenses/supplier-draft-cancellation-source.ts';
import 'server-only';
import {verifyCloseCostReviewSources} from './period-close-cost-review-source.ts';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerInstant,customerUuid} from '../customer/customer-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';
import {verifyCustodyInitialReviewCandidateSource} from './owner-custody-initial-review-source.ts';
import {parsePeriodReopeningResult} from './period-reopening-command.ts';
import {parsePeriodReopeningReference} from './period-reopening-contract.ts';
import {parseStatementMatchDraftReceipt} from './statement-match-draft-contract.ts';
import {periodReopeningSource} from './period-reopening-source-columns.ts';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';

type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_REOPEN_SOURCE_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
const json=(row:Row,key:string)=>parseRecoveryJson(text(row,key));
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
function draftReceipt(row:Row,business:string){
 require(row.schema_version==='1'||row.schema_version==='2');
 return parseStatementMatchDraftReceipt({schemaVersion:Number(row.schema_version),businessId:row.business_id,statementId:row.statement_id,revision:row.revision,operationId:row.operation_id,recordedBy:row.recorded_by,recordedAt:row.recorded_at,state:'draft',reason:row.reason,allocations:json(row,'allocations'),movementFromOn:row.movement_from_on},business,text(row,'statement_id'),true);
}
function verifyDraftAudit(audits:readonly Row[],op:Row,before:ReturnType<typeof draftReceipt>,after:ReturnType<typeof draftReceipt>,auditId:string){
 const matches=audits.filter(row=>row.operation_id===op.operation_id);require(matches.length===1);const a=matches[0]!,delta={schemaVersion:1,before,after};
 require(a.id===auditId&&a.business_id===after.businessId&&a.actor_id===after.recordedBy&&a.created_by===after.recordedBy&&a.entity_kind==='statement_match_draft_revisions'&&a.entity_id===after.statementId&&a.entity_version===after.revision&&a.action==='review'&&a.reason===after.reason&&a.origin==='manual'&&a.import_row_id===null&&customerInstant(a.recorded_at)&&a.created_at===a.recorded_at&&isDeepStrictEqual(json(a,'delta'),delta));
 const payload={schemaVersion:1,hashFormat:'pg17-jsonb-text-utf8-v1',id:a.id,businessId:a.business_id,operationId:a.operation_id,actorId:a.actor_id,createdBy:a.created_by,entityKind:a.entity_kind,entityId:a.entity_id,entityVersion:a.entity_version,action:a.action,reason:a.reason,delta,origin:a.origin,importRowId:a.import_row_id,databasePrincipal:a.database_principal,recordedAt:a.recorded_at,effectiveAt:a.effective_at};
 require(a.payload===a.hash_input&&a.hash_input===feeSourceJsonb(payload)&&a.event_hash===digest(payload)&&isDeepStrictEqual(json(a,'payload'),payload));
}

export function verifyPeriodReopeningCandidateSource(capture:CurrentBusinessRows){
 require(capture.profile==='crest.period-reopening-business-candidate.v1'&&capture.sources.length===218&&customerUuid(capture.businessId));
 const added=capture.sources.find(source=>source.source===periodReopeningSource.source);require(added&&isDeepStrictEqual(added.columns,periodReopeningSource.columns)&&isDeepStrictEqual(added.primaryKey,['id']));
 const types=['uuid','uuid','uuid','bigint','bigint','uuid','uuid','jsonb','text','jsonb','jsonb','jsonb','jsonb','text','uuid','uuid','uuid','timestamp with time zone'];
 require(isDeepStrictEqual(added.types,Object.fromEntries(added.columns.map((column,index)=>[column,types[index]]))));
 const sources=capture.sources.filter(source=>source!==added),baseline={...capture,profile:'crest.owner-custody-initial-review-business-candidate.v1' as const,sources,recordCount:sources.reduce((sum,source)=>sum+source.rows.length,0)};
 const prior=verifyCustodyInitialReviewCandidateSource(baseline),costReviews=verifyCloseCostReviewSources(capture),duplicateReviews=verifyDuplicateReviewSources(capture),documentReviews=verifyDocumentDuplicateReviewSources(capture),supplierCancellations=verifySupplierCancellationSources(capture);require(capture.recordCount===baseline.recordCount+added.rows.length);
 const rows=(name:string)=>{const source=sources.find(item=>item.source===name);require(source);return source.rows;};
 const index=(name:string,key:string)=>new Map(rows(name).map(row=>[text(row,key),row]));
 const operations=index('crest_private.operations','operation_id'),locks=index('crest.accounting_period_locks','id'),periods=index('crest.accounting_periods','id'),statements=index('crest.statement_imports','id'),reconciliations=index('crest.statement_reconciliations','id'),audits=rows('crest_private.audit_events'),groups=rows('crest.atomic_finance_groups');
 const drafts=new Map(rows('crest.statement_match_draft_revisions').map(row=>[JSON.stringify([row.statement_id,row.revision]),row]));
 const seen=new Set<string>(),reopenings=new Set<string>(),retiredIds=new Set<string>(),childOperations=new Set<string>();let copies=0,retirements=0;
 for(const row of added.rows){
  require(isDeepStrictEqual(Object.keys(row).sort(),[...added.columns].sort())&&Object.values(row).every(value=>value===null||typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value)&&row.business_id===capture.businessId&&customerUuid(row.id)&&!reopenings.has(row.id));
  const op=operations.get(text(row,'operation_id'));require(op&&!seen.has(text(op,'operation_id')));
  const reference=parsePeriodReopeningReference({operationId:row.operation_id,recoveryEpoch:row.recovery_epoch,reopeningId:row.id}),checked=parsePeriodReopeningResult({state:'committed',receipt:json(op,'result')},capture.businessId,reference);require(checked.state==='committed');const r=checked.receipt;
  require(row.period_id===r.periodId&&row.locked_generation===r.lockedGeneration&&row.reopened_generation===r.reopenedGeneration&&row.prior_lock_id===r.priorLock.lockId&&row.new_lock_id===r.newLockId&&row.prior_lock_sha256===r.priorLockSha256&&row.reason===r.reason&&row.created_by===r.actorId&&row.created_at===r.recordedAt&&isDeepStrictEqual(json(row,'prior_lock_snapshot'),r.priorLock)&&isDeepStrictEqual(json(row,'period_scope'),r.scope)&&isDeepStrictEqual(json(row,'reconciliation_heads'),r.reconciliationHeads)&&isDeepStrictEqual(json(row,'invalidated_reconciliations'),r.invalidatedReconciliations)&&isDeepStrictEqual(json(row,'draft_copies'),r.draftCopies));
  const p=periods.get(r.periodId),before=locks.get(r.priorLock.lockId),after=locks.get(r.newLockId);require(p&&before&&after&&isDeepStrictEqual(r.scope,{startsOn:p.starts_on,throughOn:p.through_on,timeZone:p.time_zone}));
  require(isDeepStrictEqual(r.priorLock,{schemaVersion:1,businessId:capture.businessId,lockId:before.id,periodId:before.period_id,generation:before.generation,previousGeneration:before.previous_generation,state:before.state,evidenceRef:before.evidence_ref,actorId:before.created_by,operationId:before.operation_id,recordedAt:before.created_at}));
  require(after.period_id===r.periodId&&after.generation===r.reopenedGeneration&&after.previous_generation===r.lockedGeneration&&after.state==='reopened'&&after.operation_id===r.operationId&&after.created_by===r.actorId&&after.evidence_ref==='crest.period-reopening.v1:'+r.reopeningId+':'+r.priorLockSha256);
  const heads=new Map(r.reconciliationHeads.map(head=>[head.accountId,BigInt(head.generation)]));
  for(const head of r.reconciliationHeads)require([...reconciliations.values()].some(rec=>rec.account_id===head.accountId&&rec.generation===head.generation));
  const eligible=[...reconciliations.values()].filter(rec=>heads.has(text(rec,'account_id'))&&BigInt(text(rec,'generation'))<=heads.get(text(rec,'account_id'))!),affected=new Set<string>();
  for(const rec of eligible){const s=statements.get(text(rec,'statement_id'));require(s);if(text(s,'starts_on')<=r.scope.throughOn&&text(s,'ends_on')>=r.scope.startsOn)affected.add(text(rec,'id'));}
  for(let changed=true;changed;){changed=false;for(const rec of eligible){const plan=json(rec,'plan');require(plan!==null&&typeof plan==='object'&&!Array.isArray(plan));const parent=(plan as Record<string,unknown>).previousReconciliationId;if(parent!==null&&parent!==undefined){require(customerUuid(parent));if(affected.has(parent)&&!affected.has(text(rec,'id'))){affected.add(text(rec,'id'));changed=true;}}}}
  const expected=[...affected].sort().map(id=>{const rec=reconciliations.get(id)!,plan=json(rec,'plan') as Record<string,unknown>;return {reconciliationId:id,statementId:rec.statement_id,generation:rec.generation,planSha256:plan.planSha256};});require(isDeepStrictEqual(r.invalidatedReconciliations,expected));
  for(const copy of r.draftCopies){
   require(!childOperations.has(copy.operationId));childOperations.add(copy.operationId);const previous=drafts.get(JSON.stringify([copy.statementId,copy.priorRevision])),next=drafts.get(JSON.stringify([copy.statementId,copy.newRevision])),child=operations.get(copy.operationId);require(previous&&next&&child);
   const previousReceipt=draftReceipt(previous,capture.businessId),nextReceipt=draftReceipt(next,capture.businessId);
   require(next.previous_revision===copy.priorRevision&&isDeepStrictEqual(nextReceipt,copy.receipt)&&isDeepStrictEqual(previousReceipt.allocations,nextReceipt.allocations)&&previousReceipt.movementFromOn===nextReceipt.movementFromOn&&next.schema_version==='2');
   require(child.command_type==='finance.statement_match_draft.save'&&child.state==='committed'&&child.schema_version==='1'&&child.result_schema_version==='2'&&child.actor_id===r.actorId&&child.created_by===r.actorId&&child.recovery_epoch===r.recoveryEpoch&&child.origin==='manual'&&child.import_row_id===null&&isDeepStrictEqual(json(child,'result'),copy.receipt)&&child.payload_hash===digest([child.command_type,2,capture.businessId,r.actorId,r.recoveryEpoch,copy.statementId,copy.priorRevision,nextReceipt.allocations,nextReceipt.reason,nextReceipt.movementFromOn]));
   verifyDraftAudit(audits,child,previousReceipt,nextReceipt,text(next,'audit_id'));copies++;
  }
  const body={reference,periodId:r.periodId,expectedGeneration:r.lockedGeneration,reason:r.reason};
  require(op.command_type==='finance.period.reopen'&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===r.actorId&&op.created_by===r.actorId&&op.recovery_epoch===r.recoveryEpoch&&op.origin==='manual'&&op.import_row_id===null&&op.payload_hash===digest([op.command_type,1,capture.businessId,r.actorId,r.recoveryEpoch,body])&&!groups.some(group=>group.operation_id===op.operation_id));
  verifyRetainedFinancialSourceAudit(audits,op,'accounting_period_reopenings',r.reopeningId,'reopen',r.reason,r);seen.add(r.operationId);reopenings.add(r.reopeningId);
 }
 for(const op of operations.values())if(op.command_type==='finance.period.reopen.retire'){
  const value=json(op,'result');require(value!==null&&typeof value==='object'&&!Array.isArray(value));const raw=value as Record<string,unknown>,reference=parsePeriodReopeningReference({operationId:op.operation_id,recoveryEpoch:raw.originalEpoch,reopeningId:raw.reopeningId}),checked=parsePeriodReopeningResult({state:'retired',receipt:value},capture.businessId,reference);require(checked.state==='retired');const r=checked.receipt;
  require(!seen.has(r.operationId)&&!reopenings.has(r.reopeningId)&&!retiredIds.has(r.reopeningId)&&![...locks.values()].some(lock=>lock.operation_id===r.operationId)&&!groups.some(group=>group.operation_id===r.operationId)&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===op.created_by&&op.origin==='manual'&&op.import_row_id===null&&op.recovery_epoch===r.reviewEpoch&&op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,r.reviewEpoch,r.originalEpoch,r.operationId,r.reopeningId,r.reason]));
  const audit=verifyRetainedFinancialSourceAudit(audits,op,'accounting_period_reopenings',r.reopeningId,'retire',r.reason,r);require(audit.id===r.auditEventId);seen.add(r.operationId);retiredIds.add(r.reopeningId);retirements++;
 }
 for(const op of operations.values())if(op.command_type?.startsWith('finance.period.reopen'))require(seen.has(text(op,'operation_id')));
 for(const audit of audits)if(audit.entity_kind==='accounting_period_reopenings')require(seen.has(text(audit,'operation_id')));
 return Object.freeze({profile:'crest.supplied-period-reopening-records.v1' as const,reopenings:reopenings.size,retirements,draftCopies:copies,priorInitialReviews:prior.reviews,costReviews,duplicateReviews,documentReviews,supplierCancellations,all218DeclaredBusinessSourcesRetained:true as const,originalLockDraftPayloadAndAuditVerified:true as const,normalRecoveryAdmission:false as const,historicalAuthorizationVerified:false as const,completeBackup:false as const,realUseReady:false as const});
}
export async function capturePeriodReopeningCandidateSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void){const envelope=await captureHeldOwnerCandidateSource('reopenings',businessId,query,check);verifyPeriodReopeningCandidateSource(envelope.forRecoveryTools());return envelope;}
export function formatPeriodReopeningCandidateSource(envelope:Awaited<ReturnType<typeof capturePeriodReopeningCandidateSource>>,appReleaseId:string){verifyPeriodReopeningCandidateSource(envelope.forRecoveryTools());return formatHeldOwnerCandidateSource('reopenings',envelope,appReleaseId);}
