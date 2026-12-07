'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {AuthenticationError} from '../../../client/authentication';
import {createPendingOwnerActualReturnStore,pendingOwnerActualReturn} from '../../../client/pending-owner-actual-return';
import type {PendingOwnerActualReturn} from '../../../client/pending-owner-actual-return';
import {createPendingOwnerRepaymentStore} from '../../../client/pending-owner-repayment';
import {createPendingOwnerCapitalReturnStore} from '../../../client/pending-owner-capital-return';
import {createPendingOwnerFundingEditStore} from '../../../client/pending-owner-funding-edit';
import {createPendingOwnerReturnReversalStore} from '../../../client/pending-owner-return-reversal';
import {prepareOwnerActualReturn} from '../../../bookkeeping/owner-actual-return-contract';
import {financeAccountReviewReason} from '../../../bookkeeping/finance-account-contract';
import {customerUuid} from '../../../customer/customer-contract';
import type {OwnerReturnSelection} from './owner-return-reversal';
import {amount,dollars,value} from './opening-worksheet-fields';
import styles from './owner-money.module.css';

type Options=Awaited<ReturnType<typeof financeAccounts.ownerMoneyActionOptions>>;
type Review=Awaited<ReturnType<typeof financeAccounts.ownerReturnReview>>;
type Input=ReturnType<typeof prepareOwnerActualReturn>;
type Outcome=Awaited<ReturnType<typeof financeAccounts.recoverOwnerActualReturn>>;
const store=()=>createPendingOwnerActualReturnStore(window.sessionStorage);
const peers=()=>[createPendingOwnerRepaymentStore,createPendingOwnerCapitalReturnStore,createPendingOwnerFundingEditStore,createPendingOwnerReturnReversalStore].some(create=>create(window.sessionStorage).read()!==null);
const money=(cents:string)=>'$'+dollars(cents);

