'use client';
import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {financePendingInventory} from '../../../client/finance-pending-inventory';
import {createPendingUnclassifiedResolutionStore,pendingUnclassifiedResolution} from '../../../client/pending-unclassified-resolution';
import type {PendingUnclassifiedResolution} from '../../../client/pending-unclassified-resolution';
import {parseUnclassifiedDistributionRequest} from '../../../bookkeeping/unclassified-distribution-contract';
import {unclassifiedResolutionReferenceForSave} from '../../../bookkeeping/unclassified-resolution-reference';
import type {parseUnclassifiedMoneyRequest} from '../../../bookkeeping/unclassified-money-contract';
import {amount,dollars,value} from './opening-worksheet-fields';
import styles from './unclassified-money.module.css';

type Props={context:FinanceAccountContext;original:ReturnType<typeof parseUnclassifiedMoneyRequest>|null;remaining:string|null;onChanged:()=>Promise<void>;onLockChange:(locked:boolean)=>void};
type Draft=ReturnType<typeof parseUnclassifiedDistributionRequest>;
export function UnclassifiedDistributionEditor({context,original,remaining,onChanged,onLockChange}:Props){
 const [pending,setPending]=useState<PendingUnclassifiedResolution|null>(null),[invalid,setInvalid]=useState(false),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const [draft,setDraft]=useState<Draft|null>(null),[mappingCode,setMappingCode]=useState(''),[confirmed,setConfirmed]=useState(false),[formKey,setFormKey]=useState(0),[message,setMessage]=useState('');
 const [absent,setAbsent]=useState(false),[retireReason,setRetireReason]=useState(''),[retireConfirmed,setRetireConfirmed]=useState(false);
 const request=useRef<AbortController|null>(null),status=useRef<HTMLParagraphElement>(null),review=useRef<HTMLHeadingElement>(null),amountField=useRef<HTMLInputElement>(null);
 const store=()=>createPendingUnclassifiedResolutionStore(window.sessionStorage);
 useEffect(()=>{const frame=requestAnimationFrame(()=>{try{const entry=store().read();if(entry&&entry.businessId!==context.businessId)throw Error();setPending(entry);}catch{setInvalid(true);setMessage('The earlier classification reference could not be read. Reload your workspace before recording another financial change.');}});return()=>{cancelAnimationFrame(frame);request.current?.abort();};},[context.businessId]);
 useEffect(()=>{onLockChange(busy||dirty||!!pending||invalid);},[busy,dirty,pending,invalid,onLockChange]);
 useEffect(()=>()=>onLockChange(false),[onLockChange]);
 useEffect(()=>{if(draft){review.current?.focus({preventScroll:true});review.current?.scrollIntoView({block:'start',behavior:'instant'});}},[draft]);
 useEffect(()=>{if(!dirty)return;const leave=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',leave);return()=>window.removeEventListener('beforeunload',leave);},[dirty]);
 async function fresh(signal:AbortSignal){const current=await financeAccounts.context(signal);if(current.businessId!==context.businessId||current.binding!==context.binding||!current.unclassifiedResolutionReferences176)throw Error('CLASSIFICATION_SCOPE_CHANGED');return current;}
 function clearDraft(){setDraft(null);setConfirmed(false);setDirty(false);setFormKey(n=>n+1);}
 function canStart(){const inventory=financePendingInventory(window.sessionStorage);if(inventory.state!=='checked'||inventory.items.length||store().read()!==null)throw Error('PENDING_CLASSIFICATION_REVIEW_REQUIRED');}
 async function prepare(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy||pending||invalid||!original||remaining===null)return;const form=new FormData(event.currentTarget),controller=new AbortController();request.current=controller;setBusy(true);setMessage('Checking the open month, owner account and latest classification history…');
  try{
   canStart();const cents=amount(value(form,'distribution-amount')),effectiveOn=value(form,'distribution-on'),reason=value(form,'distribution-reason'),file=form.get('distribution-file');
   if(BigInt(cents)<=0n||BigInt(cents)>BigInt(remaining))throw Error('AMOUNT_REQUIRED');
   if(!(file instanceof File)||!file.size||file.size>16777216)throw Error('EVIDENCE_REQUIRED');
   const current=await fresh(controller.signal);if(current.writeState!=='ready'||!current.recoveryEpoch)throw Error('ACCOUNTING_PAUSED');
   const [period,mapping,history]=await Promise.all([financeAccounts.unclassifiedResolutionPeriod(current,original.reference.itemId,effectiveOn,controller.signal),financeAccounts.mappingAt(current,'owner_draw',effectiveOn,controller.signal),financeAccounts.unclassifiedOutflowHistory(current,original,controller.signal)]);
   controller.signal.throwIfAborted();if(!mapping||BigInt(cents)>BigInt(history.capacity.unresolvedCents))throw Error('CLASSIFICATION_CHANGED');
   const bytes=new Uint8Array(await file.arrayBuffer());let sha256:string;try{sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('');}finally{bytes.fill(0);}
   controller.signal.throwIfAborted();const body=parseUnclassifiedDistributionRequest({schemaVersion:1,businessId:context.businessId,reference:{operationId:crypto.randomUUID(),recoveryEpoch:current.recoveryEpoch,resolutionId:crypto.randomUUID()},itemId:original.reference.itemId,action:'classify',cents,effectiveOn,expectedGeneration:period.expectedGeneration,ownerMappingId:mapping.id,historySha256:history.historySha256,expectedRevision:history.revision,reversesId:null,originalSourceSha256:null,evidence:{reference:file.name,sha256},reason},context.businessId);
   setDraft(body);setMappingCode(mapping.accountCode??'');setConfirmed(false);setMessage('Review the amount and confirm when ready.');
  }catch{if(!controller.signal.aborted){setMessage('Review the amount, date, supporting file and owner-distribution account. The month must be open and the amount must fit the latest unclassified balance. Nothing has been posted.');status.current?.focus();}}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }
 async function save(){
  if(busy||!draft||!confirmed||pending||invalid)return;const controller=new AbortController();request.current=controller;setBusy(true);let retained:PendingUnclassifiedResolution|null=null;
  try{
   canStart();const current=await fresh(controller.signal);if(current.recoveryEpoch!==draft.reference.recoveryEpoch||current.writeState!=='ready')throw Error('CLASSIFICATION_SCOPE_CHANGED');
   const entry=pendingUnclassifiedResolution({schemaVersion:1,businessId:context.businessId,binding:context.binding,original:unclassifiedResolutionReferenceForSave('distribution',draft,context.businessId)});store().write(entry);retained=entry;setPending(entry);
   const result=await financeAccounts.saveUnclassifiedResolution(current,'distribution',draft,controller.signal);controller.signal.throwIfAborted();store().require(entry);if(result.state!=='committed')throw Error('ORIGINAL_CLASSIFICATION_REQUIRED');store().clear(entry);setPending(null);clearDraft();setMessage('Owner distribution recorded. The original bank withdrawal was not recorded again.');await onChanged();
  }catch{if(!controller.signal.aborted){setMessage(retained?'The result is not confirmed. Check the original classification below before recording anything else.':'The classification was not submitted. Check your sign-in and any interrupted financial changes.');if(retained)clearDraft();status.current?.focus();}}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }
 async function recover(retire=false){
  if(busy||!pending||invalid||retire&&(!absent||!retireConfirmed||!retireReason.trim()))return;const entry=pending,controller=new AbortController();request.current=controller;setBusy(true);setAbsent(false);
  try{
   store().require(entry);const current=await fresh(controller.signal),result=await financeAccounts.recoverUnclassifiedResolution(current,entry.original,controller.signal,retire?retireReason:undefined);controller.signal.throwIfAborted();store().require(entry);
   if(result.state==='committed'||result.state==='retired'){store().clear(entry);setPending(null);setRetireConfirmed(false);setRetireReason('');clearDraft();setMessage(result.state==='committed'?'The original classification was recorded. No replacement was submitted.':'The absent attempt is closed. Review the current record before preparing a new classification.');await onChanged();}
   else if(result.state==='absent'||result.state==='review_required'){setAbsent(true);setMessage('No saved result was found for this attempt. Confirm your review and close this attempt before preparing a replacement.');}
   else setMessage('This reference conflicts with another operation. Keep the reference and review the record before making another financial change.');
  }catch{if(!controller.signal.aborted)setMessage('The original result could not be verified. Keep this reference and check again when your connection and sign-in are ready.');}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }
 if(!pending&&!invalid&&(!original||remaining===null)&&!message)return null;
 return <div className={styles.directory}>
  <p className={styles.status} role="status" aria-live="polite" ref={status} tabIndex={-1}>{message}</p>
  {pending?<div className={styles.recovery}><h4>Check interrupted classification</h4><p>An earlier classification needs an original-result check. A lost response does not mean the save failed.</p><button type="button" disabled={busy} onClick={()=>void recover()}>{busy?'Checking…':'Check classification result'}</button>{absent&&<><label htmlFor="classification-retire-reason">Why are you closing this attempt?<textarea id="classification-retire-reason" maxLength={1000} value={retireReason} onChange={event=>setRetireReason(event.target.value)}/></label><label className={styles.confirmation}><input type="checkbox" checked={retireConfirmed} onChange={event=>setRetireConfirmed(event.target.checked)}/>I reviewed the original result and want to close this absent attempt.</label><button type="button" className="secondary" disabled={busy||!retireConfirmed||!retireReason.trim()} onClick={()=>void recover(true)}>Close absent classification attempt</button></>}</div>:!invalid&&original&&remaining!==null&&context.writeState==='ready'&&BigInt(remaining)>0n&&<>
   {!draft&&<><h4>Record an owner distribution</h4><p className={styles.explanation}>Use this for money you took for personal use. It explains the recorded withdrawal without creating another bank withdrawal.</p></>}
   <form key={formKey} className={styles.form} hidden={!!draft} onSubmit={event=>void prepare(event)} onChange={()=>setDirty(true)}>
    <fieldset disabled={busy}><legend>Distribution details</legend><div className={styles.fields}>
     <div><label htmlFor="distribution-amount">Personal-use amount ($)</label><input id="distribution-amount" name="distribution-amount" ref={amountField} required inputMode="decimal" autoComplete="off" defaultValue={dollars(remaining)} aria-describedby="distribution-available"/><small id="distribution-available">Up to ${dollars(remaining)} remains unclassified.</small></div>
     <div><label htmlFor="distribution-on">Classification date</label><input id="distribution-on" name="distribution-on" type="date" required min={original.actualOn} defaultValue={original.actualOn}/></div>
     <div className={styles.wide}><label htmlFor="distribution-reason">Why was this a personal withdrawal?</label><textarea id="distribution-reason" name="distribution-reason" required maxLength={1000}/></div>
     <div className={styles.wide}><label htmlFor="distribution-file">Supporting file</label><input id="distribution-file" name="distribution-file" type="file" required aria-describedby="distribution-file-help"/><small id="distribution-file-help">Keep the original file. This step records its name and fingerprint; it does not upload the file. Maximum 16 MB.</small></div>
    </div></fieldset><div className={styles.actions}><button type="submit" disabled={busy}>{busy?'Checking details…':'Review owner distribution'}</button>{dirty&&<button type="button" className="secondary" disabled={busy} onClick={()=>{clearDraft();setMessage('Classification draft discarded. Nothing was posted.');}}>Discard classification draft</button>}</div>
   </form>
   {draft&&<div className={styles.review}><h4 ref={review} tabIndex={-1}>Review owner distribution</h4><dl><div><dt>Personal-use amount</dt><dd>${dollars(draft.cents)}</dd></div><div><dt>Classification date</dt><dd>{draft.effectiveOn}</dd></div><div><dt>Account</dt><dd>Owner distributions · {mappingCode}</dd></div><div><dt>Supporting file</dt><dd>{draft.evidence.reference}</dd></div><div><dt>Reason</dt><dd>{draft.reason}</dd></div></dl><p>The original money movement stays unchanged. This records an accounting classification with its own history.</p><label className={styles.confirmation}><input type="checkbox" checked={confirmed} disabled={busy} onChange={event=>setConfirmed(event.target.checked)}/>I confirm this was for my personal use and the amount is correct.</label><div className={styles.actions}><button type="button" disabled={busy||!confirmed} onClick={()=>void save()}>{busy?'Recording…':'Record owner distribution'}</button><button type="button" className="secondary" disabled={busy} onClick={()=>{setDraft(null);setConfirmed(false);requestAnimationFrame(()=>amountField.current?.focus());}}>Back to distribution details</button></div></div>}
  </>}
 </div>;
}
