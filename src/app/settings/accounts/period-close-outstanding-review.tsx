'use client';
import {useState} from 'react';
import type {parsePeriodCloseOutstandingInventory} from '../../../bookkeeping/period-close-outstanding-contract';
import {dollars} from './opening-worksheet-fields';
import styles from './period-close-counts.module.css';
type Inventory=ReturnType<typeof parsePeriodCloseOutstandingInventory>;
export function PeriodCloseOutstandingReview({inventory}:{inventory:Inventory|null}){
 const [limit,setLimit]=useState(25);
 if(!inventory)return null;
 return <section className={styles.workReview} aria-labelledby="outstanding-review-heading"><header><div><p className={styles.eyebrow}>STATEMENT TIMING</p><h4 id="outstanding-review-heading">Uncleared statement items</h4><p>Book transactions still waiting to appear on your dedicated business statements as of {inventory.throughOn}.</p></div></header>
 {inventory.accounts.length===0?<p>No dedicated bank or wallet accounts require statement review in this inventory. Cash, checks and business funds held by you have separate controls.</p>:inventory.accounts.map(account=><article key={account.accountId}><h5>{account.name} · {account.code}</h5>{account.state!=='reviewed'?<><p>Current month-end statement review needed. An earlier or changed approval does not confirm this month's outstanding items.</p><a href="/settings/accounts#statement-reconciliation">Review statements</a></>:<><p>Supported by the current month-end reconciliation.</p>{account.statement?.timingItems.length===0?<p>No uncleared items in this approved statement.</p>:<ul className={styles.workItems}>{account.statement?.timingItems.slice(0,limit).map(item=><li key={JSON.stringify([item.kind,item.movementId,item.reference,item.sha256])}><div><strong>{item.kind==='opening'?item.reference:'Recorded book movement'}</strong><span>${dollars(item.signedCents)}</span></div><p>Recorded {item.effectiveOn} · Expected to clear {item.expectedClearOn}</p><p>{item.reason}</p></li>)}</ul>}</>}</article>)}{inventory.accounts.some(a=>(a.statement?.timingItems.length??0)>limit)&&<button type="button" onClick={()=>setLimit(n=>n+25)}>Show more uncleared items</button>}<p className={styles.workNote}>Timing evidence does not create, clear or adjust a payment. Classification and other month-end checks still apply.</p></section>;
}