export function OwnerActualReturn({context,selection,actualOn,financeSequence,onBusy,onStale,onAccessDenied,onClose}:{context:FinanceAccountContext;selection:OwnerReturnSelection|null;actualOn:string|null;financeSequence:string|null;onBusy:(busy:boolean)=>void;onStale:()=>void;onAccessDenied:()=>void;onClose:()=>void}){
 const [options,setOptions]=useState<Options|null>(null),[review,setReview]=useState<Review|null>(null),[draft,setDraft]=useState<Input|null>(null);
 const [proof,setProof]=useState<{reference:string;sha256:string}|null>(null),[pending,setPending]=useState<PendingOwnerActualReturn|null>(null),[outcome,setOutcome]=useState<Outcome|null>(null);
 const [busy,setBusy]=useState(false),[checked,setChecked]=useState(false),[blocked,setBlocked]=useState(true),[absent,setAbsent]=useState(false),[received,setReceived]=useState(false),[contributed,setContributed]=useState(false);
 const [message,setMessage]=useState('Choose the original capital return to record money received back.');
 const request=useRef<AbortController|null>(null),generation=useRef(0),dirty=useRef(false),heading=useRef<HTMLHeadingElement>(null),status=useRef<HTMLParagraphElement>(null),reviewHeading=useRef<HTMLHeadingElement>(null);
 const begin=useCallback(()=>{if(request.current)return null;const c=new AbortController();request.current=c;setBusy(true);onBusy(true);return c;},[onBusy]);
 const finish=useCallback((c:AbortController)=>{if(request.current===c){request.current=null;setBusy(false);onBusy(false);}},[onBusy]);
 const clear=useCallback(()=>{request.current?.abort();request.current=null;generation.current++;dirty.current=false;setOptions(null);setReview(null);setDraft(null);setProof(null);setPending(null);setOutcome(null);setReceived(false);setContributed(false);setAbsent(false);setChecked(false);setBlocked(true);setBusy(false);onBusy(false);setMessage('Reload to review your private receipt records.');},[onBusy]);
 const failed=useCallback((error:unknown,text:string)=>{if(error instanceof AuthenticationError){clear();onAccessDenied();}else setMessage(text);status.current?.focus();},[clear,onAccessDenied]);
 const load=useCallback(async()=>{
  const c=begin();if(!c)return;
  try{
   const saved=store().read();setPending(saved);setBlocked(saved!==null);setAbsent(false);setOptions(null);setReview(null);setDraft(null);setProof(null);if(selection)setOutcome(null);setReceived(false);setContributed(false);generation.current++;dirty.current=false;
   if(saved){setMessage('Check the original receipt attempt before recording another owner-money action.');return;}
   if(peers()){setBlocked(true);setMessage('Review the interrupted owner-money action before recording this receipt.');return;}
   if(!selection||!actualOn||!financeSequence)return;
   const opts=await financeAccounts.ownerMoneyActionOptions(context,actualOn,c.signal),original=await financeAccounts.ownerReturnReview(context,selection.settlementId,actualOn,c.signal);c.signal.throwIfAborted();
   if(opts.financeSequence!==financeSequence||original.financeSequence!==financeSequence){setBlocked(true);onStale();return;}
   setOptions(opts);setReview(original);setMessage(original.flow!=='external'?'This record has no external capital transfer to receive back.':original.availableCents==='0'?'This original return is already fully resolved. Its history remains available.':opts.contributionMappingId===null?'Approve an owner contribution account in Accounting settings first.':!opts.channels.some(channel=>channel.ownerId===original.ownerId)?'Set up a receiving channel for this owner before recording the receipt.':opts.period?.state!=='open'?'Recording this receipt needs an open accounting period on the selected date.':'Record a later receipt using its actual incoming transaction evidence.');
  }catch(error){if(!c.signal.aborted){setBlocked(true);failed(error,'The receipt could not be reviewed. Keep any pending reference and reload.');}}
  finally{if(!c.signal.aborted)setChecked(true);finish(c);}
 },[begin,finish,context,selection,actualOn,financeSequence,onStale,failed]);
 useEffect(()=>{if(selection)heading.current?.focus();const frame=requestAnimationFrame(()=>void load());return()=>{cancelAnimationFrame(frame);const active=request.current;active?.abort();if(request.current===active)request.current=null;};},[selection,load]);
 useEffect(()=>{const hide=()=>{if(document.visibilityState==='hidden')clear();},restore=(event:PageTransitionEvent)=>{if(event.persisted)clear();};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',restore);return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',restore);};},[clear]);
 async function identify(file:File|undefined){
  const current=++generation.current;setProof(null);if(!file)return;if(file.size<1||file.size>12*1024*1024){setMessage('Choose a supporting record up to 12 MB.');return;}
  let bytes:Uint8Array|undefined;try{const buffer=await file.arrayBuffer();bytes=new Uint8Array(buffer);const hash=await crypto.subtle.digest('SHA-256',buffer);if(current===generation.current&&document.visibilityState!=='hidden')setProof({reference:Array.from(file.name.trim()).slice(0,200).join(''),sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')});}catch{if(current===generation.current)setMessage('The supporting record could not be identified. Choose it again.');}finally{bytes?.fill(0);}
 }
 const channels=options?.channels.filter(channel=>channel.ownerId===review?.ownerId)??[];
 const ready=selection&&review&&review.settlementId===selection.settlementId&&review.flow==='external'&&options&&review.actualOn===actualOn&&options.actualOn===actualOn&&review.financeSequence===financeSequence&&options.financeSequence===financeSequence&&review.availableCents!=='0'&&channels.length>0&&!blocked&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&options.period?.state==='open'&&options.contributionMappingId!==null;
 function prepare(event:FormEvent<HTMLFormElement>){event.preventDefault();try{
  if(!ready||!proof||!context.recoveryEpoch||store().read()!==null||peers())throw Error();
  const form=new FormData(event.currentTarget),channel=channels.find(row=>row.id===value(form,'channel'));if(!channel||value(form,'election')!=='contribution')throw Error();
  setDraft(prepareOwnerActualReturn(review,{reference:{operationId:crypto.randomUUID(),recoveryEpoch:context.recoveryEpoch,receiptId:crypto.randomUUID(),contributionLotId:crypto.randomUUID(),custodyLotId:crypto.randomUUID()},channelId:channel.id,channelVersion:channel.version,receivedCents:amount(value(form,'amount')),fundingElection:'contribution',externalIdentity:{namespace:value(form,'namespace'),id:value(form,'transaction'),rawReference:value(form,'reference')},evidence:proof,reason:value(form,'reason'),confirmedReceived:true,confirmedContribution:true}));setReceived(false);setContributed(false);setMessage('Review the incoming receipt and your separate contribution election.');requestAnimationFrame(()=>reviewHeading.current?.focus());
 }catch{setMessage('Check the amount, receiving channel, transaction evidence and contribution election. Nothing was sent.');status.current?.focus();}}
 async function save(){
  if(!ready||!draft||!received||!contributed||draft.originalSettlementId!==selection.settlementId||draft.actualOn!==actualOn)return;const c=begin();if(!c)return;let submitted=false;
  try{
   if(peers())throw Error();const entry=pendingOwnerActualReturn({schemaVersion:1,businessId:context.businessId,binding:context.binding,reference:draft.reference});store().write(entry);setPending(entry);setBlocked(true);submitted=true;
   const result=await financeAccounts.saveOwnerActualReturn(context,draft,c.signal);c.signal.throwIfAborted();
   if(result.state==='committed'){store().clear(entry);setPending(null);setDraft(null);setProof(null);setOutcome(result);dirty.current=false;setMessage('Money received back recorded as a new contribution. Reload owner money to review it.');onStale();}else setMessage('The original reference conflicts with another save. Keep it pending and check the original result.');
  }catch(error){if(!c.signal.aborted){setBlocked(true);setDraft(null);setProof(null);setOptions(null);setReview(null);generation.current++;onStale();failed(error,submitted?'The receipt outcome is not confirmed. Keep its reference and check the original save.':'The original reference could not be retained. No receipt request was sent.');}}
  finally{finish(c);}
 }
 async function recover(reason:string|null){
  if(!pending||pending.businessId!==context.businessId)return;const c=begin();if(!c)return;
  try{store().require(pending);const result=await financeAccounts.recoverOwnerActualReturn(context,pending.reference,reason,c.signal);c.signal.throwIfAborted();
   if(result.state==='committed'||result.state==='retired'){store().clear(pending);setPending(null);setOutcome(result);setAbsent(false);dirty.current=false;setMessage(result.state==='committed'?'The original receipt was recorded. Reload owner money to review it.':'The unrecorded receipt attempt was closed.');onStale();}
   else if(result.state==='absent'){setAbsent(true);setMessage('No completed receipt was found. Check your records before closing this unsaved attempt.');}
   else{setAbsent(false);setMessage('Keep the original reference pending. Its result needs review before another receipt is recorded.');}
  }catch(error){if(!c.signal.aborted){setAbsent(false);failed(error,'The original result could not be confirmed. Keep its reference and check again.');}}
  finally{finish(c);}
 }
 if(!selection&&!pending&&!outcome&&(!checked||!blocked))return null;
 return <section className={styles.repayment} aria-labelledby="owner-actual-return-heading" aria-busy={busy}>
  <header><h4 id="owner-actual-return-heading" ref={heading} tabIndex={-1}>Money received back</h4>{selection&&<button type="button" className="secondary" disabled={busy} onClick={()=>{if(!dirty.current||pending||window.confirm('Discard this unsaved receipt draft?'))onClose();}}>Close receipt</button>}</header>
  <p ref={status} role="status" tabIndex={-1}>{message}</p>
  {outcome?.state==='committed'&&<p className={styles.confirmation}>Confirmed receipt: {money(outcome.receipt.cents)} · {outcome.receipt.actualOn}. A new contribution and business-money record retain this incoming receipt.</p>}
  {outcome?.state==='retired'&&<p className={styles.confirmation}>The original unsaved attempt was closed without changing your accounts.</p>}
  {pending&&<aside className={styles.pending}><h5>Review an interrupted receipt</h5><p>Check this original attempt before recording it again.</p><button type="button" disabled={busy||pending.businessId!==context.businessId} onClick={()=>void recover(null)}>Check original receipt</button>{pending.businessId!==context.businessId&&<p>Open the original business to review this reference.</p>}{absent&&context.writeState!=='ready'&&<p>You can check the original result while posting is paused. Closing an unsaved attempt needs active posting access.</p>}{absent&&context.writeState==='ready'&&<form onSubmit={event=>{event.preventDefault();const reason=value(new FormData(event.currentTarget),'review-note');if(financeAccountReviewReason(reason))void recover(reason);}}><label>Review note<textarea name="review-note" required maxLength={1000} disabled={busy}/></label><label className={styles.check}><input type="checkbox" required disabled={busy}/>I checked my records and want to close this unsaved attempt.</label><button disabled={busy||!customerUuid(context.recoveryEpoch)}>Close unsaved receipt attempt</button></form>}</aside>}
  {!pending&&!busy&&(blocked||selection&&!review)&&<button type="button" className="secondary" onClick={()=>void load()}>Reload receipt review</button>}
  {review&&!pending&&<dl className={styles.facts}><div><dt>Original capital return</dt><dd>{money(review.originalCents)} · {review.originalOn}</dd></div><div><dt>Still unresolved</dt><dd>{money(review.availableCents)}</dd></div><div><dt>Receipt date</dt><dd>{actualOn}</dd></div></dl>}
  {ready&&<form key={selection.settlementId+actualOn} hidden={draft!==null} className={styles.repaymentForm} onSubmit={prepare} onChange={()=>{dirty.current=true;}}><fieldset disabled={busy}><legend>Record the incoming money</legend><p>This records a later receipt and a new contribution. The original return and its consumed amounts remain in history. No transfer is sent.</p><label>Amount received ($)<input name="amount" required inputMode="decimal" autoComplete="off" maxLength={24}/></label><label>Received into<select name="channel" aria-label="Received into" required defaultValue=""><option value="" disabled>Choose a receiving channel</option>{channels.map(channel=><option key={channel.id} value={channel.id}>{channel.label}</option>)}</select></label><label>Bank or payment provider<input name="namespace" required pattern="[A-Za-z0-9][A-Za-z0-9_.-]{0,79}" maxLength={80}/></label><label>Incoming transaction ID<input name="transaction" required maxLength={200} autoComplete="off"/></label><label>Transaction reference<textarea name="reference" required maxLength={1000}/></label><label>Supporting record<input type="file" aria-label="Supporting record" aria-describedby="owner-actual-return-evidence-note" onChange={event=>void identify(event.target.files?.[0])}/><small id="owner-actual-return-evidence-note">The file stays on your device. Crest retains its name and fingerprint; keep the original with your records.</small></label>{proof&&<p className={styles.scope}>{proof.reference}</p>}<label>Treat this receipt as<select name="election" aria-label="Treat this receipt as" required defaultValue=""><option value="" disabled>Choose the funding treatment</option><option value="contribution">A new owner contribution</option></select></label><p className={styles.scope}>Other treatments need a separate supported workflow. Only choose a contribution when that is your intended treatment.</p><label>Receipt and contribution explanation<textarea name="reason" required maxLength={1000}/></label><button disabled={!proof}>Review incoming receipt</button></fieldset></form>}
  {draft&&selection&&draft.originalSettlementId===selection.settlementId&&draft.actualOn===actualOn&&<section className={styles.repaymentReview} aria-labelledby="owner-actual-return-review-heading"><h5 id="owner-actual-return-review-heading" ref={reviewHeading} tabIndex={-1}>Review {money(draft.receivedCents)} received</h5><dl className={styles.facts}><div><dt>Received on</dt><dd>{draft.actualOn}</dd></div><div><dt>Received into</dt><dd>{channels.find(channel=>channel.id===draft.channelId)?.label}</dd></div><div><dt>Incoming transaction</dt><dd>{draft.externalIdentity.namespace} · {draft.externalIdentity.id}</dd></div><div><dt>Funding treatment</dt><dd>New owner contribution</dd></div></dl><p>{draft.externalIdentity.rawReference}</p><p>Evidence: {draft.evidence.reference}<br/>{draft.reason}</p><label className={styles.check}><input type="checkbox" checked={received} disabled={busy||blocked} onChange={event=>setReceived(event.target.checked)}/>I verified that this money was actually received on the recorded date.</label><label className={styles.check}><input type="checkbox" checked={contributed} disabled={busy||blocked} onChange={event=>setContributed(event.target.checked)}/>I explicitly elect to record it as a new owner contribution.</label><div className={styles.controls}><button type="button" className="secondary" disabled={busy||blocked} onClick={()=>{setDraft(null);setReceived(false);setContributed(false);}}>Edit receipt</button><button type="button" disabled={busy||blocked||!received||!contributed} onClick={()=>void save()}>{busy?'Recording…':'Record received contribution'}</button></div></section>}
 </section>;
}
