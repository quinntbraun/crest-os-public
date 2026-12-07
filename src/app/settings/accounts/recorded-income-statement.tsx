'use client';

import {useEffect,useRef,useState} from 'react';
import {AuthenticationError} from '../../../client/authentication';
import {expenseDollars} from '../../../bookkeeping/expenses/expense-contract';
import {incomeSections} from '../../../bookkeeping/recorded-income-statement';
import {downloadFinanceHistory,financeAccounts} from '../../../client/finance-accounts';
import {unresolvedReportWarning} from '../../../client/unclassified-report-warning';
import styles from './screen.module.css';
import {FinancialReportHeader} from './financial-report-header';
import {ReportReadingSummary} from './report-reading-summary';
import {ReportPdfDownload} from '../../report-pdf-download';
import {ReportCsvDownload} from '../../report-csv-download';
import {reportPeriod} from '../../../client/report-pdf-model';
import {incomeDetailCsv} from '../../../client/income-detail-csv';
import type {ReportPdf} from '../../../client/report-pdf';

type Report=Awaited<ReturnType<typeof financeAccounts.readRecordedIncomeStatement>>;
const coverage='Fictional posted records only. Opening balances, reconciliations and some costs are incomplete.';
const basis='Operational books · invoice-issued recognition';
const supplierBasis='Operational books · revenue at invoice issue and supplier costs when incurred';
const dateFormat=new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'});
const displayDate=(date:string)=>dateFormat.format(new Date(date+'T12:00:00Z'));
const usd=(cents:bigint)=>cents<0n?'-$'+expenseDollars(String(-cents)):'$'+expenseDollars(String(cents));

