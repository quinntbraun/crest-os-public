'use client';
import {ManualCapitalRecognition} from './manual-capital-recognition';
import {createPendingCapitalRecognitionStore} from '../../../client/pending-capital-recognition';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {financePendingInventory} from '../../../client/finance-pending-inventory';
import {readDatedMoneyChannel} from '../../../client/dated-money-channel';
import {createPendingUnclassifiedOutflowStore,pendingUnclassifiedOutflow} from '../../../client/pending-unclassified-outflow';
import type {PendingUnclassifiedOutflow} from '../../../client/pending-unclassified-outflow';
import {SignInLink} from '../../sign-in-link';
import {amount,dollars,value} from './opening-worksheet-fields';
import styles from './unclassified-money.module.css';
import {UnclassifiedDistributionEditor} from './unclassified-distribution-editor';
import {createPendingUnclassifiedResolutionStore} from '../../../client/pending-unclassified-resolution';

type Props={context:FinanceAccountContext};
type Options=Awaited<ReturnType<typeof financeAccounts.unclassifiedOutflowOptions>>;
type Channel=Awaited<ReturnType<typeof financeAccounts.moneyChannels>>['rows'][number];
type Reviewed=Awaited<ReturnType<typeof financeAccounts.reviewUnclassifiedOutflow>>;
type Directory=Awaited<ReturnType<typeof financeAccounts.unclassifiedOutflowDirectory>>;
type History=Awaited<ReturnType<typeof financeAccounts.unclassifiedOutflowHistory>>;
const causeLabels={owner_distribution:'Owner distribution',ordinary_expense:'Business expense',fixed_asset:'Fixed asset',prepaid:'Prepaid cost',bank_error_return:'Bank error return',payable_settlement:'Supplier payment',transfer_dispatch:'Business transfer',debt_principal:'Debt principal',tax_payable_settlement:'Tax payment'} as const;
const store=()=>createPendingUnclassifiedOutflowStore(window.sessionStorage);
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const money=(cents:string)=>'$'+dollars(cents).replace(/\B(?=(\d{3})+(?!\d))/g,',');

