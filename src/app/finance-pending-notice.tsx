'use client';
import {documentDuplicateReviewPendingEvent} from '../client/pending-close-document-review';
import {supplierCancellationPendingEvent} from '../client/pending-supplier-cancellation';
import {duplicateReviewPendingEvent} from '../client/pending-close-duplicate-review';
import {custodyIntervalReviewPendingEvent} from '../client/pending-custody-interval-review';
import {useEffect,useState} from 'react';
import {financePendingInventory} from '../client/finance-pending-inventory';
import {ownerExternalAliasPendingEvent} from '../client/owner-external-alias-pending';
import styles from './finance-pending-notice.module.css';

export function FinancePendingNotice(){
 const [inventory,setInventory]=useState<ReturnType<typeof financePendingInventory>|null>(null);
 function refresh(){try{setInventory(financePendingInventory(window.sessionStorage));}catch{setInventory({state:'unavailable'});}}
 useEffect(()=>{
  const initial=window.setTimeout(()=>{if(document.visibilityState!=='hidden')refresh();},0);
  const clear=()=>setInventory(null),visible=()=>{if(document.visibilityState==='hidden')clear();else refresh();};
  window.addEventListener('focus',refresh);window.addEventListener('pageshow',refresh);window.addEventListener('pagehide',clear);window.addEventListener('storage',refresh);window.addEventListener(ownerExternalAliasPendingEvent,refresh);window.addEventListener(custodyIntervalReviewPendingEvent,refresh);window.addEventListener(duplicateReviewPendingEvent,refresh);window.addEventListener(documentDuplicateReviewPendingEvent,refresh);window.addEventListener(supplierCancellationPendingEvent,refresh);document.addEventListener('visibilitychange',visible);
  return()=>{window.clearTimeout(initial);window.removeEventListener('focus',refresh);window.removeEventListener('pageshow',refresh);window.removeEventListener('pagehide',clear);window.removeEventListener('storage',refresh);window.removeEventListener(ownerExternalAliasPendingEvent,refresh);window.removeEventListener(custodyIntervalReviewPendingEvent,refresh);window.removeEventListener(duplicateReviewPendingEvent,refresh);window.removeEventListener(documentDuplicateReviewPendingEvent,refresh);window.removeEventListener(supplierCancellationPendingEvent,refresh);document.removeEventListener('visibilitychange',visible);};
 },[]);
 if(inventory===null)return null;
 return <section className={styles.notice} aria-label="Accounting save references">
  <div className={styles.heading}><h2>Accounting save references</h2><button className="secondary" type="button" onClick={refresh}>Refresh references</button></div>
  {inventory.state==='unavailable'?<p role="status">Crest could not check this tab’s accounting references. Keep the tab open and check the original workflow before making another save.</p>:inventory.items.length===0?<p>No accounting references were found in this tab. This does not verify any save’s outcome.</p>:<>
   <p>This tab retains references for the actions below. Open the original workflow and check its save status before repeating an action.</p>
   <ul>{inventory.items.map(item=><li key={item.id}><span>{item.label}</span><a href={item.href}>Open {item.label.toLowerCase()} workflow<span aria-hidden="true"> →</span></a></li>)}</ul>
   <p className={styles.help}>For job or customer actions, reopen the original record. The workflow checks access and the exact saved result. References stay in this tab until that review resolves them.</p>
  </>}
 </section>;
}
