'use client';
import {createPendingOwnerActualReturnStore} from '../../../client/pending-owner-actual-return';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {createPendingOwnerReturnReversalStore,pendingOwnerReturnReversal} from '../../../client/pending-owner-return-reversal';
import type {PendingOwnerReturnReversal} from '../../../client/pending-owner-return-reversal';
import {createPendingOwnerFundingEditStore} from '../../../client/pending-owner-funding-edit';
import {createPendingOwnerRepaymentStore} from '../../../client/pending-owner-repayment';
import {createPendingOwnerCapitalReturnStore} from '../../../client/pending-owner-capital-return';
import {prepareOwnerReturnReversal} from '../../../bookkeeping/owner-return-review-contract';
import {financeAccountReviewReason} from '../../../bookkeeping/finance-account-contract';
import {customerUuid} from '../../../customer/customer-contract';
import {AuthenticationError} from '../../../client/authentication';
import {amount,dollars,value} from './opening-worksheet-fields';
import styles from './owner-money.module.css';
export type OwnerReturnSelection=Readonly<{settlementId:string;buttonId:string}>;
type Options=Awaited<ReturnType<typeof financeAccounts.ownerMoneyActionOptions>>;
type Review=Awaited<ReturnType<typeof financeAccounts.ownerReturnReview>>;
type Input=ReturnType<typeof prepareOwnerReturnReversal>;
type Outcome=Awaited<ReturnType<typeof financeAccounts.recoverOwnerCapitalReturnReversal>>;
const store=()=>createPendingOwnerReturnReversalStore(window.sessionStorage);
const peerPending=()=>createPendingOwnerActualReturnStore(window.sessionStorage).read()!==null||createPendingOwnerRepaymentStore(window.sessionStorage).read()!==null||createPendingOwnerCapitalReturnStore(window.sessionStorage).read()!==null||createPendingOwnerFundingEditStore(window.sessionStorage).read()!==null;
const money=(cents:string)=>'$'+dollars(cents);
export function OwnerReturnReversal({context,selection,actualOn,financeSequence,onBusy,onStale,onAccessDenied,onClose}:{context:FinanceAccountContext;selection:OwnerReturnSelection|null;actualOn:string|null;financeSequence:string|null;onBusy:(busy:boolean)=>void;onStale:()=>void;onAccessDenied:()=>void;onClose:()=>void}){
 const [options,setOptions]=useState<Options|null>(null),[review,setReview]=useState<Review|null>(null),[pending,setPending]=useState<PendingOwnerReturnReversal|null>(null),[outcome,setOutcome]=useState<Outcome|null>(null);
 const [checked,setChecked]=useState(false),[blocked,setBlocked]=useState(true),[busy,setBusy]=useState(false),[reviewed,setReviewed]=useState(false),[confirmed,setConfirmed]=useState(false);
 const [draft,setDraft]=useState<Input|null>(null),[proof,setProof]=useState<{reference:string;sha256:string}|null>(null),[message,setMessage]=useState('Choose a recorded capital return from its original activity.');
 const request=useRef<AbortController|null>(null),generation=useRef(0),status=useRef<HTMLParagraphElement>(null),heading=useRef<HTMLHeadingElement>(null),reviewHeading=useRef<HTMLHeadingElement>(null);
 const begin=useCallback(()=>{if(request.current)return null;const c=new AbortController();request.current=c;setBusy(true);onBusy(true);return c;},[onBusy]);
 const finish=useCallback((c:AbortController)=>{if(request.current===c){request.current=null;setBusy(false);onBusy(false);}},[onBusy]);
 const clear=useCallback(()=>{request.current?.abort();request.current=null;generation.current++;setOptions(null);setReview(null);setPending(null);setDraft(null);setProof(null);setOutcome(null);setChecked(false);setBlocked(true);setConfirmed(false);setReviewed(false);setBusy(false);onBusy(false);setMessage('Reload return correction to view your private records.');},[onBusy]);
 const failed=useCallback((error:unknown,text:string)=>{if(error instanceof AuthenticationError){clear();onAccessDenied();}else setMessage(text);status.current?.focus();},[clear,onAccessDenied]);
 const load=useCallback(async()=>{
  const c=begin();if(!c)return;
  try{
   const saved=store().read();setPending(saved);setBlocked(saved!==null);setReviewed(false);setDraft(null);setProof(null);setReview(null);setOptions(null);setConfirmed(false);generation.current++;
   if(saved){setMessage('Check the original return correction before recording another owner-money action.');return;}
   if(peerPending()){setBlocked(true);setMessage('Review the interrupted owner-money action before correcting this return.');return;}
   if(!selection||!actualOn||!financeSequence)return;
   setOutcome(null);const opts=await financeAccounts.ownerMoneyActionOptions(context,actualOn,c.signal),result=await financeAccounts.ownerReturnReview(context,selection.settlementId,actualOn,c.signal);c.signal.throwIfAborted();
   if(opts.financeSequence!==financeSequence||result.financeSequence!==financeSequence||result.actualOn!==actualOn){onStale();return;}
   setOptions(opts);setReview(result);setMessage(result.availableCents==='0'?'This return has already been fully corrected. Its original history stays available.':'Review the original return and evidence that no money actually moved.');
  }catch(error){if(!c.signal.aborted){setBlocked(true);failed(error,'The original return could not be reviewed. Keep any pending reference and reload.');}}
  finally{if(!c.signal.aborted)setChecked(true);finish(c);}
 },[begin,finish,context,selection,actualOn,financeSequence,onStale,failed]);
 useEffect(()=>{if(selection)heading.current?.focus();const frame=requestAnimationFrame(()=>void load());return()=>{cancelAnimationFrame(frame);const active=request.current;active?.abort();if(request.current===active)request.current=null;};},[load,selection]);
 useEffect(()=>{const hide=()=>{if(document.visibilityState==='hidden')clear();},restore=(e:PageTransitionEvent)=>{if(e.persisted)clear();};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',restore);return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',restore);};},[clear]);
 async function identify(file:File|undefined){
  const current=++generation.current;setProof(null);if(!file)return;if(file.size<1||file.size>12*1024*1024){setMessage('Choose a supporting record up to 12 MB.');return;}
  let bytes:Uint8Array|undefined;try{const buffer=await file.arrayBuffer();bytes=new Uint8Array(buffer);const hash=await crypto.subtle.digest('SHA-256',buffer);if(current===generation.current&&document.visibilityState!=='hidden')setProof({reference:Array.from(file.name.trim()).slice(0,200).join(''),sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')});}catch{if(current===generation.current)setMessage('The supporting record could not be identified. Choose it again.');}finally{bytes?.fill(0);}
 }
 const ready=selection&&review&&review.settlementId===selection.settlementId&&options&&review.actualOn===actualOn&&options.actualOn===actualOn&&review.financeSequence===financeSequence&&options.financeSequence===financeSequence&&review.availableCents!=='0'&&!blocked&&options.period?.state==='open'&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch);
 function prepare(event:FormEvent<HTMLFormElement>){event.preventDefault();try{
  if(!ready||!proof||!context.recoveryEpoch||store().read()!==null||peerPending())throw Error('OWNER_RETURN_REVIEW_REQUIRED');
  const form=new FormData(event.currentTarget);setDraft(prepareOwnerReturnReversal(review,{cents:amount(value(form,'amount')),reference:{operationId:crypto.randomUUID(),recoveryEpoch:context.recoveryEpoch,reversalId:crypto.randomUUID()},reason:value(form,'reason'),evidence:proof}));setConfirmed(false);setMessage('Confirm the exact return correction. No transfer will be sent.');requestAnimationFrame(()=>reviewHeading.current?.focus());
 }catch{setMessage('Check the amount, supporting record and correction reason. Nothing was sent.');status.current?.focus();}}
 async function save(){
  if(!draft||!ready||draft.originalSettlementId!==selection.settlementId||draft.actualOn!==actualOn||!confirmed)return;const c=begin();if(!c)return;let submitted=false;
  try{
   if(peerPending())throw Error('OWNER_MONEY_PENDING_REVIEW_REQUIRED');
   const entry=pendingOwnerReturnReversal({schemaVersion:1,businessId:context.businessId,binding:context.binding,reference:draft.reference});store().write(entry);setPending(entry);setBlocked(true);submitted=true;
   const result=await financeAccounts.saveOwnerCapitalReturnReversal(context,draft,c.signal);c.signal.throwIfAborted();
   if(result.state==='committed'){store().clear(entry);setPending(null);setDraft(null);setProof(null);setOutcome(result);setMessage('Return correction recorded. Reload owner money to review the restored amounts.');onStale();}
   else setMessage('The original reference conflicts with another save. Keep it pending and check its outcome.');
  }catch(error){if(!c.signal.aborted){setBlocked(true);setDraft(null);setProof(null);setOptions(null);setReview(null);generation.current++;onStale();failed(error,submitted?'The return correction outcome is not confirmed. Keep its reference and check the original save.':'The review reference could not be retained. No correction request was sent.');}}
  finally{finish(c);}
 }
 async function recover(reason:string|null){
  if(!pending||pending.businessId!==context.businessId)return;const c=begin();if(!c)return;
  try{
   store().require(pending);const result=await financeAccounts.recoverOwnerCapitalReturnReversal(context,pending.reference,reason,c.signal);c.signal.throwIfAborted();
   if(result.state==='committed'||result.state==='retired'){store().clear(pending);setPending(null);setDraft(null);setProof(null);setOutcome(result);setReviewed(false);setBlocked(true);setMessage(result.state==='committed'?'The original return correction was recorded. Reload owner money to review it.':'The unsaved return correction attempt was closed.');onStale();}
   else if(result.state==='absent'){setReviewed(true);setMessage('No completed correction was found. Check your records before closing this unsaved attempt.');}
   else{setReviewed(false);setMessage('The original reference conflicts with a different save. Keep it pending and review the original records.');}
  }catch(error){if(!c.signal.aborted){setReviewed(false);failed(error,'The original return correction could not be confirmed. Keep its reference and check again.');}}
  finally{finish(c);}
 }
 if(!selection&&!pending&&!outcome&&(!checked||!blocked))return null;
 return <section className={styles.repayment} aria-labelledby="owner-return-reversals-heading" aria-busy={busy}>
  <header><h4 id="owner-return-reversals-heading" ref={heading} tabIndex={-1}>Correct a recorded capital return</h4>{selection&&<button type="button" className="secondary" disabled={busy} onClick={onClose}>Close return correction</button>}</header>
  <p role="status" ref={status} tabIndex={-1}>{message}</p>
  {outcome?.state==='committed'&&<p className={styles.confirmation}>Confirmed return correction: {money(outcome.receipt.cents)} · {outcome.receipt.actualOn}. The original contribution and Crest funds were restored.</p>}
  {outcome?.state==='retired'&&<p className={styles.confirmation}>The original unsaved return correction was closed without changing your accounts.</p>}
  {pending&&<aside className={styles.pending}><h5>Review an interrupted return correction</h5><p>Confirm this original attempt before recording it again.</p><button type="button" disabled={busy||pending.businessId!==context.businessId} onClick={()=>void recover(null)}>Check original return correction</button>{pending.businessId!==context.businessId&&<p>Open the original business to review this reference.</p>}{reviewed&&context.writeState!=='ready'&&<p>Posting is unavailable. You can still check the original result. Closing an unrecorded attempt needs active posting access.</p>}{reviewed&&context.writeState==='ready'&&<form onSubmit={event=>{event.preventDefault();const reason=value(new FormData(event.currentTarget),'review-note');if(financeAccountReviewReason(reason))void recover(reason);}}><label>Review note<textarea name="review-note" required maxLength={1000} disabled={busy}/></label><label className={styles.check}><input type="checkbox" required disabled={busy}/>I checked my records and want to close this unsaved attempt.</label><button disabled={busy||!customerUuid(context.recoveryEpoch)}>Close unsaved return correction attempt</button></form>}</aside>}
  {!pending&&!busy&&(blocked||selection&&!review)&&<button type="button" className="secondary" onClick={()=>void load()}>Reload return correction</button>}
  {review&&!pending&&<><dl className={styles.facts}><div><dt>Original return</dt><dd>{money(review.originalCents)} · {review.originalOn}</dd></div><div><dt>Still eligible for correction</dt><dd>{money(review.availableCents)}</dd></div><div><dt>Original Crest funds</dt><dd>{review.channelLabel}</dd></div><div><dt>Original supporting record</dt><dd>{review.evidence.reference}</dd></div></dl><p>{review.reason}</p><p className={styles.scope}>The original return, transaction reference and supporting record stay in history. Already corrected amounts cannot be restored again.</p></>}
  {review&&review.availableCents!=='0'&&options&&!ready&&!pending&&<p className={styles.scope}>Recording needs active accounting access and an open period on {actualOn}.</p>}
  {ready&&<form key={selection.settlementId+actualOn} hidden={draft!==null} className={styles.repaymentForm} onSubmit={prepare}><fieldset disabled={busy}><legend>Correct a return entered by mistake</legend><p>Use this only when no money actually moved and no personal designation took place. This restores the original contribution and Crest funds; it sends no transfer.</p><label>Correction amount ($)<input name="amount" required inputMode="decimal" autoComplete="off" maxLength={24}/></label><label>Supporting record<input type="file" onChange={event=>void identify(event.target.files?.[0])}/><small>The file stays on your device. Crest saves its name and fingerprint; keep the original with your records.</small></label>{proof&&<p className={styles.scope}>Supporting record: {proof.reference}</p>}<label>Why was this return recorded incorrectly?<textarea name="reason" required maxLength={1000}/></label><button disabled={!proof}>Review return correction</button></fieldset></form>}
  {draft&&selection&&draft.originalSettlementId===selection.settlementId&&draft.actualOn===actualOn&&<section className={styles.repaymentReview} aria-labelledby="owner-return-reversal-review-heading"><h5 id="owner-return-reversal-review-heading" ref={reviewHeading} tabIndex={-1}>Review {money(draft.custodySlices.reduce((sum,slice)=>sum+BigInt(slice.cents),0n).toString())} return correction</h5><p>Correction date: {draft.actualOn}</p><p>The selected original contribution and Crest funds will be restored. The recorded return and its original evidence stay in history.</p><p>Supporting record: {draft.evidence.reference}<br/>{draft.reason}</p><label className={styles.check}><input type="checkbox" checked={confirmed} disabled={busy||blocked} onChange={event=>setConfirmed(event.target.checked)}/>I verified that no money moved or personal designation took place. Record this correction once.</label><div className={styles.controls}><button type="button" className="secondary" disabled={busy||blocked} onClick={()=>{setDraft(null);setConfirmed(false);}}>Edit return correction</button><button type="button" disabled={busy||blocked||!confirmed} onClick={()=>void save()}>{busy?'Recording…':'Record return correction'}</button></div></section>}
 </section>;
}

