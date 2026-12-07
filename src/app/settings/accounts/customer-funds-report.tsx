'use client';

import {useEffect,useRef,useState} from 'react';
import {AuthenticationError} from '../../../client/authentication';
import type {parseCustomerFundsReport} from '../../../bookkeeping/customer-funds-report-contract';
import {expenseDollars} from '../../../bookkeeping/expenses/expense-contract';
import {downloadFinanceHistory,financeAccounts} from '../../../client/finance-accounts';
import {customerFundsReportCsvRows} from '../../../client/customer-funds-report-export';
import styles from './screen.module.css';
import {FinancialReportHeader} from './financial-report-header';
import {ReportReadingSummary} from './report-reading-summary';
import {ReportCsvDownload} from '../../report-csv-download';

const dateFormat=new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'});
const displayDate=(date:string)=>dateFormat.format(new Date(date+'T12:00:00Z'));
const usd=(cents:string)=>'$'+expenseDollars(cents);

export function CustomerFundsReport({businessId,includesRefundTransfers=false,initialThrough='',onThroughChange,onAccessDenied,downloadAccessAvailable=false}:{businessId:string;includesExcess?:boolean;includesRefundTransfers?:boolean;downloadAccessAvailable?:boolean;
  initialThrough?:string;onThroughChange?:(value:string)=>void;onAccessDenied?:()=>void}){
  const [through,setThrough]=useState(initialThrough);
  const [report,setReport]=useState<ReturnType<typeof parseCustomerFundsReport>|null>(null);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const active=useRef<AbortController|null>(null);

  function clear(){
    active.current?.abort();
    active.current=null;
    setReport(null);
    setStatus('');
    setBusy(false);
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
    const controller=new AbortController();
    active.current=controller;
    const {signal}=controller;
    setReport(null);
    setBusy(true);
    setStatus('Checking customer funds…');
    try{
      const context=await financeAccounts.context(signal);
      if(!context.customerFundsReport||context.businessId!==businessId)throw Error();
      const result=await financeAccounts.readCustomerFundsReport(context,through||null,signal);
      if(signal.aborted)return;
      setReport(result);
      setStatus(result.lotCount==='0'?'No posted customer funds were held on this date.':'Customer funds matched the ledger.');
    }catch(error){
      if(!signal.aborted){
        const denied=error instanceof AuthenticationError&&error.kind==='denied';
        if(denied)onAccessDenied?.();
        setStatus(denied?'Sign in again to review customer funds.':'Crest could not verify customer funds. Check the date and connection, then try again.');
      }
    }finally{
      if(active.current===controller){active.current=null;setBusy(false);}
    }
  }

  function download(){
    if(!report)return;
    downloadFinanceHistory('crest-customer-funds-'+report.throughOn+'.csv',customerFundsReportCsvRows(report));
  }

  return <details className="review-card" open onToggle={event=>{if(event.target===event.currentTarget&&!event.currentTarget.open)clear();}}>
    <summary onClick={event=>{if(event.currentTarget.closest('details')?.open)clear();}}>{includesRefundTransfers?'Available customer funds':'Customer funds held'}</summary>
    <section aria-label="Customer funds held" aria-busy={busy}>
      <p className="field-help">Customer funds checked against the recorded customer-funds liability. The report identifies included opening deposits and their documented refund limits.
       {includesRefundTransfers&&' Funds set aside for returned refunds appear in the trial balance under Refunds still due.'}</p>
      <ReportReadingSummary snapshot={report} loading={busy&&!report}>{report&&<FinancialReportHeader period={<>Customer funds · As of <time dateTime={report.throughOn}>{displayDate(report.throughOn)}</time></>}
          timeZone={report.timeZone} observedAt={report.observedAt} scopeLabel="Posted customer funds"
          coverage={(report.includesOpening?'Includes opening deposits. ':'')+(report.truncated?'Details and CSV list the first 100 entries by date. Total held includes all recorded customer funds.':'Details and CSV cover all held entries in this report.')}
          details={<p className={styles.reportAmount}><span>Total held</span> <strong>{usd(report.totalCents)}</strong></p>}
          action={downloadAccessAvailable?<ReportCsvDownload reportName="listed customer funds" label="Download listed funds (CSV)" createReport={()=>({scope:{businessId,kind:'customer_funds',period:'Through '+report.throughOn+' · listed entries',observedAt:report.observedAt,timeZone:report.timeZone,filename:'crest-customer-funds-'+report.throughOn+'.csv',units:'USD'},rows:customerFundsReportCsvRows(report)})}/>:report.rows.length>0&&<button className="secondary" type="button" onClick={download}>Download listed funds (CSV)</button>}/>}</ReportReadingSummary>
      <form onSubmit={event=>{event.preventDefault();void load();}}>
        <label>Through date (optional)<input type="date" min="1900-01-01" value={through} disabled={busy}
          onChange={event=>{setThrough(event.target.value);onThroughChange?.(event.target.value);setReport(null);setStatus('');}}/></label>
        <p className="field-help">Leave blank for today in the workspace time zone.</p>
        <button className="secondary" type="submit" disabled={busy}>Load customer funds</button>
      </form>
      <p role="status">{status}</p>
      {report&&<>

        {report.rows.length>0&&<details>
          <summary>Held funds by customer ({report.rows.length} of {report.lotCount} entries)</summary>
          {report.truncated&&<p className="field-help">Showing the first 100 entries by date. The total includes all posted customer funds.</p>}
          <ul className={styles.agingInvoices}>
            {report.rows.map(row=><li key={row.lotId}>
              <div><strong>{row.customerName}</strong><span>{row.opening?'Opening balance from ':'Held since '}<time dateTime={row.heldOn}>{displayDate(row.heldOn)}</time></span>
               {row.opening&&<><span>Original reference · {row.opening.reference}</span><span>Documented refund limit · {usd(row.opening.refundableCents)}</span></>}
              </div>
              <strong>{usd(row.heldCents)}</strong>
            </li>)}
          </ul>
        </details>}
      </>}
    </section>
  </details>;
}