export function UnclassifiedMoney({context}:Props){return <UnclassifiedMoneyContent key={context.businessId+context.binding+context.writeState} context={context}/>;}
function UnclassifiedMoneyContent({context}:Props){
 const [options,setOptions]=useState<Options|null>(null),[channels,setChannels]=useState<Channel[]>([]),[more,setMore]=useState(false),[pending,setPending]=useState<PendingUnclassifiedOutflow|null>(null);
 const [proof,setProof]=useState<{reference:string;sha256:string}|null>(null),[review,setReview]=useState<Reviewed|null>(null),[saved,setSaved]=useState<Reviewed|null>(null);
 const [busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[blocked,setBlocked]=useState(true),[confirmed,setConfirmed]=useState(false),[dirty,setDirty]=useState(false),[formKey,setFormKey]=useState(0);
 const [message,setMessage]=useState('Load your accounts to record an unexplained withdrawal or check an interrupted save.');
 const [records,setRecords]=useState<Directory|null>(null),[selected,setSelected]=useState<Reviewed|null>(null),[history,setHistory]=useState<History|null>(null),[classificationLock,setClassificationLock]=useState(false),[recognitionLock,setRecognitionLock]=useState(false);
 const [recordAfter,setRecordAfter]=useState<string|null>(null),[recordBack,setRecordBack]=useState<(string|null)[]>([]);
 const classificationLocked=classificationLock||recognitionLock;
 const request=useRef<AbortController|null>(null),generation=useRef(0),status=useRef<HTMLParagraphElement>(null),reviewHeading=useRef<HTMLHeadingElement>(null),historyHeading=useRef<HTMLHeadingElement>(null),savedHeading=useRef<HTMLHeadingElement>(null),detailsField=useRef<HTMLSelectElement>(null);
 const clearPrivate=useCallback(()=>{request.current?.abort();request.current=null;generation.current++;setRecognitionLock(false);setClassificationLock(false);setOptions(null);setChannels([]);setMore(false);setPending(null);setProof(null);setReview(null);setSaved(null);setRecords(null);setRecordAfter(null);setRecordBack([]);setSelected(null);setHistory(null);setConfirmed(false);setBusy(false);setLoaded(false);setBlocked(true);setDirty(false);setFormKey(n=>n+1);setMessage('Reload to review your private accounting records.');},[]);
 useEffect(()=>{const hide=()=>{if(document.visibilityState==='hidden')clearPrivate();},restore=(event:PageTransitionEvent)=>{if(event.persisted)clearPrivate();};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',clearPrivate);window.addEventListener('pageshow',restore);return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',clearPrivate);window.removeEventListener('pageshow',restore);clearPrivate();};},[clearPrivate]);
 useEffect(()=>{if(!dirty)return;const leave=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',leave);return()=>window.removeEventListener('beforeunload',leave);},[dirty]);
 useEffect(()=>{if(review){reviewHeading.current?.focus({preventScroll:true});reviewHeading.current?.scrollIntoView({block:'start',behavior:'instant'});}},[review]);
 useEffect(()=>{if(history){historyHeading.current?.focus({preventScroll:true});historyHeading.current?.scrollIntoView({block:'start',behavior:'instant'});}},[history]);
 useEffect(()=>{if(saved){savedHeading.current?.focus({preventScroll:true});savedHeading.current?.scrollIntoView({block:'start',behavior:'instant'});}},[saved]);
 function backToDetails(){setReview(null);setConfirmed(false);detailsField.current?.focus({preventScroll:true});detailsField.current?.scrollIntoView({block:'center',behavior:'instant'});}
 function inventory(){const result=financePendingInventory(window.sessionStorage);if(result.state!=='checked'||result.items.some(item=>item.id!=='unclassified-outflow'&&item.id!=='unclassified-resolution'&&item.id!=='capital-recognition'))throw Error('PENDING_REVIEW_REQUIRED');return result;}
 async function load(){
  if(busy||dirty)return;const active=++generation.current,controller=new AbortController();request.current?.abort();request.current=controller;setBusy(true);setBlocked(true);setMessage('Checking your accounts and saved-operation references…');
  try{
   inventory();const original=store().read();if(original&&original.businessId!==context.businessId)throw Error('PENDING_BUSINESS_REQUIRED');
   const fresh=await financeAccounts.unclassifiedOutflowOptions(context,controller.signal);
   const page=await financeAccounts.moneyChannels(context,null,controller.signal);
   if(active!==generation.current||controller.signal.aborted)return;
   setOptions(fresh);setChannels(page.rows);setMore(page.hasMore);setPending(original);setLoaded(true);setBlocked(false);
   setMessage(original?'An earlier save needs review. Check its original result before recording anything else.':fresh.writeState==='paused'?'Accounting is paused. Saved originals can still be checked; new withdrawals remain unavailable.':'Ready. Record only a withdrawal confirmed on the actual account.');
  }catch{if(active===generation.current)setMessage('Accounts could not be loaded. Check your connection and sign-in, and review any interrupted financial saves.');}
  finally{if(active===generation.current)setBusy(false);}
 }
 async function loadMore(){
  if(!more||busy||!channels.length)return;const active=generation.current,controller=new AbortController();request.current=controller;setBusy(true);
  try{const page=await financeAccounts.moneyChannels(context,channels[channels.length-1]!.channelId,controller.signal);if(active===generation.current&&!controller.signal.aborted){setChannels(previous=>[...previous,...page.rows]);setMore(page.hasMore);}}
  catch{if(active===generation.current)setMessage('More accounts could not be loaded. Try loading the remaining accounts again.');}finally{if(active===generation.current)setBusy(false);}
 }
 async function identify(file:File|undefined){
  const active=++generation.current;request.current?.abort();setBusy(false);setProof(null);setReview(null);setConfirmed(false);if(!file)return;
  if(file.size<1||file.size>12*1024*1024){setMessage('Choose a supporting statement or notice up to 12 MB.');return;}
  let bytes:Uint8Array|undefined;
  try{const buffer=await file.arrayBuffer();bytes=new Uint8Array(buffer);const digest=await crypto.subtle.digest('SHA-256',buffer);if(active===generation.current&&document.visibilityState!=='hidden')setProof({reference:file.name.slice(0,200),sha256:Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')});}
  catch{if(active===generation.current)setMessage('The document could not be identified. Choose it again.');}finally{bytes?.fill(0);}
 }
 async function loadRecords(after:string|null,back=false){
  if(!options||busy||classificationLocked)return;const active=generation.current,controller=new AbortController();request.current=controller;setBusy(true);setMessage('Loading recorded withdrawals…');
  try{const page=await financeAccounts.unclassifiedOutflowDirectory(context,options.ownerActorId,after,controller.signal);if(active===generation.current&&!controller.signal.aborted){setRecordBack(previous=>back?previous.slice(0,-1):after===null?[]:[...previous,recordAfter]);setRecordAfter(after);setRecords(page);setSelected(null);setHistory(null);setMessage(page.rows.length?'Recorded withdrawals loaded. Open a record to review its classification history.':'No more recorded withdrawals.');}}
  catch{if(active===generation.current)setMessage('Recorded withdrawals could not be loaded. Keep your draft and check your connection or sign-in.');}finally{if(active===generation.current)setBusy(false);}
 }
 async function loadHistory(original:Reviewed,afterClassification=false){
  if(busy||classificationLocked&&!afterClassification)return;const active=generation.current,controller=new AbortController();request.current=controller;setBusy(true);setSelected(original);setHistory(null);setMessage('Checking the saved classification history…');
  try{const result=await financeAccounts.unclassifiedOutflowHistory(context,original,controller.signal);if(active===generation.current&&!controller.signal.aborted){setHistory(result);setMessage('Classification history loaded. These totals describe this recorded withdrawal.');}}
  catch{if(active===generation.current)setMessage('Classification history could not be verified. The recorded withdrawal remains unchanged.');}finally{if(active===generation.current)setBusy(false);}
 }
 async function prepare(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!options||busy||blocked||pending||!proof||!context.recoveryEpoch||options.writeState!=='ready')return;
  const active=generation.current,controller=new AbortController();request.current=controller;setBusy(true);setReview(null);setConfirmed(false);setSaved(null);
  try{
   inventory();if(store().read()!==null||createPendingUnclassifiedResolutionStore(window.sessionStorage).read()!==null||createPendingCapitalRecognitionStore(window.sessionStorage).read()!==null)throw Error('PENDING_REVIEW_REQUIRED');const form=new FormData(event.currentTarget),selected=channels.find(row=>row.channelId===value(form,'channel'));
   if(!selected||selected.ownershipScope!=='dedicated_business')throw Error('CHANNEL_REQUIRED');
   const cents=amount(value(form,'amount'));if(BigInt(cents)<=0n)throw Error('AMOUNT_REQUIRED');
   const actualOn=value(form,'actualOn'),reference=value(form,'external-reference'),reason=value(form,'reason');
   const channel=await readDatedMoneyChannel(selected.channelId,actualOn,before=>financeAccounts.moneyChannelHistory(context,selected.channelId,before,controller.signal));
   if(!channel.active||active!==generation.current||controller.signal.aborted)throw Error('CHANNEL_REQUIRED');
   const draft={schemaVersion:1,businessId:context.businessId,reference:{operationId:crypto.randomUUID(),recoveryEpoch:context.recoveryEpoch,itemId:crypto.randomUUID(),fundingOriginId:null},kind:'outflow',actualOn,channel:{channelId:channel.channelId,version:channel.version},cents,externalEvidence:{envelopeId:crypto.randomUUID(),identity:{namespace:'statement_reference',id:reference},rawReference:reference,confirmedOn:actualOn,signedCents:(-BigInt(cents)).toString(),providerStatus:'confirmed',evidence:proof},approval:{actorId:options.ownerActorId,evidence:proof},resolutionTask:{taskId:crypto.randomUUID(),assignedActorId:options.ownerActorId,dueOn:value(form,'dueOn'),reason:value(form,'follow-up')},reason};
   const reviewed=await financeAccounts.reviewUnclassifiedOutflow(context,options.ownerActorId,draft,controller.signal);
   if(active===generation.current&&!controller.signal.aborted){setReview(reviewed);setMessage('Review the withdrawal and follow-up before saving. Its final classification will remain open.');}
  }catch{if(active===generation.current){setMessage('Review could not be completed. Check the date, open accounting period, account, amount, evidence and follow-up. Nothing has been submitted.');status.current?.focus();}}
  finally{if(active===generation.current)setBusy(false);}
 }
 async function save(){
  if(!review||!options||!confirmed||busy||pending||blocked||classificationLocked)return;
  const active=generation.current,controller=new AbortController();request.current=controller;setBusy(true);let retained:PendingUnclassifiedOutflow|null=null;
  try{
   inventory();if(createPendingUnclassifiedResolutionStore(window.sessionStorage).read()!==null||createPendingCapitalRecognitionStore(window.sessionStorage).read()!==null)throw Error('PENDING_REVIEW_REQUIRED');const entry=pendingUnclassifiedOutflow({schemaVersion:1,businessId:context.businessId,binding:context.binding,operation:review.reference});store().write(entry);retained=entry;setPending(entry);
   const result=await financeAccounts.saveUnclassifiedOutflow(context,options.ownerActorId,review,controller.signal);
   if(result.state!=='committed')throw Error('ORIGINAL_REVIEW_REQUIRED');store().clear(retained);
   if(active===generation.current&&!controller.signal.aborted){setSaved(result.receipt.body);setPending(null);setReview(null);setProof(null);setRecords(null);setConfirmed(false);setDirty(false);setFormKey(n=>n+1);setMessage('Withdrawal recorded once. Its classification and follow-up remain open.');}
  }catch{if(active===generation.current){setMessage(retained?'The result is not confirmed. Check the original save below before doing anything else.':'The save was not started. Review interrupted saves and try again.');setBlocked(!retained);}}
  finally{if(active===generation.current)setBusy(false);}
 }
 async function recover(reason?:string){
  if(!options||!pending||busy)return;const active=generation.current,controller=new AbortController();request.current=controller;setBusy(true);
  try{
   inventory();store().require(pending);const result=await financeAccounts.recoverUnclassifiedOutflow(context,options.ownerActorId,pending.operation,controller.signal,reason);
   if(result.state==='committed'||result.state==='retired'){
    store().clear(pending);if(active===generation.current&&!controller.signal.aborted){setPending(null);setReview(null);setProof(null);setDirty(false);setFormKey(n=>n+1);setSaved(result.state==='committed'?result.receipt.body:null);setMessage(result.state==='committed'?'Original save confirmed. The withdrawal was recorded once.':'Unused attempt retired with its audit record. You may start a fresh review.');}
   }else if(active===generation.current)setMessage(result.state==='conflict'?'The original identities conflict. Keep this reference and resolve the discrepancy before continuing.':'No committed result is confirmed. Keep the reference, or explicitly retire the unused attempt with a reason.');
  }catch{if(active===generation.current)setMessage('The original result could not be confirmed. Keep this reference and check your connection or sign in again. Do not record the withdrawal again.');}
  finally{if(active===generation.current)setBusy(false);}
 }
 const eligible=channels.filter(channel=>channel.ownershipScope==='dedicated_business'&&(channel.kind==='bank'||channel.kind==='wallet'));
 return <section className={styles.workspace} aria-labelledby="finance-unclassified-heading" aria-busy={busy}>
  <header className={styles.header}><div><h2 id="finance-unclassified-heading" tabIndex={-1}>Unclassified money</h2><p>Record a confirmed withdrawal now. Keep its explanation and follow-up connected.</p></div><button type="button" disabled={busy||dirty} onClick={()=>void load()}>{loaded?'Reload accounts':'Load accounts'}</button></header>
  {context.clearing&&<a href="/settings/accounts/clearing">Identify deposits, settle liabilities or review supplier claims</a>}
  <p role="status" ref={status} tabIndex={-1} className={styles.status}>{message}</p>
  {!loaded&&busy&&<div className={styles.loading} aria-hidden="true"><span className="workspace-skeleton"/><span className="workspace-skeleton"/></div>}
  {blocked&&!busy&&<nav className={styles.actions} aria-label="Accounting recovery"><SignInLink returnTo="accounting" context={{view:'unclassified'}}>Sign in again</SignInLink><a href="/save-review">Review interrupted saves</a></nav>}
  {pending&&options&&<section className={styles.recovery} aria-labelledby="unclassified-pending-heading"><h3 id="unclassified-pending-heading">Check the earlier save</h3><p>Your original reference is retained on this device. Checking it will not submit another withdrawal.</p><button type="button" disabled={busy||classificationLocked} onClick={()=>void recover()}>Check original result</button><details><summary>Retire an unused attempt</summary><p>Use this only after reviewing the original result. A committed withdrawal is returned unchanged.</p><form onSubmit={event=>{event.preventDefault();void recover(value(new FormData(event.currentTarget),'retire-reason'));}}><label htmlFor="unclassified-retire-reason">Reason for retiring this attempt</label><textarea id="unclassified-retire-reason" name="retire-reason" required maxLength={1000}/><button type="submit" disabled={busy||options.writeState!=='ready'}>Retire unused attempt</button></form></details></section>}
  {saved&&<section className={styles.receipt} aria-labelledby="unclassified-saved-heading"><h3 id="unclassified-saved-heading" ref={savedHeading} tabIndex={-1}>Withdrawal recorded</h3><strong>{money(saved.cents)}</strong><p>{saved.actualOn} · {saved.externalEvidence.rawReference}</p><p>Classification is still open. This item must be resolved before a clean close.</p></section>}
  {loaded&&!blocked&&!pending&&options?.writeState==='ready'&&<>
   <details className={styles.newWithdrawal} open={!selected&&!classificationLocked||dirty||!!review}><summary>{selected?'Record another withdrawal':'Record a withdrawal'}</summary>
   <form key={formKey} className={styles.form} onSubmit={event=>void prepare(event)} onChange={()=>{setDirty(true);setReview(null);setConfirmed(false);}}>
    <fieldset disabled={busy||classificationLocked}><legend>Confirmed withdrawal</legend><div className={styles.fields}>
     <div className={styles.wide}><label htmlFor="unclassified-channel">Business account</label><select ref={detailsField} id="unclassified-channel" name="channel" required defaultValue=""><option value="" disabled>Choose the account shown on the statement</option>{eligible.map(channel=><option key={channel.channelId} value={channel.channelId}>{channel.label}</option>)}</select></div>
     <div><label htmlFor="unclassified-actual-on">Transaction date</label><input id="unclassified-actual-on" name="actualOn" type="date" required defaultValue={today()}/></div><div><label htmlFor="unclassified-amount">Amount withdrawn ($)</label><input id="unclassified-amount" name="amount" inputMode="decimal" required pattern="(0|[1-9][0-9]*)(\.[0-9]{1,2})?" maxLength={19} placeholder="0.00"/></div>
     <div className={styles.wide}><label htmlFor="unclassified-external-reference">Statement transaction reference</label><input id="unclassified-external-reference" name="external-reference" required maxLength={200} autoComplete="off"/></div>
     <div className={styles.wide}><label htmlFor="unclassified-evidence">Supporting statement or notice</label><input id="unclassified-evidence" type="file" aria-describedby="unclassified-evidence-help" onChange={event=>void identify(event.currentTarget.files?.[0])}/><small id="unclassified-evidence-help">{proof?'Document identified.':'Choose a file up to 12 MB. Its fingerprint is used for this review; keep the original in your records.'}</small></div>
     <div className={styles.wide}><label htmlFor="unclassified-reason">What is still unknown?</label><textarea id="unclassified-reason" name="reason" required maxLength={1000} rows={3} placeholder="What you observed and what needs checking"/></div>
    </div></fieldset>
    {more&&<button type="button" disabled={busy||classificationLocked} onClick={()=>void loadMore()}>Load more accounts</button>}
    {!eligible.length&&!more&&<p>No active dedicated business account is available. Review your money channels before recording a withdrawal.</p>}
    <fieldset disabled={busy||classificationLocked}><legend>Follow-up for you</legend><div className={styles.fields}><div><label htmlFor="unclassified-due-on">Review by</label><input id="unclassified-due-on" name="dueOn" type="date" required defaultValue={today()}/></div><div><label htmlFor="unclassified-follow-up">Next action</label><input id="unclassified-follow-up" name="follow-up" required maxLength={1000} placeholder="For example, ask the supplier for the invoice"/></div></div></fieldset>
    <button type="submit" disabled={busy||!proof||!eligible.length}>Review withdrawal</button>
   </form></details>
   {review&&<section className={styles.review} aria-labelledby="unclassified-review-heading"><h3 id="unclassified-review-heading" ref={reviewHeading} tabIndex={-1}>Review before recording</h3><strong>{money(review.cents)}</strong><dl><div><dt>Account</dt><dd>{channels.find(channel=>channel.channelId===review.channel.channelId)?.label}</dd></div><div><dt>Transaction date</dt><dd>{review.actualOn}</dd></div><div><dt>Statement reference</dt><dd>{review.externalEvidence.rawReference}</dd></div><div><dt>Follow-up</dt><dd>{review.resolutionTask.reason} · {review.resolutionTask.dueOn}</dd></div></dl><p>The account decreases once. The amount stays unclassified until its explanation is approved.</p><label className={styles.confirmation}><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.currentTarget.checked)} disabled={busy||classificationLocked}/>I reviewed the statement and evidence, confirm this withdrawal occurred, and approve recording it with classification still open.</label><div className={styles.actions}><button type="button" disabled={busy||!confirmed} onClick={()=>void save()}>Record withdrawal</button><button type="button" className="secondary" disabled={busy||classificationLocked} onClick={backToDetails}>Back to details</button></div></section>}
  </>}
  {loaded&&!blocked&&options&&<section className={styles.directory} aria-labelledby="unclassified-records-heading"><header className={styles.header}><div><h3 id="unclassified-records-heading">Recorded withdrawals</h3><p>Find the original transaction and review the explanation retained with it.</p></div><button type="button" disabled={busy||classificationLocked} onClick={()=>void loadRecords(null)}>{records?'Refresh withdrawals':'Load recorded withdrawals'}</button></header>
   {records&&<>{records.rows.length===0?<p>No withdrawals have been recorded here.</p>:<ul className={styles.records}>{records.rows.map(record=><li key={record.itemId}><div><strong>{money(record.body.cents)}</strong><span>{record.body.actualOn}</span><p>{record.body.externalEvidence.rawReference}</p></div><button type="button" className="secondary" aria-label={'View history for '+record.body.externalEvidence.rawReference} disabled={busy||classificationLocked||context.writeState!=='ready'} onClick={()=>void loadHistory(record.body)}>View history</button></li>)}</ul>}<nav className={styles.actions} aria-label="Recorded withdrawal pages">{recordBack.length>0&&<button type="button" className="secondary" disabled={busy||classificationLocked} onClick={()=>void loadRecords(recordBack[recordBack.length-1]!,true)}>Previous withdrawals</button>}{records.hasMore&&<button type="button" disabled={busy||classificationLocked} onClick={()=>void loadRecords(records.rows[records.rows.length-1]!.itemId)}>Next withdrawals</button>}</nav></>}
   {selected&&history&&<section className={styles.history} aria-labelledby="unclassified-history-heading"><h4 id="unclassified-history-heading" ref={historyHeading} tabIndex={-1}>Classification history</h4><p>{selected.actualOn} · {selected.externalEvidence.rawReference}</p><dl><div><dt>Original withdrawal</dt><dd>{money(history.capacity.originalCents)}</dd></div><div><dt>Classified</dt><dd>{money(history.capacity.classifiedCents)}</dd></div><div><dt>Still unclassified</dt><dd>{money(history.capacity.unresolvedCents)}</dd></div></dl>{history.capacity.entries.length?<ol>{history.capacity.entries.map(entry=><li key={entry.id}>{entry.effectiveOn} · {causeLabels[entry.cause]} · {entry.action==='reverse'?'Reversal of ':''}{money(entry.cents)}</li>)}</ol>:<p>No classification has been recorded yet.</p>}<p>Classification totals alone do not establish that the period is ready to close.</p></section>}
   {context.unclassifiedResolutionReferences176&&<div inert={recognitionLock||busy}><UnclassifiedDistributionEditor history={history} key={context.businessId+":"+(selected?.reference.itemId??"recovery")} context={context} original={selected} remaining={history?.capacity.unresolvedCents??null} onLockChange={setClassificationLock} onChanged={()=>selected?loadHistory(selected,true):Promise.resolve()}/></div>}
   {context.unclassifiedResolutionSources176&&context.unclassifiedResolutionReferences176&&<ManualCapitalRecognition key={context.businessId+":"+(selected?.reference.itemId??"recovery")} context={context} original={selected} history={history} disabled={classificationLock||busy} onLockChange={setRecognitionLock} onChanged={()=>selected?loadHistory(selected,true):Promise.resolve()}/>}
  </section>}
 </section>;
}
