import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,customerInstant} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parseCloseWorkReviewReceipt,parseCloseWorkReviewOperation,closeWorkReviewBody} from './period-close-work-review-contract.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(v:unknown):asserts v{if(!v)throw Error('CLOSE_WORK_REVIEW_SOURCE_REQUIRED');}
function text(r:Row,k:string){require(typeof r[k]==='string');return r[k];}
const hash=(v:string)=>createHash('sha256').update(v,'utf8').digest('hex');
const digest=(v:unknown)=>hash(feeSourceJsonb(v));
function json(v:string|null|undefined){require(typeof v==='string');return parseRecoveryJson(v);}
export function verifyCloseWorkReviewSourceIntegrity(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>){
 require(customerUuid(capture.businessId));const sources=new Map(capture.sources.map(s=>[s.source,s.rows]));
 const rows=(name:string)=>{const r=sources.get(name);require(r);return r;};
 const operations=rows('crest_private.operations'),audits=rows('crest_private.audit_events'),periods=rows('crest.accounting_periods'),drafts=rows('crest.invoice_draft_revisions'),outcomes=rows('crest.work_scope_outcomes'),jobs=rows('crest.jobs'),invoices=rows('crest.invoices'),items=rows('crest.invoice_items'),groups=rows('crest.atomic_finance_groups'),locks=rows('crest.accounting_period_locks');
 const chains=new Map<string,ReturnType<typeof parseCloseWorkReviewReceipt>[]>(),seenAudits=new Set<string>(),seenOps=new Set<string>();let reviews=0,retirements=0;
 function audit(op:Row,receipt:unknown,action:string){
  const matches=audits.filter(a=>a.operation_id===op.operation_id);require(matches.length===1);const a=matches[0]!,delta={schemaVersion:1,before:null,after:receipt};
  require(a.business_id===capture.businessId&&a.actor_id===op.actor_id&&a.created_by===op.actor_id&&a.entity_kind==='operations'&&a.entity_id===op.id&&a.entity_version==='1'&&a.action===action&&typeof a.reason==='string'&&a.reason.trim().length>0&&a.origin==='manual'&&a.import_row_id===null&&customerUuid(a.id)&&!seenAudits.has(a.id)&&customerInstant(a.recorded_at)&&a.created_at===a.recorded_at&&a.recorded_at>=text(op,'created_at')&&a.recorded_at<=text(op,'committed_at')&&isDeepStrictEqual(json(a.delta),delta));
  const payload={schemaVersion:1,hashFormat:'pg17-jsonb-text-utf8-v1',id:a.id,businessId:a.business_id,operationId:a.operation_id,actorId:a.actor_id,createdBy:a.created_by,entityKind:a.entity_kind,entityId:a.entity_id,entityVersion:a.entity_version,action:a.action,reason:a.reason,delta,origin:a.origin,importRowId:a.import_row_id,databasePrincipal:a.database_principal,recordedAt:a.recorded_at,effectiveAt:a.effective_at};require(a.hash_input===a.payload&&hash(text(a,'hash_input'))===a.event_hash&&isDeepStrictEqual(json(a.payload),payload));seenAudits.add(a.id);return a;
 }
 for(const op of operations){
  if(op.command_type!=='finance.close_work_review.save'&&op.command_type!=='finance.close_work_review.retire')continue;
  require(op.business_id===capture.businessId&&customerUuid(op.id)&&customerUuid(op.operation_id)&&!seenOps.has(op.operation_id)&&customerUuid(op.actor_id)&&op.actor_id===op.created_by&&customerUuid(op.recovery_epoch)&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.origin==='manual'&&op.import_row_id===null&&customerInstant(op.created_at)&&customerInstant(op.committed_at)&&op.created_at<=op.committed_at&&!groups.some(g=>g.operation_id===op.operation_id)&&!locks.some(l=>l.operation_id===op.operation_id));seenOps.add(op.operation_id);
  const raw=json(op.result);require(raw&&typeof raw==='object'&&!Array.isArray(raw));const r=raw as Record<string,unknown>;
  if(op.command_type==='finance.close_work_review.retire'){
   require(Object.keys(r).length===10&&r.schemaVersion===1&&r.state==='retired'&&r.businessId===capture.businessId&&r.operationId===op.operation_id&&customerUuid(r.originalEpoch)&&r.reviewEpoch===op.recovery_epoch&&customerUuid(r.periodId)&&(r.itemKind==='pending_draft'||r.itemKind==='unbilled_work'||r.itemKind==='balance_account')&&customerUuid(r.itemId)&&customerUuid(r.auditEventId));const a=audit(op,raw,'retire');require(a.id===r.auditEventId&&op.payload_hash===digest(['finance.close_work_review.retire',1,capture.businessId,op.actor_id,raw,a.reason]));retirements++;continue;
  }
  const reference=parseCloseWorkReviewOperation({operationId:op.operation_id,recoveryEpoch:op.recovery_epoch,periodId:r.periodId,itemKind:r.itemKind,itemId:r.itemId}),receipt=parseCloseWorkReviewReceipt(raw,capture.businessId,reference),a=audit(op,raw,'review');require(receipt.auditEventId===a.id&&receipt.recordedBy===op.actor_id&&receipt.reason===a.reason&&receipt.recordedAt>=text(op,'created_at')&&receipt.recordedAt<=text(a,'recorded_at'));
  const period=periods.find(p=>p.id===receipt.periodId);require(period&&period.starts_on===receipt.startsOn&&period.through_on===receipt.throughOn&&period.time_zone===receipt.timeZone);
  const item=receipt.item;if('accountId'in item){const account=rows('crest.accounts').find(a=>a.id===item.accountId);require(account&&account.code===item.code&&account.account_type===item.accountType&&account.normal_side===item.normalSide&&account.control_kind===item.controlKind&&account.report_role===item.reportRole&&account.currency==='USD');}else{const job=jobs.find(j=>j.id===item.jobId);require(job&&job.customer_id===item.customerId);
  if('draftRevisionId'in item){const draft=drafts.find(d=>d.id===receipt.itemId);require(draft&&draft.draft_id===item.draftId&&draft.revision===item.revision&&draft.job_id===item.jobId&&draft.customer_id===item.customerId&&draft.created_at===item.createdAt&&draft.due_on===item.dueOn&&draft.state==='draft');const selected=text(draft,'selected_outcomes');require(/^\{(?:[a-f0-9-]{36}(?:,[a-f0-9-]{36})*)?\}$/.test(selected));require(isDeepStrictEqual(selected==='{}'?[]:selected.slice(1,-1).split(','),item.selectedOutcomeIds));}
  else{const outcome=outcomes.find(o=>o.id===receipt.itemId);require(outcome&&outcome.job_id===item.jobId&&outcome.outcome==='completed'&&outcome.completed_cents===item.completedCents&&outcome.scope_description===item.description&&job.completed_at===item.completedAt);if(item.laterInvoiceId!==null){const invoice=invoices.find(i=>i.id===item.laterInvoiceId);require(invoice&&invoice.issued_on===item.laterIssuedOn&&invoice.customer_id===item.customerId&&items.some(i=>i.invoice_id===invoice.id&&i.outcome_id===item.outcomeId));}}
  }
  const save={operation:reference,periodGeneration:receipt.periodGeneration,workflowSha256:receipt.workflowSha256,expectedPreviousOperationId:receipt.previousOperationId,decision:receipt.decision,reason:receipt.reason,evidence:receipt.evidence};require(op.payload_hash===digest(['finance.close_work_review.save',1,capture.businessId,op.actor_id,op.recovery_epoch,closeWorkReviewBody(save)]));
  const key=JSON.stringify([receipt.periodId,receipt.itemKind,receipt.itemId]),chain=chains.get(key)??[];chain.push(receipt);chains.set(key,chain);reviews++;
 }
 for(const chain of chains.values()){chain.sort((a,b)=>BigInt(a.reviewSequence)<BigInt(b.reviewSequence)?-1:1);for(let i=0;i<chain.length;i++)require(chain[i]!.reviewSequence===String(i+1)&&chain[i]!.previousOperationId===(i===0?null:chain[i-1]!.operationId));}
 for(const a of audits){const op=operations.find(o=>o.operation_id===a.operation_id);if(op?.command_type==='finance.close_work_review.save'||op?.command_type==='finance.close_work_review.retire')require(seenAudits.has(text(a,'id')));}
 return Object.freeze({reviews,reviewChains:chains.size,retirements,financialPostingAuthorized:false as const,lockAuthorized:false as const,completeExceptionInventory:false as const});
}
