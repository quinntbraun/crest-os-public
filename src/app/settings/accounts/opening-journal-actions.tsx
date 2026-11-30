'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {createPendingOpeningJournalStore,pendingOpeningJournal} from '../../../client/pending-opening-journal';
import type {PendingOpeningJournal} from '../../../client/pending-opening-journal';
import type {OpeningJournalPrepare,OpeningJournalPreview} from '../../../bookkeeping/opening-journal-workspace-contract';
import type {parseOpeningJournalApprovalReceipt} from '../../../bookkeeping/opening-journal-command-contract';
import {OpeningEvidencePicker} from './opening-evidence-picker';
import {readEvidence,value,dollars} from './opening-worksheet-fields';
import styles from './opening-journal-review.module.css';
type Approval=ReturnType<typeof parseOpeningJournalApprovalReceipt>;
type Outcome=Awaited<ReturnType<typeof financeAccounts.recoverOpeningJournal>>;
const store=()=>createPendingOpeningJournalStore(window.sessionStorage);
export function OpeningJournalActions({context,preparation,preview,cutoverOn,onCutover}:{context:FinanceAccountContext;preparation:OpeningJournalPrepare|null;preview:OpeningJournalPreview|null;cutoverOn:string|null;onCutover:(id:string|null)=>void}){
 const [pending,setPending]=useState<PendingOpeningJournal|null>(null),[approved,setApproved]=useState<Approval|null>(null),[posted,setPosted]=useState<Extract<Outcome,{kind:'posting'}>['receipt']|null>(null);
 const [busy,setBusy]=useState(false),[storageBlocked,setStorageBlocked]=useState(true),[absent,setAbsent]=useState(false),[message,setMessage]=useState('');
 const [statusKnown,setStatusKnown]=useState(false);
 const active=useRef<AbortController|null>(null);
 const checkStatus=useCallback(async()=>{
  if(active.current)return;
  const controller=new AbortController();active.current=controller;setBusy(true);setStatusKnown(false);
  try{
   const status=await financeAccounts.openingJournalStatus(context,controller.signal);controller.signal.throwIfAborted();setStatusKnown(true);
   if(status.state==='recorded'){setPosted(status.receipt);setApproved(null);setMessage('Opening balances are already recorded. Their original receipt is shown below.');}
   else setPosted(null);
  }catch{if(!controller.signal.aborted)setMessage('Opening status could not be verified. Check your sign-in and reload the status before recording balances.');}
  finally{if(active.current===controller){active.current=null;setBusy(false);}}
 },[context]);
 useEffect(()=>{
  const read=()=>{try{setPending(store().read());setStorageBlocked(false);void checkStatus();}catch{setStorageBlocked(true);setMessage('The saved opening request could not be verified. Keep this tab and check access before making another request.');}};
  const clear=()=>{active.current?.abort();active.current=null;setApproved(null);setPosted(null);setStatusKnown(false);setAbsent(false);setMessage('');setBusy(false);};
  const visibility=()=>{if(document.visibilityState==='hidden')clear();else read();};
  read();window.addEventListener('pagehide',clear);window.addEventListener('pageshow',read);document.addEventListener('visibilitychange',visibility);
  return()=>{active.current?.abort();window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',read);document.removeEventListener('visibilitychange',visibility);};
 },[context.businessId,context.binding,checkStatus]);
 const sameBusiness=!pending||pending.businessId===context.businessId;
 const canWrite=statusKnown&&!posted&&!busy&&!storageBlocked&&sameBusiness&&context.writeState==='ready'&&!!context.recoveryEpoch;
 const matches=!!approved&&!!preparation&&!!preview&&approved.cutoverId===preparation.cutoverId&&approved.cutoverId===preview.cutoverId&&approved.planSha256===preview.planSha256&&approved.sourceMaterialSha256===preview.sourceMaterialSha256&&approved.recoveryEpoch===context.recoveryEpoch;
 function begin(){if(active.current)return null;const controller=new AbortController();active.current=controller;setBusy(true);setMessage('');return controller;}
 function end(controller:AbortController){if(active.current===controller){active.current=null;setBusy(false);}}
 function seal(operation:PendingOpeningJournal['operation']){
  const entry=pendingOpeningJournal({schemaVersion:1,businessId:context.businessId,binding:context.binding,operation});
  try{store().write(entry);setPending(entry);setAbsent(false);return entry;}catch{setStorageBlocked(true);throw Error('OPENING_STORAGE_REQUIRED');}
 }
 function apply(result:Outcome,entry:PendingOpeningJournal){
  store().require(entry);
  if(result.state==='committed'){
   setAbsent(false);
   if(result.kind==='approval'){setApproved(result.receipt);onCutover(result.receipt.cutoverId);setMessage('Approval recorded. Posting is a separate action.');}
   else{store().clear(entry);setPending(null);setPosted(result.receipt);setStatusKnown(true);setApproved(null);setMessage('Opening balances recorded. The original posting receipt is shown below.');}
  }else if(result.state==='retired'){
   store().clear(entry);setPending(null);setApproved(null);setAbsent(false);onCutover(null);setMessage('The unconfirmed request was cancelled. A delayed copy cannot record it. Prepare a fresh review to continue.');
  }else if(result.state==='absent'||result.state==='review_required'){
   setAbsent(true);setMessage('No completed request was confirmed. Keep this reference and check again, or cancel this exact request before starting another.');
  }else{setMessage('This reference conflicts with a recorded request. Keep it and review access before continuing.');}
 }
 async function approve(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!preparation||!preview||pending||!canWrite||!context.recoveryEpoch)return;
  const form=new FormData(event.currentTarget),controller=begin();if(!controller)return;
  try{
   const entry=seal({kind:'approval',reference:{operationId:crypto.randomUUID(),recoveryEpoch:context.recoveryEpoch,cutoverId:preparation.cutoverId}});
   const result=await financeAccounts.approveOpeningJournal(context,{operation:entry.operation,preparation,sourceMaterialSha256:preview.sourceMaterialSha256,planSha256:preview.planSha256,decision:{d02:form.get('opening-d02')==='on',d12:form.get('opening-d12')==='on',evidence:readEvidence(form,'opening-approval-evidence'),reason:value(form,'opening-approval-reason')}},controller.signal);
   controller.signal.throwIfAborted();apply(result,entry);
  }catch{if(!controller.signal.aborted)setMessage('Approval could not be confirmed. Check the saved original request below before attempting another approval.');}finally{end(controller);}
 }
 async function post(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!approved||!pending||pending.operation.kind!=='approval'||pending.operation.reference.operationId!==approved.operationId||!matches||!canWrite||!cutoverOn||!context.recoveryEpoch)return;
  const form=new FormData(event.currentTarget),controller=begin();if(!controller)return;
  try{
   store().require(pending);
   const setup=await financeAccounts.readInvoiceSetup(context,cutoverOn,controller.signal);controller.signal.throwIfAborted();
   const period=setup.period;
   if(!period||!period.openingBoundary||period.startsOn!==cutoverOn||period.state!=='open'||period.generation===undefined)throw Error('OPENING_PERIOD_REQUIRED');
   // The old reference is resolved by the verified approval above. A failed
   // replacement stops before any posting request is sent.
   store().clear(pending);setPending(null);
   const entry=seal({kind:'posting',reference:{operationId:crypto.randomUUID(),recoveryEpoch:context.recoveryEpoch,approvalId:approved.approvalId}});
   setApproved(null);
   const result=await financeAccounts.postOpeningJournal(context,{operation:entry.operation,sourceMaterialSha256:approved.sourceMaterialSha256,planSha256:approved.planSha256,periodId:period.id,periodGeneration:period.generation,reason:value(form,'opening-post-reason')},controller.signal);
   controller.signal.throwIfAborted();apply(result,entry);
  }catch(error){if(!controller.signal.aborted)setMessage(error instanceof Error&&error.message==='OPENING_PERIOD_REQUIRED'?'Set up an open accounting period that begins on the opening date, then try posting again.':'Posting could not be confirmed. Check the saved original request before attempting another posting.');}finally{end(controller);}
 }
 async function recover(event?:FormEvent<HTMLFormElement>){
  event?.preventDefault();if(!pending||!sameBusiness||storageBlocked)return;const form=event?new FormData(event.currentTarget):null,controller=begin();if(!controller)return;
  try{store().require(pending);const result=await financeAccounts.recoverOpeningJournal(context,pending.operation,form?value(form,'opening-cancel-reason'):null,controller.signal);controller.signal.throwIfAborted();apply(result,pending);}
  catch{if(!controller.signal.aborted)setMessage('The original request could not be checked. Its reference is still retained. Check your sign-in and try again.');}finally{end(controller);}
 }
 function newReview(){if(!pending||pending.operation.kind!=='approval'||!approved||pending.operation.reference.operationId!==approved.operationId||busy)return;try{store().require(pending);store().clear(pending);setPending(null);setApproved(null);onCutover(null);setMessage('The recorded approval remains in history. Prepare and approve a fresh review before posting.');}catch{setStorageBlocked(true);}}
 return <section className={styles.preview} aria-labelledby="opening-approval-title" aria-busy={busy}>
  <h4 id="opening-approval-title">Approve and record opening balances</h4><p role="status">{message}</p>
  <button type="button" className="secondary" disabled={busy} onClick={()=>{void checkStatus();}}>Refresh opening status</button>
  {!sameBusiness&&<p className={styles.warning}>A saved request belongs to another business. Return to that business to check it.</p>}
  {pending&&sameBusiness&&<div><p>{pending.operation.kind==='approval'?'Approval':'Posting'} reference: <code>{pending.operation.reference.operationId}</code></p><button type="button" className="secondary" disabled={busy||storageBlocked} onClick={()=>{void recover();}}>Check original request</button>
   {pending.binding!==context.binding&&<p>This reference was saved under a previous sign-in. Checking uses your current access; it does not transfer ownership of the request.</p>}
   {(absent||context.writeState==='paused')&&<form onSubmit={event=>{void recover(event);}}><label htmlFor="opening-cancel-reason">Reason for cancelling the unconfirmed request</label><input id="opening-cancel-reason" name="opening-cancel-reason" required maxLength={1000} disabled={busy}/><button type="submit" disabled={busy}>Cancel this unconfirmed request</button></form>}
  </div>}
  {!pending&&preview&&preparation&&!posted&&<form onSubmit={event=>{void approve(event);}}><fieldset className={styles.fields} disabled={!canWrite}><legend>Owner approval</legend>
   <label><input type="checkbox" name="opening-d02" required/> I verified the accounts, ownership, business-only balances, and supporting records.</label>
   <label><input type="checkbox" name="opening-d12" required/> I approve the exact cutover and opening plan. Historical reference records must not create duplicate sales or payments.</label>
   <OpeningEvidencePicker name="opening-approval-evidence" label="Opening approval evidence"/>
   <label htmlFor="opening-approval-reason">Approval note</label><textarea id="opening-approval-reason" name="opening-approval-reason" required maxLength={1000}/>
   <button type="submit">Approve this opening plan</button></fieldset></form>}
  {approved&&!posted&&pending?.operation.kind==='approval'&&<><p>Approval recorded at {approved.approvedAt}. No balances have been posted by this approval.</p>
   {!matches&&<p>Load and verify the saved balances, then prepare the journal again to compare it with this approval. If the records changed, start a fresh review.</p>}
   <button type="button" className="secondary" disabled={busy||storageBlocked} onClick={newReview}>Start a fresh review</button>
   {matches&&<form onSubmit={event=>{void post(event);}}><fieldset className={styles.fields} disabled={!canWrite}><legend>Record the approved balances</legend><p>This records the opening journal and subledger balances. Recorded financial history is retained permanently.</p><label><input type="checkbox" required/> I reviewed this exact journal and want to record it.</label><label htmlFor="opening-post-reason">Posting note</label><textarea id="opening-post-reason" name="opening-post-reason" required maxLength={1000}/><button type="submit">Record opening balances</button></fieldset></form>}
  </>}
  {posted&&<div><p>Recorded opening date: <strong>{posted.cutoverOn}</strong></p><p>Debits ${dollars(posted.totalDebitCents)} · Credits ${dollars(posted.totalCreditCents)}</p><p>Posting receipt: <code>{posted.cutoverId}</code></p></div>}
 </section>;
}