export function RecordedIncomeStatement({businessId,initialFrom='',initialThrough='',onFromChange,onThroughChange,onAccessDenied,pdfAvailable=false}:{businessId:string;pdfAvailable?:boolean;
 initialFrom?:string;initialThrough?:string;onFromChange?:(value:string)=>void;onThroughChange?:(value:string)=>void;onAccessDenied?:()=>void}){
 const [from,setFrom]=useState(initialFrom);
 const [through,setThrough]=useState(initialThrough);
 const [report,setReport]=useState<Report|null>(null);
 const reportCoverage=(report&&'openingBalancesIncluded' in report
  ?(report.openingBalancesIncluded?'Opening balances are covered but do not count as income. ':'No effective opening entry through this date. ')+'Recorded income and expenses; reconciliation remains unverified.'
  :coverage)+(report?' '+unresolvedReportWarning(report):'');
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const active=useRef<AbortController|null>(null);
 function clear(){
  active.current?.abort();active.current=null;
  setReport(null);setMessage('');setBusy(false);
 }
 useEffect(()=>{
  const hidden=()=>{if(document.visibilityState==='hidden')clear();};
  window.addEventListener('pagehide',clear);
  document.addEventListener('visibilitychange',hidden);
  return ()=>{
   active.current?.abort();
   window.removeEventListener('pagehide',clear);
   document.removeEventListener('visibilitychange',hidden);
  };
 },[]);
 async function load(){
  if(active.current)return;
  const controller=new AbortController();active.current=controller;
  const {signal}=controller;
  setReport(null);setBusy(true);setMessage('Checking the posted ledger…');
  try{
   const context=await financeAccounts.context(signal);
   if(signal.aborted)return;
   if(context.businessId!==businessId||!context.recordedIncomeStatement)throw Error();
   const result=await financeAccounts.readRecordedIncomeStatement(context,from,through,signal);
   if(signal.aborted)return;
   setReport(result);
   setMessage(result.rows.length?'Recorded income loaded.':'No income or expense was posted for these dates.');
  }catch(error){if(!signal.aborted){
   const denied=error instanceof AuthenticationError&&error.kind==='denied';
   if(denied)onAccessDenied?.();
   setMessage(denied?'Sign in again to review the income statement.':'Crest could not verify the income statement. Check the dates and try again.');
  }}
  finally{if(active.current===controller){active.current=null;setBusy(false);}}
 }
 const sections=Object.entries(incomeSections).map(([key,label])=>{
  const rows=report?.rows.filter(row=>row.section===key)??[];
  return {key,label,rows,total:rows.reduce((sum,row)=>sum+BigInt(row.incomeCents),0n)};
 });
 function pdf(kind:'income'|'revenue'|'expenses'):ReportPdf{
  if(!report)throw Error();
  const title=kind==='income'?'Income statement':kind==='revenue'?'Revenue and other income':'Recorded expenses',selected=sections.filter(section=>kind==='income'||(kind==='expenses'?section.key==='expense':section.key!=='expense'));
  const amount=(value:bigint)=>usd(kind==='expenses'?-value:value),total=selected.reduce((sum,section)=>sum+section.total,0n);
  return {businessId,kind,title,period:reportPeriod(report.fromOn,report.throughOn),observedAt:report.observedAt,timeZone:report.timeZone,coverage:reportCoverage,basis:report.schemaVersion>=2?supplierBasis:basis,units:'USD',filename:'crest-'+kind+'-'+report.fromOn+'-to-'+report.throughOn+'.pdf',columns:[{label:'Account',weight:5},{label:kind==='income'?'Income contribution':'Amount',weight:2,numeric:true}],
   rows:[...selected.flatMap(({label,rows,total})=>[...rows.map(row=>({cells:[row.code+' · '+row.name+(row.active?'':' (Archived)'),amount(BigInt(row.incomeCents))]})),{cells:[label+' subtotal',amount(total)],emphasis:true}]),{cells:[kind==='income'?'Recorded-book net income':'Total '+title.toLowerCase(),amount(total)],emphasis:true}]};
 }
 function csvRows(){
  if(!report)throw Error('REPORT_CSV_REVIEW_REQUIRED');
  return [
   ['From','Through','Currency','Timezone','Observed UTC','Report version','Coverage start','Basis','Coverage'],
   [report.fromOn,report.throughOn,report.currency,report.timeZone,report.observedAt,String(report.schemaVersion),
    report.coverageStart??'',report.schemaVersion>=2?supplierBasis:basis,reportCoverage],
   [],
   ['Section','Account code','Account','Status','Posted debit cents','Posted credit cents','Net income contribution cents'],
   ...sections.flatMap(({label,rows,total})=>[
    ...rows.map(row=>[label,row.code,row.name,row.active?'Active':'Archived',BigInt(row.debitCents),BigInt(row.creditCents),BigInt(row.incomeCents)]),
    [label,'','Subtotal','','','',total],
   ]),
   ['','','Recorded-book net income','','','',BigInt(report.netIncomeCents)],
  ];
 }
 function download(){
  if(!report)return;downloadFinanceHistory((report.schemaVersion>=3?'crest-income-':'crest-fictional-income-')+report.fromOn+'-to-'+report.throughOn+'.csv',csvRows());
 }
 return <details className="review-card" open onToggle={event=>{if(event.target===event.currentTarget&&!event.currentTarget.open)clear();}}>
  <summary>Income statement</summary>
  <section aria-label="Recorded income statement" aria-busy={busy} className="trial-balance">
   {!report&&<p>Load recorded income and expenses for the selected dates. The report shows its source coverage.</p>}
   <ReportReadingSummary snapshot={report} loading={busy&&!report}>{report&&<FinancialReportHeader period={<>Income statement · <time dateTime={report.fromOn}>{displayDate(report.fromOn)}</time>
      {report.fromOn!==report.throughOn&&<> to <time dateTime={report.throughOn}>{displayDate(report.throughOn)}</time></>}</>}
      timeZone={report.timeZone} observedAt={report.observedAt} scopeLabel="Coverage incomplete"
      coverage={reportCoverage} basis={report.schemaVersion>=2?supplierBasis:basis}
      details={<>{report.coverageStart&&<p className="field-help">First recorded posting {report.coverageStart}.</p>}<p className={styles.reportAmount}><span>Recorded-book net income</span> <strong>{usd(BigInt(report.netIncomeCents))}</strong></p></>}
      action={<>{pdfAvailable?<ReportCsvDownload reportName="income statement" label="Download income statement CSV" createReport={()=>({scope:{businessId,kind:'income',period:reportPeriod(report.fromOn,report.throughOn),observedAt:report.observedAt,timeZone:report.timeZone,filename:'crest-income-'+report.fromOn+'-to-'+report.throughOn+'.csv',units:'USD'},rows:csvRows()})}/>:<button type="button" className="secondary" onClick={download}>Download income statement CSV</button>}
       <ReportPdfDownload reportName="income statement" available={pdfAvailable} label="Income PDF" createReport={()=>pdf('income')}/>
       {pdfAvailable&&<ReportCsvDownload reportName="revenue and other income" label="Revenue CSV" createReport={()=>incomeDetailCsv(report,'revenue',reportCoverage,report.schemaVersion>=2?supplierBasis:basis)}/>}
       <ReportPdfDownload reportName="revenue and other income" available={pdfAvailable} label="Revenue PDF" createReport={()=>pdf('revenue')}/>
       {pdfAvailable&&<ReportCsvDownload reportName="recorded expenses" label="Expenses CSV" createReport={()=>incomeDetailCsv(report,'expenses',reportCoverage,report.schemaVersion>=2?supplierBasis:basis)}/>}
       <ReportPdfDownload reportName="recorded expenses" available={pdfAvailable} label="Expenses PDF" createReport={()=>pdf('expenses')}/></>}/>}</ReportReadingSummary>
      <form className={styles.incomeForm} onSubmit={event=>{event.preventDefault();void load();}}>
    <label>From date<input type="date" required value={from} disabled={busy}
     onChange={event=>{setFrom(event.target.value);onFromChange?.(event.target.value);setReport(null);setMessage('');}}/></label>
    <label>Through date<input type="date" required value={through} min={from||undefined} disabled={busy}
     onChange={event=>{setThrough(event.target.value);onThroughChange?.(event.target.value);setReport(null);setMessage('');}}/></label>
    <button type="submit" className="secondary" disabled={busy}>Load income statement</button>
   </form>
   <p role="status">{message}</p>
   {report&&<>

    <div className={styles.balanceScroll} tabIndex={0} role="region" aria-label="Income and expense totals">
     <table className={styles.balanceTable}>
      <thead><tr><th scope="col">Category</th><th scope="col">Amount</th></tr></thead>
      <tbody>{sections.map(({label,total})=><tr key={label}><th scope="row">{label}</th><td>{usd(total)}</td></tr>)}</tbody>
      <tfoot><tr><th scope="row">Recorded-book net income</th><td>{usd(BigInt(report.netIncomeCents))}</td></tr></tfoot>
     </table>
    </div>
    <p className="field-help">Account detail is in the CSV. Open Journal entries in the trial balance to review postings.</p>
   </>}
  </section>
 </details>;
}
