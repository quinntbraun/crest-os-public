'use client';
import {OwnerCustodyReview} from './owner-custody-review';
import {OwnerExternalEvidence} from './owner-external-evidence';
import {OwnerActualReturn} from './owner-actual-return';
import {OwnerReturnReversal} from './owner-return-reversal';
import type {OwnerReturnSelection} from './owner-return-reversal';
import {OwnerFundingEdit} from './owner-funding-edit';
import type {OwnerFundingSelection} from './owner-funding-edit';
import {OwnerCapitalReturn} from './owner-capital-return';
import {OwnerRepayment} from './owner-repayment';
import type {OwnerRepaymentOrigin} from './owner-repayment';
import {OwnerMoneyActivity} from './owner-money-activity';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts,downloadFinanceHistory} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import type {OwnerMoneyKind} from '../../../bookkeeping/owner-money-workspace-contract';
import {AuthenticationError} from '../../../client/authentication';
import {SignInLink} from '../../sign-in-link';
import {dollars} from './opening-worksheet-fields';
import styles from './owner-money.module.css';
type Page=Awaited<ReturnType<typeof financeAccounts.ownerMoneyDirectory>>;
const labels={obligation:'Owed to you',contribution:'Your contributions',custody:'Business money held'} as const;
const sourceLabels={reviewed_book:'Reviewed book entry',identified_inflow:'Identified deposit',owner_paid_fee:'Owner-paid fee',owner_paid_expense:'Owner-paid expense',funding_correction:'Funding correction',approved_opening:'Approved opening balance',customer_receipt:'Customer receipt',actual_capital_return:'Capital received back'} as const;
const money=(value:string)=>'$'+dollars(value);
const availableLabels={obligation:'Still owed',contribution:'Available contribution',custody:'Available business money'} as const;
export function OwnerMoney({context,onAccessDenied}:{context:FinanceAccountContext;onAccessDenied:()=>void}){
 const [actualSelection,setActualSelection]=useState<OwnerReturnSelection|null>(null),[actualBusy,setActualBusy]=useState(false);
 const [returnSelection,setReturnSelection]=useState<OwnerReturnSelection|null>(null),[returnBusy,setReturnBusy]=useState(false);
 const [fundingSelection,setFundingSelection]=useState<OwnerFundingSelection|null>(null),[fundingBusy,setFundingBusy]=useState(false);
 const [capitalRoot,setCapitalRoot]=useState<OwnerRepaymentOrigin|null>(null),[capitalBusy,setCapitalBusy]=useState(false);
 const [repaymentRoot,setRepaymentRoot]=useState<OwnerRepaymentOrigin|null>(null),[repaymentBusy,setRepaymentBusy]=useState(false);
 const [activityId,setActivityId]=useState<string|null>(null);
 const [page,setPage]=useState<Page|null>(null),[kind,setKind]=useState<OwnerMoneyKind>('obligation'),[actualOn,setActualOn]=useState('');
 const [busy,setBusy]=useState(false),[signedOut,setSignedOut]=useState(false),[message,setMessage]=useState('Load your owner-money records to get started.');
 const request=useRef<AbortController|null>(null),status=useRef<HTMLParagraphElement>(null);
 const clear=useCallback(()=>{request.current?.abort();request.current=null;setPage(null);setActivityId(null);setRepaymentRoot(null);setCapitalRoot(null);setFundingSelection(null);setReturnSelection(null);setActualSelection(null);setRepaymentBusy(false);setCapitalBusy(false);setFundingBusy(false);setReturnBusy(false);setActualBusy(false);setActualOn('');setBusy(false);setMessage('Reload owner money to view your private records.');},[]);
 useEffect(()=>{const hide=()=>{if(document.visibilityState==='hidden')clear();},restore=(event:PageTransitionEvent)=>{if(event.persisted)clear();};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',restore);return()=>{request.current?.abort();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',restore);};},[clear]);
 async function load(selectedKind=kind,more=false){
  if(request.current||repaymentBusy||capitalBusy||fundingBusy||returnBusy||actualBusy)return;const controller=new AbortController();request.current=controller;setBusy(true);setSignedOut(false);
  const cursor=more?page?.nextCursor??null:null;
  if(!more){setPage(null);setActivityId(null);setRepaymentRoot(null);setCapitalRoot(null);setFundingSelection(null);setReturnSelection(null);setActualSelection(null);}
  try{
   const result=await financeAccounts.ownerMoneyDirectory(context,{actualOn:actualOn||null,kind:selectedKind,afterId:cursor},controller.signal);controller.signal.throwIfAborted();
   if(more&&page&&page.financeSequence!==result.financeSequence){setPage(null);setMessage('Owner-money records changed. Reload to review the latest amounts together.');return;}
   setPage(previous=>more&&previous?{...result,rows:[...previous.rows,...result.rows]}:result);setKind(selectedKind);setActualOn(result.actualOn);
   setMessage(result.rows.length?`${labels[selectedKind]} loaded through ${result.actualOn}.`:`No ${labels[selectedKind].toLowerCase()} recorded through ${result.actualOn}.`);
  }catch(error){if(!controller.signal.aborted){setPage(null);if(error instanceof AuthenticationError){clear();setSignedOut(true);setMessage('Sign in again to view owner money.');onAccessDenied();}else setMessage('Owner money could not be loaded. Check your connection, then try again.');}}
  finally{if(request.current===controller){request.current=null;setBusy(false);status.current?.focus();}}
 }
 function submit(event:FormEvent){event.preventDefault();void load();}
 function exportLoaded(){if(!page)return;downloadFinanceHistory('crest-owner-money-'+page.kind+'-'+page.actualOn+'.csv',[
  ['Business reference','As of','Kind','Origin reference','Source','Original date','Account code','Account name','Original cents','Available cents'],
  ...page.rows.map(row=>[page.businessId,page.actualOn,page.kind,row.id,sourceLabels[row.sourceKind],row.effectiveOn,row.accountCode,row.accountName,row.originalCents,row.availableCents]),
 ]);}
 const working=busy||repaymentBusy||capitalBusy||fundingBusy||returnBusy||actualBusy;
 return <section className={styles.workspace} aria-labelledby="owner-money-heading" aria-busy={working}>
  <header className={styles.header}><div><p className={styles.eyebrow}>Your money & Crest</p><h3 id="owner-money-heading">Owner money</h3><p>See what Crest owes you and where your contributions stand.</p></div></header>
  <p ref={status} role="status" tabIndex={-1} className={styles.notice}>{message}</p>
  {signedOut?<SignInLink returnTo="accounting" context={{view:'reports'}}>Sign in again</SignInLink>:<>
   <form onSubmit={submit} className={styles.controls}><label>Through date<input type="date" value={actualOn} max={page?.businessOn} disabled={working} onChange={event=>{setActualOn(event.target.value);setPage(null);setActivityId(null);setRepaymentRoot(null);setCapitalRoot(null);setFundingSelection(null);setReturnSelection(null);setActualSelection(null);setMessage('Load records to review this date.');}}/></label><button type="submit" disabled={working}>{busy?'Loading…':page?'Refresh records':'Load records'}</button></form>
   <div className={styles.filters} role="group" aria-label="Owner-money records">{(['obligation','contribution','custody'] as const).map(value=><button key={value} type="button" aria-pressed={kind===value} disabled={working} onClick={()=>{setKind(value);void load(value);}}>{labels[value]}</button>)}</div>
   {busy&&!page&&<div className={styles.loading} aria-hidden="true"><span className="workspace-skeleton"/><span className="workspace-skeleton"/><span className="workspace-skeleton"/></div>}
   {context.ownerActualReturns&&<OwnerActualReturn context={context} selection={actualSelection} actualOn={page?.actualOn??null} financeSequence={page?.financeSequence??null} onBusy={setActualBusy} onStale={clear} onAccessDenied={onAccessDenied} onClose={()=>{const id=actualSelection?.buttonId;setActualSelection(null);requestAnimationFrame(()=>{if(id)document.getElementById(id)?.focus();});}}/>}
   {context.ownerReturnReversals&&<OwnerReturnReversal context={context} selection={returnSelection} actualOn={page?.actualOn??null} financeSequence={page?.financeSequence??null} onBusy={setReturnBusy} onStale={clear} onAccessDenied={onAccessDenied} onClose={()=>{const id=returnSelection?.buttonId;setReturnSelection(null);setActualSelection(null);requestAnimationFrame(()=>{if(id)document.getElementById(id)?.focus();});}}/>}
   {context.ownerFundingEdits&&<OwnerFundingEdit context={context} selection={fundingSelection} actualOn={page?.actualOn??null} financeSequence={page?.financeSequence??null} onBusy={setFundingBusy} onStale={clear} onAccessDenied={onAccessDenied} onClose={()=>{const id=fundingSelection?.root.id;setFundingSelection(null);setReturnSelection(null);setActualSelection(null);requestAnimationFrame(()=>{if(id)document.getElementById("owner-funding-edit-button-"+id)?.focus();});}}/>}
   {context.ownerCapitalReturns&&<OwnerCapitalReturn context={context} root={capitalRoot} actualOn={page?.actualOn??null} financeSequence={page?.financeSequence??null} onBusy={setCapitalBusy} onStale={clear} onAccessDenied={onAccessDenied} onClose={()=>{const id=capitalRoot?.id;setCapitalRoot(null);setFundingSelection(null);setReturnSelection(null);setActualSelection(null);requestAnimationFrame(()=>{if(id)document.getElementById('owner-capital-return-button-'+id)?.focus();});}}/>}
   {context.ownerRepayments&&<OwnerRepayment context={context} root={repaymentRoot} actualOn={page?.actualOn??null} financeSequence={page?.financeSequence??null} onBusy={setRepaymentBusy} onStale={clear} onAccessDenied={onAccessDenied} onClose={()=>{const id=repaymentRoot?.id;setRepaymentRoot(null);setCapitalRoot(null);setFundingSelection(null);setReturnSelection(null);setActualSelection(null);requestAnimationFrame(()=>{if(id)document.getElementById('owner-repay-button-'+id)?.focus();});}}/>}
   {page&&<>
    <dl className={styles.balances}><div><dt>Owed to you</dt><dd>{money(page.summary.owedToOwnerCents)}</dd></div><div><dt>Your available contributions</dt><dd>{money(page.summary.contributionCents)}</dd></div><div><dt>Business money held by an owner</dt><dd>{money(page.summary.businessCustodyCents)}</dd></div></dl>
    <p className={styles.scope}>Recorded in Crest through {page.actualOn}. Business money held by an owner describes Crest’s funds; personal account balances stay private. A capital return also needs an available payment source.</p>
    <div className={styles.listHeading}><h4>{labels[page.kind]}</h4>{page.rows.length>0&&<button type="button" className="secondary" onClick={exportLoaded} disabled={working}>Export loaded records</button>}</div>
    {!page.rows.length?<p className={styles.empty}>Nothing recorded here yet. Owner-paid expenses and approved opening balances appear with their original source.</p>:<ul className={styles.records}>{page.rows.map(row=><li key={row.id}><details><summary><span><strong>{sourceLabels[row.sourceKind]}</strong><small>{row.effectiveOn} · {row.accountName}</small></span><span className={styles.amount}><strong>{money(row.availableCents)}</strong><small>{availableLabels[page.kind]}</small></span></summary><dl className={styles.facts}><div><dt>Original amount</dt><dd>{money(row.originalCents)}</dd></div><div><dt>{availableLabels[page.kind]}</dt><dd>{money(row.availableCents)}</dd></div><div><dt>Recorded account</dt><dd>{row.accountCode} · {row.accountName}</dd></div><div><dt>Original date</dt><dd>{row.effectiveOn}</dd></div></dl>{context.ownerRepayments&&page.kind==='obligation'&&row.availableCents!=='0'&&<button id={'owner-repay-button-'+row.id} type="button" disabled={working||context.writeState!=='ready'} onClick={()=>{setCapitalRoot(null);setFundingSelection(null);setReturnSelection(null);setActualSelection(null);setRepaymentRoot(row);}}>Record repayment</button>}{context.ownerCapitalReturns&&page.kind==='contribution'&&row.availableCents!=='0'&&<button id={'owner-capital-return-button-'+row.id} type="button" disabled={working||context.writeState!=='ready'} onClick={()=>{setFundingSelection(null);setReturnSelection(null);setActualSelection(null);setRepaymentRoot(null);setCapitalRoot(row);}}>Record capital return</button>}{context.ownerFundingEdits&&page.kind!=='custody'&&row.availableCents!=='0'&&<button id={'owner-funding-edit-button-'+row.id} type="button" className="secondary" disabled={working||context.writeState!=='ready'} onClick={()=>{setRepaymentRoot(null);setCapitalRoot(null);setReturnSelection(null);setActualSelection(null);setFundingSelection({root:row,direction:page.kind==='contribution'?'contribution_to_obligation':'obligation_to_contribution'});}}>Correct classification</button>}<button id={'owner-activity-button-'+row.id} type="button" className="secondary" disabled={working} onClick={()=>setActivityId(activityId===row.id?null:row.id)}>{activityId===row.id?'Hide activity':'View activity'}</button>{activityId===row.id&&<OwnerMoneyActivity key={row.id} context={context} kind={page.kind} rootId={row.id} actualOn={page.actualOn} timeZone={page.timeZone} financeSequence={page.financeSequence} originalCents={row.originalCents} availableCents={row.availableCents} ownerActionBusy={working} onReceiveReturn={(settlementId,buttonId)=>{setRepaymentRoot(null);setCapitalRoot(null);setFundingSelection(null);setReturnSelection(null);setActualSelection({settlementId,buttonId});}} onReviewReturn={(settlementId,buttonId)=>{setRepaymentRoot(null);setCapitalRoot(null);setFundingSelection(null);setReturnSelection({settlementId,buttonId});}} onStale={clear} onAccessDenied={onAccessDenied} onClose={()=>{setActivityId(null);requestAnimationFrame(()=>document.getElementById('owner-activity-button-'+row.id)?.focus());}}/>}{row.availableCents==='0'&&<p className={styles.scope}>The original record stays in history after its available amount has been used, repaid or reclassified.</p>}</details></li>)}</ul>}
    {page.nextCursor&&<button type="button" className="secondary" disabled={working} onClick={()=>void load(kind,true)}>Load more records</button>}
   </>}
  </>}
 {context.custodyIntervalReviews&&<OwnerCustodyReview context={context} onAccessDenied={onAccessDenied}/>}
 {context.ownerExternalEvidence&&<OwnerExternalEvidence context={context} onAccessDenied={onAccessDenied}/>}
 </section>;
}
