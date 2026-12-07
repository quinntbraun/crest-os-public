import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';
import {parseCloseCostReviewReference,parseCloseCostReviewOutcome,parseCloseCostReviewSave,closeCostReviewBody} from './period-close-cost-review-contract.ts';

type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('CLOSE_COST_SOURCE_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
const json=(row:Row,key:string)=>parseRecoveryJson(text(row,key));
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
export function verifyCloseCostReviewSources(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>){
 const rows=(name:string)=>{const source=capture.sources.find(item=>item.source===name);require(source);return source.rows;};
 const operations=rows('crest_private.operations'),audits=rows('crest_private.audit_events'),periods=rows('crest.accounting_periods'),groups=rows('crest.atomic_finance_groups'),locks=rows('crest.accounting_period_locks'),seen=new Set<string>(),chains=new Map<string,{sequence:string;operationId:string;previous:string|null}[]>();let reviews=0,retirements=0;
 for(const op of operations){
  if(op.command_type!=='finance.close_cost_review.save'&&op.command_type!=='finance.close_cost_review.retire')continue;
  const raw=json(op,'result');require(raw!==null&&typeof raw==='object'&&!Array.isArray(raw));const value=raw as Record<string,unknown>,reference=parseCloseCostReviewReference({operationId:op.operation_id,recoveryEpoch:op.command_type==='finance.close_cost_review.save'?op.recovery_epoch:value.originalEpoch,periodId:value.periodId,itemKind:value.itemKind,itemId:value.itemId}),outcome=parseCloseCostReviewOutcome({state:op.command_type==='finance.close_cost_review.save'?'committed':'retired',receipt:raw},capture.businessId,reference);
  require((outcome.state==='committed'||outcome.state==='retired')&&!seen.has(reference.operationId)&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===op.created_by&&op.origin==='manual'&&op.import_row_id===null&&!groups.some(row=>row.operation_id===reference.operationId)&&!locks.some(row=>row.operation_id===reference.operationId));seen.add(reference.operationId);
  if(outcome.state==='committed'){
   const r=outcome.receipt,p=periods.find(row=>row.id===r.periodId);require(p&&r.recoveryEpoch===op.recovery_epoch&&r.actorId===op.actor_id&&isDeepStrictEqual(r.scope,{startsOn:p.starts_on,throughOn:p.through_on,timeZone:p.time_zone,openingBoundary:p.opening_boundary==='true'}));
   const expense=r.itemKind==='expense_draft',item=rows(expense?'crest.expense_revisions':'crest.supplier_bill_draft_revisions').find(row=>row[expense?'expense_id':'bill_id']===r.itemId&&row.revision===r.item.revision);require(item);
   require(isDeepStrictEqual(r.item,{businessId:item.business_id,[expense?'expenseId':'billId']:r.itemId,revision:item.revision,operationId:item.operation_id,actorId:item.actor_id,recordedAt:item.recorded_at,payload:json(item,'payload')}));
   const save=parseCloseCostReviewSave({reference,periodGeneration:r.periodGeneration,sourceSha256:r.sourceSha256,expectedPreviousOperationId:r.previousOperationId,decision:r.decision,evidence:r.evidence,reason:r.reason});require(op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,op.recovery_epoch,closeCostReviewBody(save)]));
   const a=verifyRetainedFinancialSourceAudit(audits,op,'period_close_cost_reviews',reference.operationId,'review',r.reason,r);require(a.id===r.auditEventId);
   const key=JSON.stringify([r.periodId,r.itemKind,r.itemId]),chain=chains.get(key)??[];chain.push({sequence:r.reviewSequence,operationId:r.operationId,previous:r.previousOperationId});chains.set(key,chain);reviews++;
  }else{
   const r=outcome.receipt;require(r.reviewEpoch===op.recovery_epoch&&op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,r.reviewEpoch,r.originalEpoch,r.operationId,r.periodId,r.itemKind,r.itemId,r.reason]));
   const a=verifyRetainedFinancialSourceAudit(audits,op,'period_close_cost_reviews',reference.operationId,'retire',r.reason,r);require(a.id===r.auditEventId);retirements++;
  }
 }
 for(const chain of chains.values()){chain.sort((a,b)=>BigInt(a.sequence)<BigInt(b.sequence)?-1:1);for(const [i,row]of chain.entries())require(row.sequence===String(i+1)&&row.previous===(i===0?null:chain[i-1]!.operationId));}
 for(const op of operations)if(op.command_type?.startsWith('finance.close_cost_review.'))require(seen.has(text(op,'operation_id')));
 for(const a of audits)if(a.entity_kind==='period_close_cost_reviews')require(seen.has(text(a,'operation_id')));
 return Object.freeze({reviews,retirements,reviewChains:chains.size,originalItemsPayloadsAndAuditsVerified:true as const,historicalAuthorizationVerified:false as const,completeExceptionInventory:false as const,lockAuthorized:false as const});
}
