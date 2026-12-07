'use client';
import {useEffect,useRef,useState} from 'react';
import type {ReportPdf} from '../client/report-pdf';
import {financeAccounts} from '../client/finance-accounts';
import styles from './report-pdf-download.module.css';

export function ReportPdfDownload({reportName,createReport,disabled=false,available,label='Download '+reportName+' PDF'}:{reportName:string;createReport:()=>ReportPdf;disabled?:boolean;available?:boolean;label?:string}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[discovered,setDiscovered]=useState(false);
 const active=useRef<AbortController|null>(null),downloadUrl=useRef<string|null>(null);
 useEffect(()=>{
  const clear=()=>{active.current?.abort();active.current=null;if(downloadUrl.current)URL.revokeObjectURL(downloadUrl.current);downloadUrl.current=null;setBusy(false);setMessage('');};
  const hidden=()=>{if(document.visibilityState==='hidden')clear();};window.addEventListener('pagehide',clear);document.addEventListener('visibilitychange',hidden);
  return()=>{active.current?.abort();if(downloadUrl.current)URL.revokeObjectURL(downloadUrl.current);window.removeEventListener('pagehide',clear);document.removeEventListener('visibilitychange',hidden);};
 },[]);
 useEffect(()=>{if(available!==undefined)return;const controller=new AbortController();void financeAccounts.context(controller.signal).then(context=>{if(!controller.signal.aborted)setDiscovered(context.reportPdfDownloads===true);}).catch(()=>{});return()=>controller.abort();},[available]);
 async function download(){
  if(active.current||disabled)return;const controller=new AbortController();active.current=controller;setBusy(true);setMessage('Preparing your PDF…');
  let stage='snapshot';try{
   const report=createReport(),{signal}=controller;
   stage='renderer';const {renderReportPdf,sealReportPdf}=await import('../client/report-pdf');signal.throwIfAborted();const sealed=sealReportPdf(report);
   async function font(name:string){const response=await fetch('/fonts/'+name+'.ttf',{signal,mode:'same-origin',credentials:'omit',cache:'force-cache'});if(!response.ok)throw Error();const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.byteLength>2097152)throw Error();return bytes;}
   stage='fonts';const [regular,semibold]=await Promise.all([font('CrestReportSans-Regular'),font('CrestReportSans-SemiBold')]);
   stage='render';const bytes=await renderReportPdf(sealed,{regular,semibold},signal);signal.throwIfAborted();
   stage='authorize';const context=await financeAccounts.context(signal);if(context.businessId!==sealed.businessId)throw Error();
   const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(bytes))),sha256=Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('');
   await financeAccounts.authorizeReportPdfDownload(context,{businessId:sealed.businessId,kind:sealed.kind,period:sealed.period,observedAt:sealed.observedAt,timeZone:sealed.timeZone,filename:sealed.filename,sha256,byteSize:bytes.byteLength,units:sealed.units},signal);
   signal.throwIfAborted();stage='download';
   if(downloadUrl.current)URL.revokeObjectURL(downloadUrl.current);const url=URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer],{type:'application/pdf'}));downloadUrl.current=url;
   const link=document.createElement('a');link.href=url;link.download=sealed.filename;link.hidden=true;document.body.append(link);try{link.click();}finally{link.remove();}
   window.setTimeout(()=>{if(downloadUrl.current===url){URL.revokeObjectURL(url);downloadUrl.current=null;}},60000);
   setMessage('Download requested.');
  }catch(error){if(!controller.signal.aborted){console.error('REPORT_PDF_DOWNLOAD_FAILED',stage,error instanceof Error?error.name:'Error');setMessage(error instanceof Error&&error.message==='REPORT_PDF_FONT_COVERAGE_REQUIRED'?'The PDF font cannot preserve every character in this report. Download the CSV to keep the original text.':'The PDF could not be prepared. Your report is unchanged; try again or download the CSV.');}}
  finally{if(active.current===controller){active.current=null;setBusy(false);}}
 }
 if(!(available??discovered))return null;
 return <span className={styles.control}><button className="secondary" type="button" disabled={busy||disabled} onClick={()=>void download()} aria-label={busy?undefined:label}>{busy?'Preparing PDF…':label}</button>{message&&<small className={styles.feedback} role="status">{message}</small>}</span>;
}
