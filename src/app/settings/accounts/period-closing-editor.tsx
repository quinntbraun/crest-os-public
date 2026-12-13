'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {AuthenticationError} from '../../../client/authentication';
import {financePendingInventory} from '../../../client/finance-pending-inventory';
import {createPendingPeriodClosingStore,pendingPeriodClosing,periodClosingPendingEvent} from '../../../client/pending-period-closing';
import type {PendingPeriodClosing} from '../../../client/pending-period-closing';
import {parsePeriodClosingBody} from '../../../bookkeeping/period-closing-contract';
import {periodCloseControlLabels} from '../../../bookkeeping/period-close-owner-workspace-contract';
import {value} from './opening-worksheet-fields';
import styles from './period-close-counts.module.css';

type Workspace=Extract<Awaited<ReturnType<typeof financeAccounts.periodCloseWorkspace>>,{state:'review'}>;
type Review=Extract<Awaited<ReturnType<typeof financeAccounts.reviewPeriodClosing>>,{state:'review'}>;
type Save=ReturnType<typeof parsePeriodClosingBody>;
type Outcome=Awaited<ReturnType<typeof financeAccounts.lookupPeriodClosing>>;
const store=()=>createPendingPeriodClosingStore(window.sessionStorage);
export function PeriodClosingEditor({context,review,onResolved,onAccessDenied}:{context:FinanceAccountContext;review:Workspace|null;onResolved:()=>void;onAccessDenied:()=>void}){
 const [pending,setPending]=useState<PendingPeriodClosing|null>(null),[problem,setProblem]=useState(false),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[inspection,setInspection]=useState<Review|null>(null),[draft,setDraft]=useState<Save|null>(null),[absent,setAbsent]=useState(false),[saved,setSaved]=useState<Extract<Outcome,{state:'committed'}>['receipt']|null>(null),[message,setMessage]=useState('');
 const active=useRef<AbortController|null>(null),status=useRef<HTMLParagraphElement>(null);
 const readPending=useCallback(()=>{try{setPending(store().read());setProblem(false);}catch{setProblem(true);setMessage('Your earlier closing reference needs review. Keep this tab before starting another request.');}},[]);
 const clear=useCallback(()=>{active.current?.abort();active.current=null;setBusy(false);setReady(false);setInspection(null);setDraft(null);setSaved(null);setPending(null);setAbsent(false);setMessage('Load a fresh closing review to continue.');},[]);
 useEffect(()=>{
  const visible=()=>{if(document.visibilityState==='hidden')clear();else{readPending();setReady(true);}},restore=(event:PageTransitionEvent)=>{if(event.persisted){clear();visible();}};
  const frame=requestAnimationFrame(visible);document.addEventListener('visibilitychange',visible);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',restore);window.addEventListener(periodClosingPendingEvent,readPending);
  return()=>{cancelAnimationFrame(frame);active.current?.abort();document.removeEventListener('visibilitychange',visible);window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',restore);window.removeEventListener(periodClosingPendingEvent,readPending);};
 },[clear,readPending]);
 function begin(){if(active.current||document.visibilityState==='hidden')return null;const controller=new AbortController();active.current=controller;setBusy(true);return controller;}
 function finish(controller:AbortController){if(active.current===controller){active.current=null;setBusy(false);status.current?.focus();}}
 function failed(error:unknown,note:string){if(error instanceof AuthenticationError){clear();onAccessDenied();}else setMessage(note);}
 async function fresh(controller:AbortController){const current=await financeAccounts.context(controller.signal);controller.signal.throwIfAborted();if(current.businessId!==context.businessId||!current.periodClosing168)throw Error('PERIOD_CLOSING_SCOPE_CHANGED');return current;}
 const canPrepare=ready&&!busy&&!problem&&!pending&&!saved&&review?.period.state==='open'&&!review.periodInProgress&&context.writeState==='ready'&&!!context.recoveryEpoch;
 async function load(){
  if(!canPrepare||!review)return;const controller=begin();if(!controller)return;
  try{const current=await fresh(controller);if(current.binding!==context.binding)throw Error('PERIOD_CLOSING_SCOPE_CHANGED');const result=await financeAccounts.reviewPeriodClosing(current,{requestedOn:review.period.startsOn,periodId:review.period.id,expectedGeneration:review.period.generation},null,controller.signal);controller.signal.throwIfAborted();setDraft(null);setInspection(result.state==='review'?result:null);setMessage(result.state==='review'?'Review the checks and identify the records you checked before preparing this close.':'The month changed. Reload it before continuing.');}
  catch(error){if(!controller.signal.aborted){setInspection(null);failed(error,'The closing review could not be loaded. Check access and reload the month.');}}finally{finish(controller);}
 }
 async function prepare(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!canPrepare||!inspection||!review)return;const form=new FormData(event.currentTarget);if(form.get('inventory')!=='on')return;
  const confirmation={schemaVersion:1,sourceSha256:inspection.sourceSha256,sourceInventoryConfirmed:true,evidence:{reference:value(form,'records'),sha256:inspection.sourceSha256},reason:value(form,'reason')};
  const controller=begin();if(!controller)return;
  try{
   const current=await fresh(controller);if(current.binding!==context.binding||current.recoveryEpoch!==context.recoveryEpoch||current.writeState!=='ready')throw Error('PERIOD_CLOSING_SCOPE_CHANGED');
   const result=await financeAccounts.reviewPeriodClosing(current,{requestedOn:review.period.startsOn,periodId:inspection.periodId,expectedGeneration:inspection.expectedGeneration},confirmation,controller.signal);controller.signal.throwIfAborted();
   if(result.state!=='review'){setInspection(null);setDraft(null);setMessage('Records changed during your review. Load a fresh closing review and check them again.');return;}
   setInspection(result);const plan=result.plan;if(!plan||plan.state!=='ready'){setDraft(null);setMessage('Resolve the remaining checks below before closing this month.');return;}
   setDraft(parsePeriodClosingBody({reference:{operationId:crypto.randomUUID(),closingId:crypto.randomUUID(),recoveryEpoch:current.recoveryEpoch},periodId:plan.periodId,expectedGeneration:plan.expectedGeneration,sourceSha256:result.sourceSha256,planSha256:plan.planSha256,confirmation}));setMessage('All required checks are ready. Review the closing details and confirm.');
  }catch(error){if(!controller.signal.aborted){setDraft(null);failed(error,'The closing could not be prepared. Check your notes and reload the review if records changed.');}}finally{finish(controller);}
 }
 async function apply(result:Outcome,entry:PendingPeriodClosing){
  store().require(entry);
  if(result.state==='committed'||result.state==='retired'){store().clear(entry);setPending(null);setAbsent(false);setDraft(null);setInspection(null);setSaved(result.state==='committed'?result.receipt:null);setMessage(result.state==='committed'?'Month closed. The original review and financial history are retained.':'The original closing attempt was cancelled. A delayed copy cannot close the month.');onResolved();}
  else{setAbsent(result.state==='absent');setMessage(result.state==='absent'?'No completed close was found. Check again, or explicitly cancel this original attempt.':result.state==='blocked'||result.state==='conflict'?'The month or its records changed. Check the original attempt before preparing another close.':'The original outcome needs further review. Its reference is kept.');}
 }
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!canPrepare||!draft||!review||new FormData(event.currentTarget).get('confirm')!=='on')return;const controller=begin();if(!controller)return;let submitted=false;
  try{const current=await fresh(controller);if(current.binding!==context.binding||current.recoveryEpoch!==draft.reference.recoveryEpoch||current.writeState!=='ready')throw Error('PERIOD_CLOSING_SCOPE_CHANGED');const inventory=financePendingInventory(window.sessionStorage);if(inventory.state!=='checked'||inventory.items.length!==0)throw Error('FINANCE_OTHER_PENDING');const entry=pendingPeriodClosing({schemaVersion:1,businessId:current.businessId,binding:current.binding,reference:draft.reference});store().write(entry);setPending(entry);submitted=true;const result=await financeAccounts.savePeriodClosing(current,review.period.startsOn,draft,controller.signal);controller.signal.throwIfAborted();await apply(result,entry);}
  catch(error){if(!controller.signal.aborted){setDraft(null);failed(error,error instanceof Error&&error.message==='FINANCE_OTHER_PENDING'?'Resolve the earlier financial request in Accounting before closing a month.':submitted?'The close could not be confirmed. Its original reference is kept. Check it before making another request.':'Access or the month changed. Load a fresh closing review.');}}finally{finish(controller);}
 }
 async function recover(event?:FormEvent<HTMLFormElement>){
  event?.preventDefault();if(!pending||pending.businessId!==context.businessId||busy)return;const form=event?new FormData(event.currentTarget):null;if(form&&(!absent||form.get('confirm-retire')!=='on'))return;const controller=begin();if(!controller)return;
  try{const entry=pending;store().require(entry);const current=await fresh(controller),result=form?await financeAccounts.retirePeriodClosing(current,entry.reference,value(form,'retire-reason'),controller.signal):await financeAccounts.lookupPeriodClosing(current,entry.reference,controller.signal);controller.signal.throwIfAborted();await apply(result,entry);}
  catch(error){if(!controller.signal.aborted)failed(error,'The original attempt could not be resolved. Keep this tab and check access before trying again.');}finally{finish(controller);}
 }
 if(!context.periodClosing168||(!pending&&!problem&&!saved&&review?.period.state!=='open'))return null;
 return <section className={styles.workReview} aria-labelledby="period-closing-heading" aria-busy={busy}>
  <header><div><p className={styles.eyebrow}>FINISH THE MONTH</p><h4 id="period-closing-heading">Close with confidence</h4><p>Keep a permanent record of your reviewed balances, statement reconciliations and disclosed outstanding work.</p></div></header>
  <p ref={status} tabIndex={-1} role="status" aria-label="Month closing status">{message}</p>
  {problem&&<p className={styles.warning}>Your retained request reference could not be read. Another closing stays blocked.</p>}
  {pending&&<aside className={styles.pending} aria-label="Unresolved month closing"><h5>Check your earlier closing</h5>{pending.businessId!==context.businessId?<p>Sign in to the original business to resolve this attempt.</p>:<><p>This tab keeps only the original request reference.</p><button type="button" disabled={busy} onClick={()=>void recover()}>{busy?'Checking…':'Check original closing'}</button>{absent&&<form className={styles.form} onSubmit={recover}><fieldset disabled={busy}><label>Reason for cancelling this attempt<textarea name="retire-reason" required maxLength={1000}/></label><label className={styles.confirm}><input type="checkbox" name="confirm-retire" required/>Cancel only this unresolved request.</label><button disabled={context.writeState!=='ready'} type="submit">Cancel unresolved closing</button></fieldset></form>}</>}</aside>}
  {saved&&ready&&<aside className={styles.latest}><strong>Closed {saved.scope.startsOn} — {saved.scope.throughOn}</strong><p>{saved.kind==='qualified'?'Closed with disclosed outstanding items':'Closed with no outstanding exceptions'} · {saved.reconciliationCount} statement reconciliations retained</p><p>{saved.reason}</p><p>Recorded {saved.recordedAt}</p></aside>}
  {ready&&review?.periodInProgress&&<p>This month can be closed after its final day has elapsed.</p>}
  {canPrepare&&!inspection&&<button type="button" className="secondary" onClick={()=>void load()}>Review closing</button>}
  {inspection&&ready&&!pending&&<div className={styles.reviewEditor}>
   <h5>{inspection.workspace.period.startsOn} — {inspection.workspace.period.throughOn}</h5><p>{inspection.workspace.period.timeZone}</p>
   <ul className={styles.checks} aria-label="Month closing checks">{inspection.workspace.checks.map(check=><li key={check.requirement}><span>{periodCloseControlLabels[check.requirement]}</span><span>{check.requirement==='source_inventory'?(inspection.plan?'Reviewed by you':'Your review needed'):check.state==='verified'?'Ready':'Needs attention'}</span></li>)}</ul>
   {inspection.review.basis.exceptions.length>0&&<details><summary>{inspection.review.basis.exceptions.length} outstanding items included in this review</summary><ul className={styles.workItems}>{inspection.review.basis.exceptions.map(item=><li key={item.id}><strong>{item.description}</strong><p>{item.evidence.reference}</p></li>)}</ul>{inspection.review.basis.disclosure&&<p>Retained disclosure: {inspection.review.basis.disclosure.reason}</p>}</details>}
   {inspection.plan?.state==='blocked'&&<p className={styles.warning}>This month has {inspection.plan.blockers.length} unresolved checks or exceptions. Review the month’s records above, then load a fresh closing review.</p>}
   {canPrepare&&!draft&&<form className={styles.form} onSubmit={prepare}><fieldset disabled={busy}><label>Records reviewed<input name="records" required maxLength={200} placeholder="Statements, receipts and other records you checked"/></label><label>Closing note<textarea name="reason" required maxLength={1000} rows={3}/></label><p>This declaration is tied to the records shown in this review. It cannot override an unresolved balance or reconciliation.</p><label className={styles.confirm}><input type="checkbox" name="inventory" required/>I have included and reviewed all business records for this month, including activity outside Crest OS.</label><div className={styles.reviewActions}><button type="submit">Prepare closing</button><button type="button" className="secondary" onClick={()=>{setInspection(null);setDraft(null);}}>Reload review</button></div></fieldset></form>}
   {canPrepare&&draft&&<form className={styles.form} onSubmit={save}><fieldset disabled={busy}><h5>{inspection.plan?.kind==='qualified'?'Close with disclosed outstanding items':'Confirm month closing'}</h5><p>{draft.confirmation.evidence.reference}</p><p>{draft.confirmation.reason}</p><p>New financial postings in this month will be blocked. Reopening keeps this close record and requires dependent reconciliations to be reviewed again.</p><label className={styles.confirm}><input type="checkbox" name="confirm" required/>Close this month using the reviewed records and retained disclosures.</label><div className={styles.reviewActions}><button type="submit">Close month</button><button type="button" className="secondary" onClick={()=>setDraft(null)}>Edit review</button></div></fieldset></form>}
  </div>}
 </section>;
}
