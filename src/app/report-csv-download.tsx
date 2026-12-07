'use client';
import {useEffect,useRef,useState} from 'react';
import {financeAccounts} from '../client/finance-accounts';
import {prepareReportCsv,type ReportCsv} from '../client/report-csv';
import styles from './report-pdf-download.module.css';

export function ReportCsvDownload({reportName,createReport,disabled=false,label='Download '+reportName+' CSV'}:{reportName:string;createReport:(signal:AbortSignal)=>ReportCsv|Promise<ReportCsv>;disabled?:boolean;label?:string}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const active=useRef<AbortController|null>(null),downloadUrl=useRef<string|null>(null);
 useEffect(()=>{
  const clear=()=>{active.current?.abort();active.current=null;if(downloadUrl.current)URL.revokeObjectURL(downloadUrl.current);downloadUrl.current=null;setBusy(false);setMessage('');};
  const hidden=()=>{if(document.visibilityState==='hidden')clear();};window.addEventListener('pagehide',clear);document.addEventListener('visibilitychange',hidden);
  return()=>{active.current?.abort();if(downloadUrl.current)URL.revokeObjectURL(downloadUrl.current);window.removeEventListener('pagehide',clear);document.removeEventListener('visibilitychange',hidden);};
 },[]);
 async function download(){
  if(active.current||disabled)return;const controller=new AbortController();active.current=controller;setBusy(true);setMessage('Preparing your CSV…');
  try{
   const report=createReport(controller.signal);
   const sealed=report instanceof Promise?await prepareReportCsv(await report,controller.signal):await prepareReportCsv(report,controller.signal),context=await financeAccounts.context(controller.signal);
   if(context.businessId!==sealed.metadata.businessId||context.reportPdfDownloads!==true)throw Error('REPORT_CSV_ACCESS_REQUIRED');
   await financeAccounts.authorizeReportPdfDownload(context,sealed.metadata,controller.signal);controller.signal.throwIfAborted();
   if(downloadUrl.current)URL.revokeObjectURL(downloadUrl.current);
   const url=URL.createObjectURL(new Blob([Uint8Array.from(sealed.bytes).buffer],{type:'text/csv;charset=utf-8'}));downloadUrl.current=url;
   const link=document.createElement('a');link.href=url;link.download=sealed.metadata.filename;link.hidden=true;document.body.append(link);try{link.click();}finally{link.remove();}
   window.setTimeout(()=>{if(downloadUrl.current===url){URL.revokeObjectURL(url);downloadUrl.current=null;}},60000);setMessage('Download requested.');
  }catch{if(!controller.signal.aborted)setMessage('The CSV could not be authorized. Nothing was downloaded. Try again or reload the report.');}
  finally{if(active.current===controller){active.current=null;setBusy(false);}}
 }
 return <span className={styles.control}><button className="secondary" type="button" disabled={busy||disabled} onClick={()=>void download()} aria-label={busy?undefined:label}>{busy?'Preparing CSV…':label}</button>{message&&<small className={styles.feedback} role="status">{message}</small>}</span>;
}
