import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant,customerUuid} from '../customer/customer-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];type ObjectRow=Record<string,unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_WORKFLOW_HISTORY_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function object(value:unknown):ObjectRow{require(value&&typeof value==='object'&&!Array.isArray(value));return value as ObjectRow;}
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
function uuidArray(value:string){require(value.startsWith('{')&&value.endsWith('}'));const ids=value==='{}'?[]:value.slice(1,-1).split(',');require(ids.every(customerUuid));return ids;}
// Reconstruct the registered workflow collector at the recorded close boundary.
// Current mutable job heads and later invoices cannot replace historical facts.
export function verifyPeriodClosingWorkflowHistory(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>,snapshot:ObjectRow,closedAt:string,operations:ReadonlyMap<string,Row>){
 require(snapshot.businessId===capture.businessId&&customerInstant(closedAt)&&customerDate(snapshot.throughOn)&&typeof snapshot.timeZone==='string');const throughOn=snapshot.throughOn;
 const source=(name:string)=>{const s=capture.sources.find(s=>s.source===name);require(s);return s.rows;};
 function historical(row:Row){const op=operations.get(text(row,'operation_id'));require(op&&op.business_id===capture.businessId&&op.state==='committed'&&customerInstant(op.committed_at));return op.committed_at<=closedAt;}
 const calendar=new Intl.DateTimeFormat('en-US',{timeZone:snapshot.timeZone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'});
 function localDate(value:string){require(customerInstant(value));const parts=Object.fromEntries(calendar.formatToParts(new Date(value)).map(p=>[p.type,p.value]));return parts.year!.padStart(4,'0')+'-'+parts.month+'-'+parts.day;}
 const jobRows=new Map(source('crest.jobs').map(r=>[text(r,'id'),r])),states=new Map<string,Row>(),completions=new Map<string,Row>();
 for(const event of source('crest.job_events').filter(historical)){
  const id=text(event,'job_id'),prior=states.get(id);require(jobRows.has(id));if(!prior||BigInt(text(event,'sequence'))>BigInt(text(prior,'sequence')))states.set(id,event);
  const command=operations.get(text(event,'operation_id'))!.command_type;if(event.to_state==='completed'&&(command==='operations.job.complete'||command==='operations.job.work_end.correct')){const previous=completions.get(id);if(!previous||BigInt(text(event,'sequence'))>BigInt(text(previous,'sequence')))completions.set(id,event);}
 }
 function job(id:string){const row=jobRows.get(id),state=states.get(id);require(row&&state);const completion=state.to_state==='completed'?completions.get(id):null;require(state.to_state!=='completed'||completion);return {customerId:text(row,'customer_id'),completedAt:completion?text(completion,'effective_at'):null};}
 const invoices=new Map(source('crest.invoices').filter(historical).map(r=>[text(r,'id'),r])),issuedDrafts=new Set([...invoices.values()].map(r=>r.draft_id)),byOutcome=new Map<string,Row>();
 for(const item of source('crest.invoice_items').filter(historical)){const invoice=invoices.get(text(item,'invoice_id'));require(invoice);if(item.outcome_id===null)continue;const id=text(item,'outcome_id');require(!byOutcome.has(id));byOutcome.set(id,invoice);}
 const draftHeads=new Map<string,Row>();for(const row of source('crest.invoice_draft_revisions').filter(historical)){const id=text(row,'draft_id'),prior=draftHeads.get(id);if(!prior||BigInt(text(row,'revision'))>BigInt(text(prior,'revision')))draftHeads.set(id,row);}
 const pendingDrafts=[...draftHeads.values()].filter(row=>{if(row.state!=='draft'||issuedDrafts.has(row.draft_id))return false;const completedAt=job(text(row,'job_id')).completedAt;return localDate(text(row,'created_at'))<=throughOn||completedAt!==null&&localDate(completedAt)<=throughOn;}).sort((a,b)=>compare(text(a,'draft_id'),text(b,'draft_id'))).map(row=>({draftRevisionId:text(row,'id'),draftId:text(row,'draft_id'),revision:text(row,'revision'),jobId:text(row,'job_id'),customerId:text(row,'customer_id'),createdAt:text(row,'created_at'),dueOn:row.due_on,selectedOutcomeIds:uuidArray(text(row,'selected_outcomes'))}));
 const draftsByOutcome=new Map<string,string[]>();for(const draft of pendingDrafts)for(const outcome of new Set(draft.selectedOutcomeIds)){const ids=draftsByOutcome.get(outcome)??[];ids.push(draft.draftId);draftsByOutcome.set(outcome,ids);}
 const unbilledWork=source('crest.work_scope_outcomes').filter(row=>row.outcome==='completed'&&historical(row)).filter(row=>{const completedAt=job(text(row,'job_id')).completedAt,invoice=byOutcome.get(text(row,'id'));return completedAt!==null&&localDate(completedAt)<=throughOn&&(!invoice||text(invoice,'issued_on')>throughOn);}).sort((a,b)=>compare(text(a,'id'),text(b,'id'))).map(row=>{const id=text(row,'id'),j=job(text(row,'job_id')),invoice=byOutcome.get(id);return {outcomeId:id,jobId:text(row,'job_id'),customerId:j.customerId,completedAt:j.completedAt,completedOn:localDate(j.completedAt!),completedCents:text(row,'completed_cents'),description:text(row,'scope_description'),laterInvoiceId:invoice?.id??null,laterIssuedOn:invoice?.issued_on??null,pendingDraftIds:draftsByOutcome.get(id)??[]};});
 const workflow=object(object(snapshot.components).workflow);require(isDeepStrictEqual(workflow.pendingDrafts,pendingDrafts)&&isDeepStrictEqual(workflow.unbilledWork,unbilledWork));
 return Object.freeze({historicalJobHeads:states.size,pendingDrafts:pendingDrafts.length,unbilledWork:unbilledWork.length,historicalInvoices:invoices.size,retainedWorkflowMembershipVerified:true as const,externalWorkCompletenessVerified:false as const});
}
