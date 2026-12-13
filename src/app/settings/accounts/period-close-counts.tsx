'use client';
import {PeriodReopeningEditor} from './period-reopening-editor';
import {PeriodClosingEditor} from './period-closing-editor';
import {PeriodCloseCustodyReviews} from './period-close-custody-reviews';
import {PeriodCloseTaxClassifications} from './period-close-tax-classifications';
import {PeriodCloseOwnerMatching} from './period-close-owner-matching';
import {PeriodCloseOwnerOwnership} from './period-close-owner-ownership';
import {PeriodCloseCostDuplicates} from './period-close-cost-duplicates';
import {PeriodCloseDocumentDuplicates} from './period-close-document-duplicates';
import {CloseDuplicateReviewEditor} from './close-duplicate-review-editor';
import {CloseDocumentReviewEditor} from './close-document-review-editor';
import {SupplierCancellationEditor} from './supplier-cancellation-editor';
import {PeriodCloseSuspense} from './period-close-suspense';
import {PeriodCloseOutstandingReview} from './period-close-outstanding-review';
import {CloseWorkReviewEditor} from './close-work-review-editor';
import {PeriodCloseCosts} from './period-close-costs';
import {PeriodCloseWorkReview} from './period-close-work-review';
import {AuthenticationError} from '../../../client/authentication';
import {SignInLink} from '../../sign-in-link';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {periodCloseCountHistoryCsvRows} from '../../../bookkeeping/period-close-count-history-csv';
import {financeAccounts,downloadFinanceHistory} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {createPendingPeriodCloseCountStore,pendingPeriodCloseCount} from '../../../client/pending-period-close-count';
import type {PendingPeriodCloseCount} from '../../../client/pending-period-close-count';
import {preparePeriodClosePhysicalCount} from '../../../bookkeeping/period-close-physical-count-contract';
import {periodCloseControlLabels} from '../../../bookkeeping/period-close-owner-workspace-contract';
import {OpeningEvidencePicker} from './opening-evidence-picker';
import {authentication} from '../../../client/authentication';
import {heldChecksForCount} from '../../../bookkeeping/physical-check-count';
import type {CheckItem} from '../../../bookkeeping/physical-money-register';
import {amount,dollars,readEvidence,value} from './opening-worksheet-fields';
import styles from './period-close-counts.module.css';
type Workspace=Awaited<ReturnType<typeof financeAccounts.periodCloseWorkspace>>;
type History=Awaited<ReturnType<typeof financeAccounts.periodCloseCountHistory>>;
type Outcome=Awaited<ReturnType<typeof financeAccounts.recoverPeriodCloseCount>>;
type CountItem={record?:CheckItem;id:string;location:string;amount:string;reference:string;payer:string;receivedOn:string;datedOn:string};
const item=():CountItem=>({id:crypto.randomUUID(),location:'',amount:'',reference:'',payer:'',receivedOn:'',datedOn:''});
function previousMonth(){const date=new Date();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()-1);return date.toISOString().slice(0,7);}
function lastDay(month:string){const y=Number(month.slice(0,4)),m=Number(month.slice(5,7)),leap=y%4===0&&(y%100!==0||y%400===0);return month+'-'+[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];}
const store=()=>createPendingPeriodCloseCountStore(window.sessionStorage);
export function PeriodCloseCounts({context,initialMonth}:{context:FinanceAccountContext;initialMonth?:string}){
 const [accessDenied,setAccessDenied]=useState(false);
 const [selectedDocumentGroup,setSelectedDocumentGroup]=useState<string|null>(null);
 const [selectedDuplicateGroup,setSelectedDuplicateGroup]=useState<string|null>(null);
 const [keepExpense,setKeepExpense]=useState(false);
 const [selectedCancellationFileGroup,setSelectedCancellationFileGroup]=useState<string|null>(null);
 const [selectedCancellationGroup,setSelectedCancellationGroup]=useState<string|null>(null);
 const [month,setMonth]=useState(initialMonth??previousMonth),[workspace,setWorkspace]=useState<Workspace|null>(null),[selected,setSelected]=useState<string|null>(null);
 const [items,setItems]=useState<CountItem[]>([]),[history,setHistory]=useState<History|null>(null),[pending,setPending]=useState<PendingPeriodCloseCount|null>(null);
 const [decisionStatusFresh,setDecisionStatusFresh]=useState(true);
 const [editing,setEditing]=useState(false);
 const [busy,setBusy]=useState(false),[blocked,setBlocked]=useState(true),[message,setMessage]=useState('Choose a month to review its balances.');
 const [needsOpening,setNeedsOpening]=useState(false);
 const denyAccess=useCallback(()=>{setNeedsOpening(false);setWorkspace(null);setSelected(null);setSelectedDuplicateGroup(null);setSelectedDocumentGroup(null);setSelectedCancellationGroup(null);setSelectedCancellationFileGroup(null);setKeepExpense(false);setHistory(null);setItems([]);setAccessDenied(true);setMessage('Sign in again to review this month.');},[]);
 const active=useRef<AbortController|null>(null),status=useRef<HTMLParagraphElement>(null),heading=useRef<HTMLHeadingElement>(null);
 function clearPrivate(){setNeedsOpening(false);setSelectedDuplicateGroup(null);setSelectedDocumentGroup(null);setSelectedCancellationGroup(null);setSelectedCancellationFileGroup(null);setKeepExpense(false);active.current?.abort();active.current=null;setWorkspace(null);setHistory(null);setSelected(null);setEditing(false);setItems([]);setPending(null);setBlocked(true);setBusy(false);setMessage('Reload the month to review private records.');}
 useEffect(()=>{const hide=()=>{if(document.visibilityState==='hidden')clearPrivate();};const restored=(e:PageTransitionEvent)=>{if(e.persisted)clearPrivate();};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',clearPrivate);window.addEventListener('pageshow',restored);return()=>{active.current?.abort();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',clearPrivate);window.removeEventListener('pageshow',restored);};},[context.businessId,context.binding]);
 function begin(){if(active.current)return null;const c=new AbortController();active.current=c;setBusy(true);return c;}
 function end(c:AbortController){if(active.current===c){active.current=null;setBusy(false);status.current?.focus();}}
 async function refresh(c:AbortController){const result=await financeAccounts.periodCloseWorkspace(context,lastDay(month),c.signal);c.signal.throwIfAborted();setWorkspace(result);setDecisionStatusFresh(true);setAccessDenied(false);return result;}
 async function refreshDecisions(){setDecisionStatusFresh(false);const c=begin();if(!c)return;try{await refresh(c);setMessage('Work decision saved. Month-end review updated.');}catch(error){if(!c.signal.aborted){if(error instanceof AuthenticationError)denyAccess();else setMessage('Decision saved. Reload the month to update its review status.');}}finally{end(c);}}
 async function load(event:FormEvent){
  event.preventDefault();
  const c=begin();if(!c)return;
  setWorkspace(null);setNeedsOpening(false);setSelected(null);setHistory(null);setItems([]);
  try{
   const original=store().read();
   setPending(original);setBlocked(false);
   setMessage('Checking opening balances and the selected month…');
   // Cutover-aware cost review takes a write fence. Check the opening first
   // in its own read, never by upgrading a shared lock in that transaction.
   if(context.heldDuplicateReviews167&&context.openingJournalCommands){
    const opening=await financeAccounts.openingJournalStatus(context,c.signal);
    c.signal.throwIfAborted();
    if(opening.state==='not_recorded'){
     setBlocked(true);setNeedsOpening(true);
     setMessage('Record the opening journal before reviewing a month. Check the opening balances and supporting records in Setup.');
     return;
    }
    if(opening.receipt.cutoverOn>lastDay(month)){
     setBlocked(true);
     setMessage('This month is before the recorded opening. Choose a month beginning with '+opening.receipt.cutoverOn.slice(0,7)+' or later.');
     return;
    }
   }
   const loaded=await refresh(c);
   setMessage(original?'An earlier count save needs to be checked before another count is saved.':
    loaded.state==='needs_period'?'Set up an accounting period for this month.':'Balances loaded. Select cash or checks to record supporting evidence.');
  }catch{
   if(!c.signal.aborted){
    setBlocked(true);setMessage('The month could not be loaded. Check access and try again. Any pending save reference is kept.');
   }
  }finally{end(c);}
 }
 const review=workspace?.state==='review'?workspace:null,accounts=review?.balances.rows.filter(row=>row.controlKind==='cash'||row.controlKind==='checks')??[],account=accounts.find(row=>row.accountId===selected);
 const latest=review?.physicalCounts.rows.find(row=>row.receipt.accountId===selected),sameBusiness=!pending||pending.businessId===context.businessId;
 const canEdit=(editing||!latest)&&!!review&&!!account&&!review.periodInProgress&&review.period.state==='open'&&!pending&&!blocked&&sameBusiness&&context.writeState==='ready'&&!!context.recoveryEpoch;
 const canSave=canEdit&&!busy;
 function select(id:string){setEditing(false);setSelected(id);setHistory(null);const chosen=accounts.find(row=>row.accountId===id);setItems(chosen?.controlKind==='cash'?[item()]:[]);setMessage('');queueMicrotask(()=>heading.current?.focus());}
 async function prepareChecks(){
  if(!review||!account||account.controlKind!=='checks'||!context.physicalMoney||!canSave||items.length)return;
  const c=begin();if(!c)return;
  try{
   const session=await authentication.session(c.signal);
   const checks=await heldChecksForCount(account.accountId,review.balances.asOfOn,
     query=>financeAccounts.checkRegister(context,query,c.signal,session));
   c.signal.throwIfAborted();
   setItems(checks.map(row=>({...item(),record:row,amount:dollars(row.cents),reference:row.id,payer:row.payer,receivedOn:row.receivedOn,datedOn:row.datedOn})));
   setMessage(checks.length?'Compare the list with the paper checks you have. Remove missing checks and add any extra checks before confirming.':'The register shows no checks in hand. Verify the physical count independently.');
  }catch(error){if(!c.signal.aborted){
    if(error instanceof AuthenticationError){denyAccess();return;}
    setMessage(error instanceof Error&&error.message==='CHECK_COUNT_LIMIT'?'This account has more than 1,000 checks in hand. No partial list was loaded.':'The check register could not be verified. Reload this month before trying again.');
  }}finally{end(c);}
 }
 function update(id:string,key:Exclude<keyof CountItem,'record'>,text:string){setItems(rows=>rows.map(row=>row.id===id?{...row,[key]:text}:row));}
 let total:string|null=null;try{total=items.reduce((sum,row)=>sum+BigInt(amount(row.amount)),0n).toString();}catch{/* Incomplete amount stays unconfirmed. */}
 const difference=account&&total!==null?(BigInt(total)-BigInt(account.bookCents)).toString():null;
 const displayedTotal=canEdit?total:latest?.receipt.countedCents??null,displayedDifference=canEdit?difference:latest?.receipt.differenceCents??null;
 const when=(instant:string)=>new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:review?.period.timeZone??'UTC'}).format(new Date(instant));
 async function apply(outcome:Outcome,entry:PendingPeriodCloseCount,c:AbortController){store().require(entry);if(outcome.state==='committed'||outcome.state==='retired'){store().clear(entry);setPending(null);setEditing(false);setHistory(null);await refresh(c);setItems(account?.controlKind==='cash'?[item()]:[]);setMessage(outcome.state==='retired'?'The unresolved save was cancelled. A delayed copy cannot save it.':outcome.receipt.reviewState==='needs_review'?'Count saved for review. Compare the checks, amounts and supporting records.':'Count saved. The recorded balance has not been changed.');}else setMessage(outcome.state==='conflict'?'This request needs further review. Its reference is kept; another save is blocked.':'No completed save was confirmed. Check again, or cancel this exact attempt before replacing it.');}
 async function save(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!canSave||!review||!account||!context.recoveryEpoch)return;const form=new FormData(event.currentTarget);let count;
  try{const identities=items.map(row=>account.controlKind==='cash'?row.location.trim():JSON.stringify([row.record?.source??'crest.manual_checks',row.reference.trim()]));if(new Set(identities).size!==identities.length)throw Error(account.controlKind==='cash'?'COUNT_LOCATION_DUPLICATE':'COUNT_CHECK_REFERENCE_DUPLICATE');if(form.get('confirm-count')!=='on')throw Error();const evidence=readEvidence(form,'period-count-evidence'),date=new Date(value(form,'counted-at'));if(!Number.isFinite(date.getTime()))throw Error();const observedAt=date.toISOString().replace(/\.(\d{3})Z$/,'.$1000Z');
   const detail=account.controlKind==='cash'?{kind:'cash_count',locations:items.map(row=>({itemId:row.id,location:row.location.trim(),amountCents:amount(row.amount)}))}:{kind:'check_inventory',checks:items.map(row=>({itemId:row.id,sourceNamespace:row.record?.source??'crest.manual_checks',externalId:row.reference.trim(),payer:row.payer.trim(),receivedOn:row.receivedOn,datedOn:row.datedOn,amountCents:amount(row.amount),evidence}))};
   count={schemaVersion:1,businessId:context.businessId,periodId:review.period.id,periodGeneration:review.period.generation,accountId:account.accountId,sourceSha256:review.balances.sourceSha256,asOfOn:review.balances.asOfOn,observedAt,reason:value(form,'count-reason'),evidence,detail};preparePeriodClosePhysicalCount(count,review.balances);
  }catch(error){setMessage(error instanceof Error&&error.message==='COUNT_CHECK_REFERENCE_DUPLICATE'?'Each check needs a different check reference. Remove the duplicate before saving.':error instanceof Error&&error.message==='COUNT_LOCATION_DUPLICATE'?'Each cash location should appear once. Combine its count or use a different location.':'Check the count, supporting record and actual count time. The count must describe the closing day in the business time zone.');status.current?.focus();return;}
  const c=begin();if(!c)return;try{const entry=pendingPeriodCloseCount({schemaVersion:1,businessId:context.businessId,binding:context.binding,operation:{operationId:crypto.randomUUID(),recoveryEpoch:context.recoveryEpoch,periodId:review.period.id,accountId:account.accountId}});store().write(entry);setPending(entry);setMessage('Saving count…');const result=await financeAccounts.savePeriodCloseCount(context,{operation:entry.operation,expectedRevision:latest?.receipt.revision??'0',count},c.signal);c.signal.throwIfAborted();if(result.state==='refused')setMessage('The records changed or need review. Check or cancel the saved request before starting again.');else await apply(result,entry,c);
  }catch{if(!c.signal.aborted){setBlocked(true);setMessage('The count save could not be confirmed. Its reference is kept. Reload and check the original save before trying another.');}}finally{end(c);}}
 async function recover(event?:FormEvent<HTMLFormElement>){event?.preventDefault();if(!pending||!sameBusiness||busy)return;const reason=event?value(new FormData(event.currentTarget),'cancel-reason'):null;if(reason!==null&&!reason)return;const c=begin();if(!c)return;try{store().require(pending);const result=await financeAccounts.recoverPeriodCloseCount(context,pending.operation,reason,c.signal);c.signal.throwIfAborted();await apply(result,pending,c);setBlocked(false);}catch{if(!c.signal.aborted)setMessage('The original save could not be resolved. Keep this tab and check your sign-in before trying again.');}finally{end(c);}}
 async function loadHistory(more=false){if(!review||!account||busy)return;const c=begin();if(!c)return;try{const page=await financeAccounts.periodCloseCountHistory(context,review.requestedOn,review.balances,{accountId:account.accountId,beforeRevision:more?history?.nextBeforeRevision??null:null,pageSize:10,...(more&&history?{latestRevision:history.latestRevision}:{})},c.signal);c.signal.throwIfAborted();setHistory(more&&history?Object.freeze({...page,rows:Object.freeze([...history.rows,...page.rows])}):page);setMessage('Saved count history loaded.');}catch{if(!c.signal.aborted)setMessage('History could not be loaded or has changed. Reload its first page to check again.');}finally{end(c);}}
 if(!context.periodCloseControls)return null;
 return <section className={styles.workspace} aria-labelledby="period-close-heading">
  <header className={styles.header}><div><p className={styles.eyebrow}>MONTH-END</p><h3 id="period-close-heading">Review your balances</h3><p>Keep your counts and supporting records alongside the books.</p></div><form onSubmit={event=>{setSelectedDuplicateGroup(null);setSelectedDocumentGroup(null);setSelectedCancellationGroup(null);setSelectedCancellationFileGroup(null);setKeepExpense(false);void load(event);}} className={styles.month}><label htmlFor="close-month">Month</label><input id="close-month" type="month" required value={month} disabled={busy||!!pending} onChange={e=>{setSelectedDuplicateGroup(null);setSelectedDocumentGroup(null);setSelectedCancellationGroup(null);setSelectedCancellationFileGroup(null);setKeepExpense(false);setNeedsOpening(false);setMessage('Load the selected month to review balances.');setMonth(e.target.value);setWorkspace(null);setSelected(null);setHistory(null);setItems([]);}}/><button disabled={busy} type="submit">{busy?'Working…':'Load month'}</button></form></header>
  <p ref={status} tabIndex={-1} role="status" aria-label="Count review status" className={styles.status}>{message}</p>
  {needsOpening&&!accessDenied&&<a className="today-queue-link" href="/settings/accounts?view=setup#opening-journal-title">Review opening balances</a>}
  {pending&&<aside className={styles.pending} aria-label="Unresolved count save"><h4>Check your earlier save</h4><p>A new save stays blocked until this attempt is resolved.</p>{!sameBusiness?<p>Sign in to the original business to resolve this request.</p>:<><button type="button" disabled={busy} onClick={()=>void recover()}>Check original save</button><form onSubmit={recover}><label htmlFor="cancel-count-reason">Reason for cancelling this attempt</label><input id="cancel-count-reason" name="cancel-reason" maxLength={1000} required disabled={busy}/><button type="submit" disabled={busy}>Cancel unresolved save</button></form></>}</aside>}
  {accessDenied&&<SignInLink returnTo="accounting">Sign in again</SignInLink>}
  {context.periodReopening167&&!accessDenied&&<PeriodReopeningEditor key={[context.businessId,context.binding,context.recoveryEpoch,context.writeState,review?.period.id,review?.period.generation].join(':')} context={context} review={review} onResolved={()=>{setWorkspace(null);void refreshDecisions();}} onAccessDenied={denyAccess}/>}
  {context.periodClosing168&&!accessDenied&&<PeriodClosingEditor key={['closing',context.businessId,context.binding,context.recoveryEpoch,context.writeState,review?.period.id,review?.period.generation].join(':')} context={context} review={review} onResolved={()=>{setWorkspace(null);void refreshDecisions();}} onAccessDenied={denyAccess}/>}
  {context.closeWorkReviews&&!accessDenied&&!review?.workflow&&<CloseWorkReviewEditor context={context} inventory={null} selected={null} pendingOnly onClose={()=>{}} onAccessDenied={denyAccess}/>}
  {context.heldDuplicateReviews167&&!accessDenied&&<CloseDuplicateReviewEditor context={context} review={review} selectedGroupId={selectedDuplicateGroup} onClose={()=>setSelectedDuplicateGroup(null)} onDecisionSaved={()=>void refreshDecisions()} onAccessDenied={denyAccess}/> }
  {context.heldSupplierCancellation167&&!accessDenied&&<SupplierCancellationEditor context={context} review={review} selectedGroupId={selectedCancellationGroup} selectedFileGroupId={selectedCancellationFileGroup} keepExpense={keepExpense} onClose={()=>{setSelectedCancellationGroup(null);setSelectedCancellationFileGroup(null);setKeepExpense(false);}} onSaved={()=>{setWorkspace(null);void refreshDecisions();}} onAccessDenied={denyAccess}/>}
  {context.heldDocumentReviews167&&!accessDenied&&<CloseDocumentReviewEditor context={context} review={review} selectedGroupId={selectedDocumentGroup} onClose={()=>setSelectedDocumentGroup(null)} onDecisionSaved={()=>void refreshDecisions()} onAccessDenied={denyAccess}/>}
  {workspace?.state==='needs_period'&&<p>No accounting period covers this month. Review your accounting setup before recording a count.</p>}
  {review&&<><div className={styles.scope}><span>{review.period.startsOn} — {review.period.throughOn}</span><span>{review.period.timeZone} · USD</span><span>{review.period.state==='locked'?'Month locked':review.periodInProgress?'Month in progress':'Month open for review'}</span></div>
   {review.periodInProgress&&<p>Final counts can be recorded after the closing day has elapsed.</p>}
   <PeriodCloseWorkReview key={context.businessId+context.binding+context.recoveryEpoch+context.writeState+review.period.id+review.period.generation+(review.workflow?.sourceSha256??'unavailable')+review.balances.sourceSha256} inventory={review.workflow} balances={review.balances} balanceReviews={decisionStatusFresh?review.balanceReviews:null} disclosures={decisionStatusFresh?review.workDisclosures:null} onDecisionSaved={()=>void refreshDecisions()} context={context} onAccessDenied={denyAccess}/>
   {review.costDuplicates&&<PeriodCloseCostDuplicates key={review.costDuplicates.sourceSha256} inventory={review.costDuplicates} reviews={decisionStatusFresh?review.duplicateReviews??null:null} onReview={context.heldDuplicateReviews167?groupId=>{setSelectedDocumentGroup(null);setSelectedCancellationGroup(null);setSelectedCancellationFileGroup(null);setKeepExpense(false);setSelectedDuplicateGroup(groupId);}:undefined} onCancel={context.heldSupplierCancellation167?groupId=>{setSelectedDuplicateGroup(null);setSelectedDocumentGroup(null);setSelectedCancellationFileGroup(null);setKeepExpense(false);setSelectedCancellationGroup(groupId);}:undefined}/>}
   {review.documentDuplicates&&<PeriodCloseDocumentDuplicates key={review.documentDuplicates.sourceSha256} inventory={review.documentDuplicates} onCancelExpense={context.heldSupplierExpenseCancellation167?groupId=>{setSelectedDuplicateGroup(null);setSelectedDocumentGroup(null);setSelectedCancellationGroup(null);setSelectedCancellationFileGroup(groupId);setKeepExpense(true);}:undefined} onCancel={context.heldSupplierCancellation167?groupId=>{setSelectedDuplicateGroup(null);setSelectedDocumentGroup(null);setSelectedCancellationGroup(null);setSelectedCancellationFileGroup(groupId);setKeepExpense(false);}:undefined} reviews={decisionStatusFresh?review.documentReviews??null:null} onReview={context.heldDocumentReviews167?groupId=>{setSelectedDuplicateGroup(null);setSelectedCancellationGroup(null);setSelectedCancellationFileGroup(null);setKeepExpense(false);setSelectedDocumentGroup(groupId);}:undefined} originalFiles={!!context.supplierOriginalUploads}/>}
   {review.custodyReviews&&review.custodyControl&&<PeriodCloseCustodyReviews key={review.custodyReviews.sourceSha256} inventory={review.custodyReviews} control={review.custodyControl}/>}
   {review.taxClassifications&&<PeriodCloseTaxClassifications key={review.taxClassifications.sourceSha256} inventory={review.taxClassifications} control={review.taxClassificationControl}/>}
   {review.ownerMatching&&<PeriodCloseOwnerMatching key={review.ownerMatching.sourceSha256} inventory={review.ownerMatching}/>}
   {review.ownership&&<PeriodCloseOwnerOwnership key={review.ownership.sourceSha256} inventory={review.ownership}/>}
   {review.suspense&&<PeriodCloseSuspense inventory={review.suspense}/>}
   {review.costs&&<PeriodCloseCosts key={review.costs.sourceSha256} inventory={review.costs} reviews={review.costReviews??null}/>}
   <PeriodCloseOutstandingReview inventory={review.outstanding}/>
   <div className={styles.columns}><nav aria-label="Cash and check accounts" className={styles.accounts}><h4>Cash &amp; checks</h4>{accounts.length===0?<p>No cash or check accounts are recorded for this month.</p>:accounts.map(row=>{const count=review.physicalCounts.rows.find(saved=>saved.receipt.accountId===row.accountId);return <button key={row.accountId} type="button" className="secondary" aria-current={selected===row.accountId?'true':undefined} disabled={busy} onClick={()=>select(row.accountId)}><span>{row.name}</span><strong>${dollars(row.bookCents)}</strong><small>{!count?'Count needed':!count.sourceCurrent?'Review changed':count.receipt.reviewState==='review_ready'?'Count matches':'Needs attention'}</small></button>;})}</nav>
    <div className={styles.detail}>{!account?<p className={styles.empty}>Choose an account to compare your count with the recorded balance.</p>:<><h4 ref={heading} tabIndex={-1}>{account.name}</h4><div className={styles.metrics}><div><span>In the books</span><strong>${dollars(account.bookCents)}</strong></div><div><span>Your count</span><strong>{displayedTotal===null?'—':'$'+dollars(displayedTotal)}</strong></div><div><span>Difference</span><strong>{displayedDifference===null?'—':'$'+dollars(displayedDifference)}</strong></div></div>
     {latest&&<p className={styles.latest}>Latest saved count: ${dollars(latest.receipt.countedCents)} · {!latest.sourceCurrent?'records changed since this review':latest.receipt.reviewState==='review_ready'?'matches the recorded balance':'needs review'}</p>}
     {latest?.warnings.some(w=>w.code==='check_identity_mismatch')&&<p className={styles.warning}>The amounts agree, but the checks differ from the register. Compare each paper check to its original receipt or opening record.</p>}
   {latest&&!editing&&!pending&&!blocked&&!review.periodInProgress&&review.period.state==='open'&&context.writeState==='ready'&&<button type="button" className="secondary" disabled={busy} onClick={()=>{setEditing(true);setItems(account.controlKind==='cash'?[item()]:[]);}}>Record a new count</button>}
     {canEdit&&<form onSubmit={save} className={styles.form} key={account.accountId+':'+(latest?.receipt.revision??'0')}><fieldset className={styles.editor} disabled={busy}><legend>Record this count</legend><fieldset><legend>{account.controlKind==='cash'?'Count by location':'Checks in your custody'}</legend>
    {context.physicalMoney&&account.controlKind==='checks'&&<>
      {items.length===0&&<button className="secondary" type="button" onClick={()=>void prepareChecks()}>Load checks held on {review.balances.asOfOn}</button>}
      <p className={styles.hint}>Match the paper checks to their individual records. Use Add check for an unrecorded check. Any difference requires review, even when the amount agrees.</p>
    </>}
    {items.length===0&&<p>No checks listed. Confirm below only if you checked that none remain in your custody.</p>}{items.map((row,index)=><div key={row.id} className={styles.item}><div className={styles.itemHeading}><strong>{account.controlKind==='cash'?'Location':'Check'} {index+1}</strong>{(account.controlKind==='checks'||items.length>1)&&<button type="button" className="secondary" onClick={()=>setItems(rows=>rows.filter(r=>r.id!==row.id))}>Remove {account.controlKind==='cash'?'location':'check'} {index+1}</button>}</div>{account.controlKind==='cash'?<label>Location<input required maxLength={200} value={row.location} onChange={e=>update(row.id,'location',e.target.value)}/></label>:<>{row.record?<><p>Check {row.record.number} · {row.record.bank??'Opening balance'} · {row.record.reference}</p>
    <label className={styles.confirm}><input type="checkbox" required/>I have this check and compared it with the record.</label></>:<label>Check reference<input required maxLength={200} value={row.reference} onChange={e=>update(row.id,'reference',e.target.value)}/></label>}<label>From<input required maxLength={200} value={row.payer} onChange={e=>update(row.id,'payer',e.target.value)}/></label><div className={styles.pair}><label>Received<input type="date" required max={review.balances.asOfOn} value={row.receivedOn} onChange={e=>update(row.id,'receivedOn',e.target.value)}/></label><label>Date on check<input type="date" required value={row.datedOn} onChange={e=>update(row.id,'datedOn',e.target.value)}/></label></div></>}<label>Amount (USD)<input inputMode="decimal" required placeholder="0.00" value={row.amount} onChange={e=>update(row.id,'amount',e.target.value)}/></label></div>)}<button type="button" className="secondary" disabled={items.length>=(account.controlKind==='cash'?128:1000)} onClick={()=>setItems(rows=>[...rows,item()])}>Add {account.controlKind==='cash'?'location':'check'}</button></fieldset>
      <label htmlFor="counted-at">Counted at (your device time)</label><input id="counted-at" name="counted-at" type="datetime-local" required/><p className={styles.hint}>Use the actual count time. This must fall on {review.balances.asOfOn} in {review.period.timeZone}.</p>
      <fieldset><legend>Supporting record</legend><OpeningEvidencePicker name="period-count-evidence" label="Count sheet"/></fieldset><label htmlFor="count-reason">Review note</label><textarea id="count-reason" name="count-reason" required maxLength={1000} rows={2}/><label className={styles.confirm}><input name="confirm-count" type="checkbox" required/>I checked the full count and the supporting record.</label>
      {difference!==null&&difference!=='0'&&<p className={styles.warning}>This count differs from the books. Saving keeps the discrepancy visible; it does not adjust your balance.</p>}<button type="submit">Save count</button></fieldset></form>}
     <div className={styles.history}><button type="button" className="secondary" disabled={busy} onClick={()=>void loadHistory()}>View saved count history</button>{history&&<><p className={styles.hint}>{history.rows.length} loaded count{history.rows.length===1?'':'s'}{history.hasMore?' · older counts remain':''}. Downloads include only these loaded records.</p><button type="button" className="secondary" disabled={busy} onClick={()=>{try{downloadFinanceHistory('crest-count-history-'+review.period.startsOn.slice(0,7)+'.csv',periodCloseCountHistoryCsvRows(review.balances,history));}catch{setMessage('The loaded history no longer matches this month. Reload it before downloading.');}}}>Download loaded count history</button><ol>{history.rows.map(row=><li key={row.receipt.countId}><div><strong>${dollars(row.receipt.countedCents)}</strong><span>Revision {row.receipt.revision} · difference ${dollars(row.receipt.differenceCents)}</span></div><p>{row.reason}</p><small>Counted <time dateTime={row.observedAt} title={row.observedAt}>{when(row.observedAt)}</time> · saved <time dateTime={row.recordedAt} title={row.recordedAt}>{when(row.recordedAt)}</time></small><details><summary>Supporting record and count detail</summary><p>{row.evidence.reference}</p>{row.detail.kind==='cash_count'?row.detail.locations.map(location=><p key={location.itemId}>{location.location} · ${dollars(location.amountCents)}</p>):row.detail.checks.map(check=><p key={check.itemId}>{check.payer} · {check.externalId} · ${dollars(check.amountCents)}</p>)}</details></li>)}</ol>{history.hasMore&&<button type="button" className="secondary" disabled={busy} onClick={()=>void loadHistory(true)}>Load older counts</button>}</>}</div>
    </>}</div></div>
   <details className={styles.checks}><summary>Other month-end checks</summary><ul>{review.checks.map(check=><li key={check.requirement}><span>{periodCloseControlLabels[check.requirement]}</span><span>{check.state==='verified'?'Checked':check.state==='unavailable'?'Review unavailable':'Needs review'}</span></li>)}</ul><p>Closing this month remains unavailable while required reviews are unfinished.</p></details>
  </>}
 </section>;
}
