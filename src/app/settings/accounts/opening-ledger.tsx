'use client';
import {completeJournalCsv} from '../../../client/complete-journal-csv';
import {useCallback,useEffect,useRef,useState} from 'react';
import {AuthenticationError} from '../../../client/authentication';
import {financeAccounts,downloadFinanceHistory,OpeningReportChanged} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {journalSourceLabel,openingKindLabels,openingBalanceCsvRows,openingJournalCsvRows,openingSourceCsvRows,openingLedgerMoney as usd} from '../../../client/opening-ledger-export';
import {FinancialAccessRecovery} from '../../financial-access-recovery';
import {unresolvedReportWarning} from '../../../client/unclassified-report-warning';
import {FinancialReportHeader} from './financial-report-header';
import {RecordedBalanceSheet} from './recorded-balance-sheet';
import {ReportPdfDownload} from '../../report-pdf-download';
import {ReportCsvDownload} from '../../report-csv-download';
import styles from './opening-ledger.module.css';
type Balance=Awaited<ReturnType<typeof financeAccounts.readOpeningTrialBalance>>;
type Journal=Awaited<ReturnType<typeof financeAccounts.readOpeningJournal>>;
type Source=Extract<Awaited<ReturnType<typeof financeAccounts.readOpeningLedgerSource>>,{state:'ready'}>;
function checkedTime(value:string,timeZone:string){try{return new Intl.DateTimeFormat('en-US',{timeStyle:'short',timeZone}).format(new Date(value));}catch{return value;}}

