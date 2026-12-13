// HELD collector acceptance after the registered145 HTTP/export checks.
// Every work/draft/invoice transition uses restricted business commands.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {confirmedBookingRequest} from '../fixtures/confirmed-booking.ts';
import {command} from './invoice-outstanding-fixture.mjs';
import {parsePeriodCloseWorkflowInventory} from '../../src/bookkeeping/period-close-workflow-contract.ts';
import {readPeriodCloseWorkspace} from '../../src/bookkeeping/period-close-workspace.ts';
async function transaction(client,work){await client.query('BEGIN');try{const value=await work();await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exercisePeriodCloseWorkflowInventory({sandbox,admin,web,finance,owner,serviceId}){
 const auth=()=>[...owner.auth(),owner.epoch],mutate=()=>[...auth(),randomUUID()],run=(name,args)=>transaction(finance,()=>command(finance,name,args));
 const today=(await admin.query("SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date::text AS date")).rows[0].date;
 let setup=await run('read_fictional_invoice_setup',[...owner.auth(),today]);if(!setup.period){await run('configure_fictional_invoice_setup',[...mutate(),{kind:'accounting_period',startsOn:today.slice(0,8)+'01',reason:'Synthetic current-month close inventory'}]);setup=await run('read_fictional_invoice_setup',[...owner.auth(),today]);}
 await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/20270406180000_period_close_workflow_inventory.sql',import.meta.url),'utf8'));
 const args=[...owner.auth(),setup.period.id,setup.period.generation],read=()=>run('read_fictional_period_close_workflow_inventory',args);
 const empty=await read();assert.equal(empty.workflowInventoryComplete,true);assert.equal(empty.completeExceptionInventory,false);assert.deepEqual(empty.pendingDrafts,[]);assert.deepEqual(empty.unbilledWork,[]);
 await assert.rejects(run('read_fictional_period_close_workflow_inventory',[...owner.auth(),setup.period.id,'2']),{code:'40001'});
 await assert.rejects(run('read_fictional_period_close_workflow_inventory',[...owner.auth(),randomUUID(),'0']),{code:'42501'});
 await assert.rejects(transaction(web,()=>command(web,'read_fictional_period_close_workflow_inventory',args)),{code:'42501'});
 const booking=confirmedBookingRequest(owner),mode=(await admin.query('SELECT max(sequence)::text AS sequence FROM crest.fulfillment_mode_versions WHERE business_id=$1',[owner.business])).rows[0];booking.expectedModeSequence=mode.sequence??'0';
 await transaction(web,()=>command(web,'book_job',[...owner.auth(),owner.epoch,booking.operationId,1,booking.jobId,booking.expectedModeSequence,booking.payload]));
 const arrived=(await transaction(web,()=>command(web,'change_field_session',[...mutate(),1,booking.jobId,'1',{action:'direct_arrive',reason:'Synthetic close-inventory arrival'}]))).receipt;
 const {assignments}=await command(web,'read_job_completion_context',[...owner.auth(),booking.jobId]);
 const scope=assignments.map(row=>({assignedPartId:row.assignedPartId,expectedPlanId:row.planId,expectedPlanSequence:row.planSequence,pieces:[{partitionId:row.partitionId,outcome:'completed',scopeDescription:row.scopeDescription,grossInclusiveCents:row.grossInclusiveCents,discountInclusiveCents:row.discountInclusiveCents,amountCents:row.amountCents,reason:null}]}));
 await transaction(web,()=>command(web,'complete_job',[...mutate(),1,booking.jobId,arrived.jobVersion,{scope,reason:'Synthetic completed work for month-close review',walkthrough:{state:'done',reason:null},review:{reviewUrl:null,skipReason:null,additionalRequestReason:null,expectedDuplicateRequestIds:[],expectedCustomerVersion:'1',contactReviewReason:null}}]));
 const {lines}=await command(finance,'read_invoice_preparation',[...owner.auth(),booking.jobId]),outcomes=lines.map(row=>row.outcomeId);
 const unbilled=await read();assert.equal(unbilled.unbilledWork.length,lines.length);assert.deepEqual(unbilled.unbilledWork.map(row=>row.outcomeId).sort(),[...outcomes].sort());assert(unbilled.unbilledWork.every(row=>row.completedOn<=setup.period.throughOn&&row.laterInvoiceId===null));
 const draft=randomUUID(),emptyDraft=randomUUID();await run('save_invoice_draft',[...mutate(),draft,'0',booking.jobId,null,outcomes,null]);await run('save_invoice_draft',[...mutate(),emptyDraft,'0',booking.jobId,null,[],null]);
 const both=await read();assert.equal(both.pendingDrafts.length,2);assert(both.unbilledWork.every(row=>row.pendingDraftIds.includes(draft)));assert.equal(both.unbilledWork.length,unbilled.unbilledWork.length);
 const binding={businessId:owner.business,periodId:setup.period.id,generation:setup.period.generation,startsOn:setup.period.startsOn,throughOn:setup.period.throughOn,timeZone:setup.period.timeZone,state:setup.period.state};
 const parsed=parsePeriodCloseWorkflowInventory(both,binding);assert.equal(parsed.pendingDrafts.length,2);
 assert.throws(()=>parsePeriodCloseWorkflowInventory(both,{...binding,generation:'2'}));assert.throws(()=>parsePeriodCloseWorkflowInventory({...both,completeExceptionInventory:true},binding));
 const lostLink=structuredClone(both);lostLink.unbilledWork[0].pendingDraftIds=[];assert.throws(()=>parsePeriodCloseWorkflowInventory(lostLink,binding));
 const reviewed=await transaction(finance,()=>readPeriodCloseWorkspace(async(sql,values)=>(await finance.query(sql,values)).rows[0].result,owner.auth(),owner.business,today,{capture:(id,generation)=>command(finance,'read_fictional_period_close_workflow_inventory',[...owner.auth(),id,generation])}));
 assert.equal(reviewed.state,'period_in_progress');assert.equal(reviewed.workflow.pendingDrafts.length,2);assert.equal(reviewed.workflow.unbilledWork.length,outcomes.length);assert.equal(reviewed.completeBooks,false);assert.equal(reviewed.lockAuthorized,false);
 await run('save_invoice_draft',[...mutate(),emptyDraft,'1',booking.jobId,null,[],'Cancel synthetic unused draft']);const cancelled=await read();assert.deepEqual(cancelled.pendingDrafts.map(row=>row.draftId),[draft]);assert.equal(cancelled.unbilledWork.length,unbilled.unbilledWork.length);
 // Issue the selected scope normally. A cancelled unrelated draft cannot hide
 // unbilled work, but an invoice issued within this month consumes it exactly.
 await run('configure_fictional_invoice_setup',[...mutate(),{kind:'invoice_series',label:'CLOSE-INVENTORY',reason:'Synthetic close-inventory numbering'}]);
 for(const identity of [{code:'1100',accountType:'asset',normalSide:'debit',controlKind:'ar',reportRole:'ar'},{code:'4900',accountType:'contra_revenue',normalSide:'debit',controlKind:null,reportRole:'contra_revenue'},{code:'4000',accountType:'revenue',normalSide:'credit',controlKind:null,reportRole:'service_revenue'}]){
  const id=randomUUID();await run('save_finance_account',[...mutate(),1,id,'0',{identity,name:'Synthetic '+identity.reportRole,active:true,reason:null}]);await run('approve_fixed_finance_mapping',[...mutate(),identity.reportRole==='contra_revenue'?'discount':identity.reportRole,'0',id,'2026-01-01','Synthetic close inventory mapping']);
 }
 const district='Synthetic close inventory district';await run('approve_finance_tax_profile',[...mutate(),district,'service',serviceId,'0','2026-01-01','non_taxable',null,'Synthetic evidence','Synthetic close inventory review']);
 const jurisdictions=Object.fromEntries(outcomes.map(id=>[id,district])),{reviewDigest}=await command(finance,'prepare_reviewed_invoice_issue',[...owner.auth(),draft,'1',jurisdictions]);assert.equal(typeof reviewDigest,'string');await run('issue_reviewed_invoice',[...mutate(),draft,'1',jurisdictions,reviewDigest]);
 const issued=await read();assert.deepEqual(issued.pendingDrafts,[]);assert.deepEqual(issued.unbilledWork,[]);assert.notEqual(issued.sourceSha256,both.sourceSha256);assert.equal(issued.sourceSha256,empty.sourceSha256);assert.equal(issued.lockPerformed,false);assert.equal(issued.postingAuthorized,false);
 if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-workflow-inventory.json'),JSON.stringify({held:true,registered:false,actualRestrictedTransitions:true,completedOutcomes:outcomes.length,pendingDraftsObserved:both.pendingDrafts.length,cancelledDraftDidNotHideWork:true,issuedInMonthClearedWork:true,staleForeignAndWebRefused:true,completeExceptionInventory:false,lockPerformed:false},null,2)+'\n');
}
