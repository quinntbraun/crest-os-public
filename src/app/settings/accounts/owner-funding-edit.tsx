'use client';
import {createPendingOwnerActualReturnStore} from '../../../client/pending-owner-actual-return';
import {createPendingOwnerReturnReversalStore} from '../../../client/pending-owner-return-reversal';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {createPendingOwnerFundingEditStore,pendingOwnerFundingEdit} from '../../../client/pending-owner-funding-edit';
import type {PendingOwnerFundingEdit} from '../../../client/pending-owner-funding-edit';
import {createPendingOwnerRepaymentStore} from '../../../client/pending-owner-repayment';
import {createPendingOwnerCapitalReturnStore} from '../../../client/pending-owner-capital-return';
import {prepareOwnerFundingEdit} from '../../../bookkeeping/owner-funding-edit-selection';
import type {OwnerFundingDirection} from '../../../bookkeeping/owner-funding-edit-contract';
import {financeAccountReviewReason} from '../../../bookkeeping/finance-account-contract';
import {customerUuid} from '../../../customer/customer-contract';
import {AuthenticationError} from '../../../client/authentication';
import {amount,dollars,value} from './opening-worksheet-fields';
import styles from './owner-money.module.css';
type Origin=Awaited<ReturnType<typeof financeAccounts.ownerMoneyDirectory>>['rows'][number];
export type OwnerFundingSelection=Readonly<{root:Origin;direction:OwnerFundingDirection}>;
type Options=Awaited<ReturnType<typeof financeAccounts.ownerMoneyActionOptions>>;
type Attempt=ReturnType<typeof prepareOwnerFundingEdit>;
type Outcome=Awaited<ReturnType<typeof financeAccounts.recoverOwnerFundingEdit>>;
const store=()=>createPendingOwnerFundingEditStore(window.sessionStorage);
const settlementPending=()=>(createPendingOwnerReturnReversalStore(window.sessionStorage).read()!==null||createPendingOwnerActualReturnStore(window.sessionStorage).read()!==null)||createPendingOwnerRepaymentStore(window.sessionStorage).read()!==null||createPendingOwnerCapitalReturnStore(window.sessionStorage).read()!==null;
const money=(cents:string)=>'$'+dollars(cents);
export function OwnerFundingEdit({context,selection,actualOn,financeSequence,onBusy,onStale,onAccessDenied,onClose}:{context:FinanceAccountContext;selection:OwnerFundingSelection|null;actualOn:string|null;financeSequence:string|null;onBusy:(busy:boolean)=>void;onStale:()=>void;onAccessDenied:()=>void;onClose:()=>void}){
 const root=selection?.root??null,direction=selection?.direction??'contribution_to_obligation';
 const [options,setOptions]=useState<Options|null>(null),[pending,setPending]=useState<PendingOwnerFundingEdit|null>(null),[outcome,setOutcome]=useState<Outcome|null>(null);
 const [checked,setChecked]=useState(false),[blocked,setBlocked]=useState(true),[busy,setBusy]=useState(false),[reviewed,setReviewed]=useState(false),[confirmed,setConfirmed]=useState(false);
 const [draft,setDraft]=useState<{rootId:string;attempt:Attempt}|null>(null),[proof,setProof]=useState<{reference:string;sha256:string}|null>(null);
 const [message,setMessage]=useState('Choose an original contribution or amount owed to review its classification.');
 const request=useRef<AbortController|null>(null),generation=useRef(0),status=useRef<HTMLParagraphElement>(null),heading=useRef<HTMLHeadingElement>(null),reviewHeading=useRef<HTMLHeadingElement>(null);
 const begin=useCallback(()=>{if(request.current)return null;const c=new AbortController();request.current=c;setBusy(true);onBusy(true);return c;},[onBusy]);
 const finish=useCallback((c:AbortController)=>{if(request.current===c){request.current=null;setBusy(false);onBusy(false);}},[onBusy]);
 const clear=useCallback(()=>{request.current?.abort();request.current=null;generation.current++;setOptions(null);setPending(null);setDraft(null);setProof(null);setOutcome(null);setChecked(false);setBlocked(true);setConfirmed(false);setReviewed(false);setBusy(false);onBusy(false);setMessage('Reload correction review to view your private records.');},[onBusy]);
 const failed=useCallback((error:unknown,text:string)=>{if(error instanceof AuthenticationError){clear();onAccessDenied();}else setMessage(text);status.current?.focus();},[clear,onAccessDenied]);
 const load=useCallback(async()=>{
  const c=begin();if(!c)return;
  try{
   const saved=store().read();setPending(saved);setBlocked(saved!==null);setReviewed(false);setDraft(null);setProof(null);setOptions(null);setConfirmed(false);generation.current++;
   if(saved){setMessage('Check the original correction before recording another owner-money action.');return;}
   if(settlementPending()){setBlocked(true);setMessage('Review the interrupted repayment or capital return before correcting owner money.');return;}
   if(!root||!actualOn||!financeSequence)return;
   setOutcome(null);const result=await financeAccounts.ownerMoneyActionOptions(context,actualOn,c.signal);c.signal.throwIfAborted();
   if(result.financeSequence!==financeSequence||result.actualOn!==actualOn){onStale();return;}
   setOptions(result);setMessage('Review why this original amount should be classified differently. No money will move.');
  }catch(error){if(!c.signal.aborted){setBlocked(true);failed(error,'Correction choices could not be loaded. Keep any pending reference and reload review.');}}
  finally{if(!c.signal.aborted)setChecked(true);finish(c);}
 },[begin,finish,context,root,actualOn,financeSequence,onStale,failed]);
 useEffect(()=>{if(root)heading.current?.focus();const frame=requestAnimationFrame(()=>void load());return()=>{cancelAnimationFrame(frame);const active=request.current;active?.abort();if(request.current===active)request.current=null;};},[load,root,direction]);
 useEffect(()=>{const hide=()=>{if(document.visibilityState==='hidden')clear();},restore=(e:PageTransitionEvent)=>{if(e.persisted)clear();};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',restore);return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',restore);};},[clear]);
 async function identify(file:File|undefined){
  const current=++generation.current;setProof(null);if(!file)return;
  if(file.size<1||file.size>12*1024*1024){setMessage('Choose a supporting record up to 12 MB.');return;}
  let bytes:Uint8Array|undefined;try{const buffer=await file.arrayBuffer();bytes=new Uint8Array(buffer);const hash=await crypto.subtle.digest('SHA-256',buffer);
   if(current===generation.current&&document.visibilityState!=='hidden')setProof({reference:Array.from(file.name.trim()).slice(0,200).join(''),sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')});
  }catch{if(current===generation.current)setMessage('The supporting record could not be identified. Choose it again.');}finally{bytes?.fill(0);}
 }
 const mappingReady=options&&(direction==='contribution_to_obligation'?options.payableMappingId:root?.sourceKind==='funding_correction'||options.contributionMappingId);
 const ready=root&&options&&options.actualOn===actualOn&&options.financeSequence===financeSequence&&!blocked&&options.period?.state==='open'&&mappingReady&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch);
 function prepare(event:FormEvent<HTMLFormElement>){event.preventDefault();try{
  if(!ready||!proof||!actualOn||!context.recoveryEpoch||store().read()!==null||settlementPending())throw Error('OWNER_FUNDING_EDIT_REVIEW_REQUIRED');
  const form=new FormData(event.currentTarget),attempt=prepareOwnerFundingEdit({direction,root,cents:amount(value(form,'amount')),actualOn,recoveryEpoch:context.recoveryEpoch,operationId:crypto.randomUUID(),correctionId:crypto.randomUUID(),resultId:crypto.randomUUID(),payableMappingId:options.payableMappingId,contributionMappingId:options.contributionMappingId,evidence:proof,reason:value(form,'reason')});
  setDraft({rootId:root.id,attempt});setConfirmed(false);setMessage('Check the original amount, correction date and supporting record.');requestAnimationFrame(()=>reviewHeading.current?.focus());
 }catch{setMessage('Check the amount, supporting record and correction note. Nothing was sent.');status.current?.focus();}}
 async function save(){
  if(!draft||!root||draft.rootId!==root.id||draft.attempt.direction!==direction||draft.attempt.save.actualOn!==actualOn||!ready||!confirmed)return;
  const c=begin();if(!c)return;let submitted=false;
  try{
   if(settlementPending())throw Error('OWNER_MONEY_PENDING_REVIEW_REQUIRED');
   const entry=pendingOwnerFundingEdit({schemaVersion:1,businessId:context.businessId,binding:context.binding,direction:draft.attempt.direction,reference:draft.attempt.save.reference});store().write(entry);setPending(entry);setBlocked(true);submitted=true;
   const result=await financeAccounts.saveOwnerFundingEdit(context,draft.attempt,c.signal);c.signal.throwIfAborted();
   if(result.state==='committed'){store().clear(entry);setPending(null);setDraft(null);setProof(null);setOutcome(result);setMessage('Correction recorded. Reload owner money to review the updated amounts.');onStale();}
   else setMessage('The original reference conflicts with another save. Keep it pending and check the original outcome.');
  }catch(error){if(!c.signal.aborted){setBlocked(true);setDraft(null);setProof(null);setOptions(null);generation.current++;onStale();failed(error,submitted?'The correction outcome is not confirmed. Keep its reference and check the original save.':'The review reference could not be retained. No correction request was sent.');}}
  finally{finish(c);}
 }
 async function recover(reason:string|null){
  if(!pending||pending.businessId!==context.businessId)return;const c=begin();if(!c)return;
  try{
   store().require(pending);const result=await financeAccounts.recoverOwnerFundingEdit(context,{direction:pending.direction,reference:pending.reference},reason,c.signal);c.signal.throwIfAborted();
   if(result.state==='committed'||result.state==='retired'){store().clear(pending);setPending(null);setDraft(null);setProof(null);setOutcome(result);setReviewed(false);setBlocked(true);setMessage(result.state==='committed'?'The original correction was recorded. Reload owner money to review it.':'The unsaved correction attempt was closed.');onStale();}
   else if(result.state==='absent'){setReviewed(true);setMessage('No completed correction was found. Check your records before closing this unsaved attempt.');}
   else{setReviewed(false);setMessage('The original reference conflicts with a different save. Keep it pending and review the original records.');}
  }catch(error){if(!c.signal.aborted){setReviewed(false);failed(error,'The original correction could not be confirmed. Keep its reference and check again.');}}
  finally{finish(c);}
 }
 if(!root&&!pending&&!outcome&&(!checked||!blocked))return null;
 const forward=direction==='contribution_to_obligation',restoring=!forward&&root?.sourceKind==='funding_correction';
 const effect=forward?'Crest will owe you this amount instead of treating it as a contribution.':restoring?'This restores the exact original contribution and reduces the amount Crest owes you.':'This records an evidenced contribution and reduces the amount Crest owes you.';
 return <section className={styles.repayment} aria-labelledby="owner-funding-edits-heading" aria-busy={busy}>
  <header><h4 id="owner-funding-edits-heading" ref={heading} tabIndex={-1}>Correct owner funding</h4>{root&&<button type="button" className="secondary" disabled={busy} onClick={onClose}>Close correction form</button>}</header>
  <p role="status" ref={status} tabIndex={-1}>{message}</p>
  {outcome?.state==='committed'&&<p className={styles.confirmation}>Confirmed correction: {money(outcome.receipt.cents)} · {outcome.receipt.actualOn}. {outcome.receipt.kind==='contribution_to_obligation'?'The original contribution is now an amount Crest owes you.':'The amount owed was reclassified to your contribution.'}</p>}
  {outcome?.state==='retired'&&<p className={styles.confirmation}>The original unsaved correction attempt was closed without changing your accounts.</p>}
  {pending&&<aside className={styles.pending}><h5>Review an interrupted correction</h5><p>Confirm this original attempt before changing owner money again.</p><button type="button" disabled={busy||pending.businessId!==context.businessId} onClick={()=>void recover(null)}>Check original correction</button>{pending.businessId!==context.businessId&&<p>Open the original business to review this reference.</p>}{reviewed&&context.writeState!=='ready'&&<p>Posting is unavailable. You can still check the original result. Closing an unrecorded attempt needs active posting access.</p>}{reviewed&&context.writeState==='ready'&&<form onSubmit={event=>{event.preventDefault();const reason=value(new FormData(event.currentTarget),'review-note');if(financeAccountReviewReason(reason))void recover(reason);}}><label>Review note<textarea name="review-note" required maxLength={1000} disabled={busy}/></label><label className={styles.check}><input type="checkbox" required disabled={busy}/>I checked my records and want to close this unsaved attempt.</label><button disabled={busy||!customerUuid(context.recoveryEpoch)}>Close unsaved correction attempt</button></form>}</aside>}
  {!pending&&!busy&&(blocked||root&&(!options||options.actualOn!==actualOn||options.financeSequence!==financeSequence))&&<button type="button" className="secondary" onClick={()=>void load()}>Reload correction review</button>}
  {root&&!pending&&options&&!ready&&<p className={styles.scope}>Recording needs active accounting access, an open period and the approved account for this correction on {actualOn}.</p>}
  {ready&&<form key={root.id+actualOn+direction} hidden={draft!==null} className={styles.repaymentForm} onSubmit={prepare}><fieldset disabled={busy}><legend>{forward?'Change a contribution to money owed':'Change money owed to a contribution'}</legend><p>{root.accountName} · original date {root.effectiveOn}<br/>Available original amount: {money(root.availableCents)}</p><p>{effect} This correction moves no money and creates no expense.</p><label>Correction amount ($)<input name="amount" required inputMode="decimal" autoComplete="off" maxLength={24}/></label><label>Supporting record<input type="file" onChange={event=>void identify(event.target.files?.[0])}/><small>The file stays on your device. Crest saves its name and fingerprint; keep the original with your records.</small></label>{proof&&<p className={styles.scope}>Supporting record: {proof.reference}</p>}<label>Why was the original classification incorrect?<textarea name="reason" required maxLength={1000}/></label><button disabled={!proof}>Review correction</button></fieldset></form>}
  {draft&&root&&draft.rootId===root.id&&draft.attempt.direction===direction&&draft.attempt.save.actualOn===actualOn&&<section className={styles.repaymentReview} aria-labelledby="owner-funding-edit-review-heading"><h5 id="owner-funding-edit-review-heading" ref={reviewHeading} tabIndex={-1}>Review {money(draft.attempt.save.selectedSlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n).toString())} correction</h5><p>{root.accountName} · original date {root.effectiveOn}<br/>Correction date: {draft.attempt.save.actualOn}</p><p>{effect}</p><p>The original expense, contribution and financial history stay unchanged. A linked correction records the change; no money moves.</p><p>Supporting record: {draft.attempt.save.evidence.reference}<br/>{draft.attempt.save.reason}</p><label className={styles.check}><input type="checkbox" checked={confirmed} disabled={busy||blocked} onChange={event=>setConfirmed(event.target.checked)}/>I verified the original classification, amount and supporting record. Record this correction once.</label><div className={styles.controls}><button type="button" className="secondary" disabled={busy||blocked} onClick={()=>{setDraft(null);setConfirmed(false);}}>Edit correction</button><button type="button" disabled={busy||blocked||!confirmed} onClick={()=>void save()}>{busy?'Recording…':'Record correction'}</button></div></section>}
 </section>;
}