export function OpeningLedger({businessId,initialThrough='',onThroughChange,onAccessDenied,pdfAvailable=false}:{businessId:string;pdfAvailable?:boolean;
 initialThrough?:string;onThroughChange?:(date:string)=>void;onAccessDenied:()=>void}){
 const [through,setThrough]=useState(initialThrough),[balance,setBalance]=useState<Balance|null>(null);
 const [journal,setJournal]=useState<Journal|null>(null),[source,setSource]=useState<Source|null>(null);
 const [account,setAccount]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[signedOut,setSignedOut]=useState(false);
 const active=useRef<AbortController|null>(null),feedback=useRef<HTMLParagraphElement>(null),sourcePanel=useRef<HTMLElement>(null),journalPanel=useRef<HTMLElement>(null);
 const clear=useCallback(()=>{
  active.current?.abort();active.current=null;setBalance(null);setJournal(null);setSource(null);setAccount('');setBusy(false);setMessage('');setSignedOut(false);
 },[]);
 useEffect(()=>{
  const hidden=()=>{if(document.visibilityState==='hidden')clear();};
  const restored=(event:PageTransitionEvent)=>{if(event.persisted)clear();};
  document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',restored);
  return ()=>{active.current?.abort();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',restored);};
 },[clear]);
 useEffect(()=>{if(source)sourcePanel.current?.focus();},[source]);
 useEffect(()=>{if(journal)journalPanel.current?.focus();},[journal]);
 function run(action:(context:FinanceAccountContext,signal:AbortSignal)=>Promise<void>,working:string){
  if(active.current)return;
  const controller=new AbortController();active.current=controller;setBusy(true);setMessage(working);
  void(async()=>{try{
   const context=await financeAccounts.context(controller.signal);if(controller.signal.aborted)return;
   if(context.businessId!==businessId||!context.openingPostedReports){clear();setMessage('This ledger view is unavailable for the current workspace.');return;}
   setSignedOut(false);await action(context,controller.signal);
  }catch(error){if(!controller.signal.aborted){
   if(error instanceof AuthenticationError&&error.kind==='denied'){clear();setSignedOut(true);setMessage('Sign in again to review the ledger.');onAccessDenied();}
   else if(error instanceof OpeningReportChanged){setBalance(null);setJournal(null);setSource(null);setAccount('');setMessage('The ledger changed. Reload balances before continuing.');}
   else setMessage('The report could not be verified. Check your connection and load it again.');
  }}finally{if(active.current===controller){active.current=null;setBusy(false);feedback.current?.focus();}}})();
 }
 function loadBalances(){
  if(active.current)return;setBalance(null);setJournal(null);setSource(null);setAccount('');
  run(async(context,signal)=>{const result=await financeAccounts.readOpeningTrialBalance(context,through||null,signal);if(signal.aborted)return;
   setBalance(result);setMessage(result.rows.length?'Balances checked. Choose an account to explore its transactions.':'There are no recorded ledger entries through this date.');
  },'Checking account balances…');
 }
 function loadJournal(selected=account,next=false){
  if(active.current||!balance||next&&!journal?.nextAfterLineId)return;
  const after=next?journal!.nextAfterLineId:null,hash=next?journal!.sourceSha256:null,date=balance.throughOn;
  setAccount(selected);setJournal(null);setSource(null);
  run(async(context,signal)=>{
   const result=await financeAccounts.readOpeningJournal(context,date,selected||null,after,hash,signal);if(signal.aborted)return;
   setJournal(result);setMessage(result.rows.length?'Journal page checked.':'There are no journal lines for this selection.');
  },'Checking transactions…');
 }
 function inspect(row:Journal['rows'][number]){
  if(!('componentId' in row.source)||!row.source.componentId||!row.source.sourceSha256||active.current)return;
  const expected=row.source,componentId=row.source.componentId,sourceSha256=row.source.sourceSha256;setSource(null);
  run(async(context,signal)=>{
   const result=await financeAccounts.readOpeningLedgerSource(context,componentId,sourceSha256,signal);if(signal.aborted)return;
   if(result.state==='absent'){setMessage('The original opening record could not be matched. Reload the journal.');return;}
   if(result.cutoverId!==expected.id||result.sourceId!==expected.sourceId||result.sourceItemId!==expected.sourceItemId
    ||result.sourceVersion!==expected.sourceVersion||result.kind!==expected.componentKind||result.accountId!==row.accountId
    ||result.debitCents!==row.debitCents||result.creditCents!==row.creditCents)throw Error('OPENING_SOURCE_MISMATCH');
   setSource(result);setMessage('Original opening record checked.');
  },'Checking the original record…');
 }
 return <details className="review-card" open onToggle={event=>{if(event.target===event.currentTarget&&!event.currentTarget.open)clear();}}>
  <summary>Account balances & transaction history</summary>
  <section className={styles.workspace} aria-label="Account balances and transaction history" aria-busy={busy}>
   <form className={styles.filters} onSubmit={event=>{event.preventDefault();loadBalances();}}>
    <label>Balances through<input type="date" min="1900-01-01" value={through} disabled={busy} onChange={event=>{
     setThrough(event.target.value);onThroughChange?.(event.target.value);setBalance(null);setJournal(null);setSource(null);setAccount('');setMessage('');
    }}/><span>Leave blank for today in your workspace time zone.</span></label>
    <button className="primary-action" type="submit" disabled={busy}>Load balances</button>
   </form>
   <p ref={feedback} role="status" tabIndex={-1}>{message}</p>
   {signedOut&&<FinancialAccessRecovery returnTo="accounting" label="Ledger access recovery"/>}
   {balance&&<>
    <FinancialReportHeader sticky={false} period={<>Ledger · Through <time dateTime={balance.throughOn}>{balance.throughOn}</time></>}
     timeZone={balance.timeZone} observedAt={balance.observedAt} scopeLabel="Coverage incomplete"
     coverage={(balance.coverage.openingBalancesIncluded?'Includes recorded transactions and verified opening entries. Account reconciliation and remaining setup must still be completed.':'Recorded transactions only; there is no effective opening entry through this date.')+' '+unresolvedReportWarning(balance)}
     action={<>{pdfAvailable?<ReportCsvDownload reportName="ledger balances" label="Download account balances" disabled={busy} createReport={()=>({scope:{businessId,kind:'ledger_balances',period:'Through '+balance.throughOn,observedAt:balance.observedAt,timeZone:balance.timeZone,filename:'crest-account-balances-'+balance.throughOn+'.csv',units:'USD'},rows:openingBalanceCsvRows(balance)})}/>:<button className="secondary" type="button" disabled={busy} onClick={()=>downloadFinanceHistory('crest-account-balances-'+balance.throughOn+'.csv',openingBalanceCsvRows(balance))}>Download account balances</button>}
      <ReportPdfDownload reportName="ledger balances" available={pdfAvailable} disabled={busy} createReport={()=>({businessId,kind:'ledger_balances',title:'Ledger balances',period:'Through '+balance.throughOn,observedAt:balance.observedAt,timeZone:balance.timeZone,coverage:(balance.coverage.openingBalancesIncluded?'Includes recorded transactions and verified opening entries. Reconciliation remains unverified.':'Recorded transactions only; there is no effective opening entry through this date. Reconciliation remains unverified.')+' '+unresolvedReportWarning(balance),basis:'Recorded ledger · account balances in USD',units:'USD',filename:'crest-ledger-balances-'+balance.throughOn+'.pdf',
       columns:[{label:'Account',weight:4},{label:'Debits',weight:3,numeric:true},{label:'Credits',weight:3,numeric:true},{label:'Balance',weight:3,numeric:true}],rows:[...balance.rows.map(row=>({cells:[row.code+' · '+row.name,usd(row.debitCents),usd(row.creditCents),usd(row.balanceCents)]})),{cells:['Total',usd(balance.totals.debitCents),usd(balance.totals.creditCents),''],emphasis:true}]})}/></>}/>
    <div className={styles.totals}><div><span>Total debits</span><strong>{usd(balance.totals.debitCents)}</strong></div><div><span>Total credits</span><strong>{usd(balance.totals.creditCents)}</strong></div></div>
    <div className={styles.accounts} aria-label="Recorded account balances">
     {balance.rows.map(row=><button className={styles.account} type="button" key={row.accountId} disabled={busy}
      onClick={()=>loadJournal(row.accountId)} title={'View transactions for '+row.name}>
      <span className={styles.code}>{row.code}</span><span>{row.name}</span><strong>{usd(row.balanceCents)}</strong><span aria-hidden="true">↗</span>
     </button>)}
    </div>
    <RecordedBalanceSheet balance={balance} journalBusy={busy} selectJournalAccount={id=>loadJournal(id)} stickyHeader={false} pdfAvailable={pdfAvailable}/>
    <form className={styles.filters} onSubmit={event=>{event.preventDefault();loadJournal();}}>
     <label>Transactions for<select value={account} disabled={busy} onChange={event=>{setAccount(event.target.value);setJournal(null);setSource(null);}}>
      <option value="">All accounts</option>{balance.rows.map(row=><option key={row.accountId} value={row.accountId}>{row.code} · {row.name}</option>)}
     </select></label><button className="secondary" type="submit" disabled={busy}>Load journal</button>
    </form>
   </>}
   {journal&&<section ref={journalPanel} tabIndex={-1} className={styles.journal} aria-label="Checked journal page">
    <header className={styles.sectionTitle}><div><h3>Transaction history</h3><p>{journal.rows.length} lines on this page · {journal.timeZone}</p></div>
     {pdfAvailable?<ReportCsvDownload reportName="loaded journal page" label="Download this page" disabled={busy} createReport={()=>({scope:{businessId,kind:'journal_page',period:'Through '+journal.throughOn,observedAt:journal.observedAt,timeZone:journal.timeZone,filename:'crest-journal-page-'+journal.throughOn+'.csv',units:'USD'},rows:openingJournalCsvRows(journal)})}/>:<button className="secondary" type="button" disabled={busy} onClick={()=>downloadFinanceHistory('crest-journal-page-'+journal.throughOn+'.csv',openingJournalCsvRows(journal))}>Download this page</button>}
     {pdfAvailable&&<ReportCsvDownload reportName="all selected journal lines" label="Download all selected lines" disabled={busy} createReport={async signal=>{const selection={businessId,throughOn:journal.throughOn,accountId:account||null,sourceSha256:journal.sourceSha256},context=await financeAccounts.context(signal);if(context.businessId!==businessId||!context.reportPdfDownloads)throw Error('COMPLETE_JOURNAL_ACCESS_REQUIRED');return completeJournalCsv(selection,(after,hash,currentSignal)=>financeAccounts.readOpeningJournal(context,selection.throughOn,selection.accountId,after,hash,currentSignal),signal);}}/>}
     <ReportPdfDownload reportName="loaded journal page" available={pdfAvailable} disabled={busy} createReport={()=>({businessId,kind:'journal_page',title:'Journal entries · loaded page',period:'Through '+journal.throughOn,observedAt:journal.observedAt,timeZone:journal.timeZone,coverage:'Only the loaded journal page. '+(journal.hasMore?'More entries exist; this is not the complete ledger.':'This is the final page; earlier pages are not included.')+' Reconciliation remains unverified. '+unresolvedReportWarning(journal),basis:'Source snapshot '+journal.sourceSha256,units:'USD',filename:'crest-journal-page-'+journal.throughOn+'.pdf',
      columns:[{label:'Date / source',weight:3},{label:'Account',weight:4},{label:'Debit',weight:3,numeric:true},{label:'Credit',weight:3,numeric:true}],rows:journal.rows.map(row=>({cells:[row.effectiveOn+' · '+journalSourceLabel(row.source)+'\n'+row.source.id,row.code+' · '+row.name,usd(row.debitCents),usd(row.creditCents)]}))})}/></header>
    {unresolvedReportWarning(journal)&&<p className="field-help">{unresolvedReportWarning(journal)}</p>}
    <p className="field-help">Opening entries appear first on their date. Running balances include earlier pages. This page was checked at <time dateTime={journal.observedAt}>{checkedTime(journal.observedAt,journal.timeZone)}</time>.</p>
    <ol className={styles.lines}>{journal.rows.map(row=><li key={row.lineId} className={styles.line}>
     <div><time dateTime={row.effectiveOn}>{row.effectiveOn}</time><h4>{journalSourceLabel(row.source)}</h4><p>{row.code} · {row.name}</p></div>
     <dl><div><dt>{row.debitCents==='0'?'Credit':'Debit'}</dt><dd>{usd(row.debitCents==='0'?row.creditCents:row.debitCents)}</dd></div><div><dt>Running balance</dt><dd>{usd(row.runningBalanceCents)}</dd></div></dl>
     {'componentId' in row.source?<button className="secondary" type="button" disabled={busy} onClick={()=>inspect(row)}>View starting record</button>
      :<details className={styles.reference}><summary>Record reference</summary><code>{row.source.id}</code></details>}
    </li>)}</ol>
    {journal.hasMore&&<button className="secondary" type="button" disabled={busy} onClick={()=>loadJournal(account,true)}>Next journal page</button>}
    {!journal.hasMore&&journal.rows.length>0&&<p className="field-help">End of this journal selection.</p>}
   </section>}
   {source&&<section ref={sourcePanel} tabIndex={-1} className={styles.source} aria-label="Original opening record">
    <header className={styles.sectionTitle}><div><p>{openingKindLabels[source.kind]}</p><h3>{source.reference}</h3></div><button className="secondary" type="button" onClick={()=>setSource(null)}>Close record</button></header>
    <p>Starting record as of <time dateTime={source.openedOn}>{source.openedOn}</time>. This is the retained opening evidence.</p>
    {source.description&&<p>{source.description}</p>}
    <dl><div><dt>{source.debitCents==='0'?'Credit':'Debit'}</dt><dd>{usd(source.debitCents==='0'?source.creditCents:source.debitCents)}</dd></div></dl>
    {source.documents.length>0&&<><h4>Evidence references</h4><ul>{source.documents.map(document=><li key={document.reference+document.sha256}>{document.reference}</li>)}</ul></>}
    <button className="secondary" type="button" disabled={busy} onClick={()=>downloadFinanceHistory('crest-opening-record-'+source.openedOn+'.csv',openingSourceCsvRows(source))}>Download record references</button>
   </section>}
  </section>
 </details>;
}
