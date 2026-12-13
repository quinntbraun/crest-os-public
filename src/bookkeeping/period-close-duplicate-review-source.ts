import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {parseReceiptRecord} from './expenses/receipt-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';
import {parseDuplicateReviewReference,parseDuplicateReviewOutcome,parseDuplicateReviewSave,duplicateReviewBody} from './period-close-duplicate-review-contract.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(v:unknown):asserts v{if(!v)throw Error('CLOSE_DUPLICATE_SOURCE_REQUIRED');}
function text(row:Row,key:string){const v=row[key];require(typeof v==='string');return v;}
const json=(row:Row,key:string)=>parseRecoveryJson(text(row,key)),digest=(v:unknown)=>createHash('sha256').update(feeSourceJsonb(v)).digest('hex');
export function verifyDuplicateReviewSources(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>){
 const rows=(name:string)=>{const source=capture.sources.find(row=>row.source===name);require(source);return source.rows;},operations=rows('crest_private.operations'),audits=rows('crest_private.audit_events'),periods=rows('crest.accounting_periods'),money=rows('crest.atomic_finance_groups'),locks=rows('crest.accounting_period_locks'),seen=new Set<string>(),chains=new Map<string,{sequence:string;operationId:string;previous:string|null}[]>();let reviews=0,retirements=0;
 for(const op of operations){if(op.command_type!=='finance.close_duplicate_review.save'&&op.command_type!=='finance.close_duplicate_review.retire')continue;
  const raw=json(op,'result');require(raw!==null&&typeof raw==='object'&&!Array.isArray(raw));const value=raw as Record<string,unknown>,reference=parseDuplicateReviewReference({operationId:op.operation_id,recoveryEpoch:op.command_type==='finance.close_duplicate_review.save'?op.recovery_epoch:value.originalEpoch,periodId:value.periodId,groupId:value.groupId}),outcome=parseDuplicateReviewOutcome({state:op.command_type==='finance.close_duplicate_review.save'?'committed':'retired',receipt:raw},capture.businessId,reference);
  require((outcome.state==='committed'||outcome.state==='retired')&&!seen.has(reference.operationId)&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===op.created_by&&op.origin==='manual'&&op.import_row_id===null&&!money.some(row=>row.operation_id===reference.operationId)&&!locks.some(row=>row.operation_id===reference.operationId));seen.add(reference.operationId);
  if(outcome.state==='committed'){const r=outcome.receipt,p=periods.find(row=>row.id===r.periodId);require(p&&r.recoveryEpoch===op.recovery_epoch&&r.actorId===op.actor_id&&isDeepStrictEqual(r.scope,{startsOn:p.starts_on,throughOn:p.through_on,timeZone:p.time_zone,openingBoundary:p.opening_boundary==='true'}));
   for(const m of r.group.members){const file=r.group.kind==='receipt_file',item=rows(file?'crest.expense_revisions':'crest.supplier_bill_draft_revisions').find(row=>row[file?'expense_id':'bill_id']===m.sourceId&&row.revision===m.revision);require(item&&item.business_id===capture.businessId);const payload=json(item,'payload');require(payload!==null&&typeof payload==='object'&&!Array.isArray(payload));const body=payload as Record<string,unknown>;
    require(m.operationId===item.operation_id&&m.on===(file?body.paidOn:body.incurredOn)&&m.amountCents===(file?body.amountCents:body.grossCents)&&m.description===(file?body.description:body.purpose));
    if(file){require(body.voided===false);for(const receiptId of m.receiptIds){const row=rows('crest.expense_receipt_revisions').find(row=>row.receipt_id===receiptId&&row.revision==='2');require(row&&row.business_id===capture.businessId&&row.expense_id===m.sourceId);const receipt=parseReceiptRecord({receiptVersion:row.revision,operationId:row.operation_id,actorId:row.actor_id,recordedAt:row.recorded_at,reservation:json(row,'reservation'),candidate:json(row,'candidate')},capture.businessId,receiptId);require(receipt.reservation.expenseId===m.sourceId&&receipt.reservation.expenseRevision===row.expense_revision&&receipt.candidate?.source.sha256===r.group.sourceSha256);}}
    else require(body.vendor===r.group.vendor&&body.documentReference===r.group.documentReference);
    if(m.posted)require(rows(file?'crest.posted_expenses':'crest.supplier_payables').some(row=>row[file?'expense_id':'bill_id']===m.sourceId&&row[file?'expense_revision':'bill_revision']===m.revision));
   }
   const save=parseDuplicateReviewSave({reference,periodGeneration:r.periodGeneration,projectionSourceSha256:r.projectionSourceSha256,expectedPreviousOperationId:r.previousOperationId,decision:r.decision,evidence:r.evidence,reason:r.reason});require(op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,op.recovery_epoch,duplicateReviewBody(save)]));const a=verifyRetainedFinancialSourceAudit(audits,op,'period_close_duplicate_reviews',reference.operationId,'review',r.reason,r);require(a.id===r.auditEventId);
   const key=JSON.stringify([r.periodId,r.groupId]),chain=chains.get(key)??[];chain.push({sequence:r.reviewSequence,operationId:r.operationId,previous:r.previousOperationId});chains.set(key,chain);reviews++;
  }else{const r=outcome.receipt;require(r.reviewEpoch===op.recovery_epoch&&op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,r.reviewEpoch,r.originalEpoch,r.operationId,r.periodId,r.groupId,r.reason]));const a=verifyRetainedFinancialSourceAudit(audits,op,'period_close_duplicate_reviews',reference.operationId,'retire',r.reason,r);require(a.id===r.auditEventId);retirements++;}
 }
 for(const chain of chains.values()){chain.sort((a,b)=>BigInt(a.sequence)<BigInt(b.sequence)?-1:1);for(const [index,row]of chain.entries())require(row.sequence===String(index+1)&&row.previous===(index===0?null:chain[index-1]!.operationId));}
 for(const op of operations)if(op.command_type?.startsWith('finance.close_duplicate_review.'))require(seen.has(text(op,'operation_id')));for(const a of audits)if(a.entity_kind==='period_close_duplicate_reviews')require(seen.has(text(a,'operation_id')));
 return Object.freeze({reviews,retirements,reviewChains:chains.size,originalGroupsSourcesPayloadsAndAuditsVerified:true as const,historicalAuthorizationVerified:false as const,historicalWholeProjectionReconstructed:false as const,completeDuplicateInventory:false as const,lockAuthorized:false as const});
}
