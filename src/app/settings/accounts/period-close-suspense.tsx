import type {parsePeriodCloseSuspenseInventoryWire} from '../../../bookkeeping/period-close-suspense-contract';
import {dollars} from './opening-worksheet-fields';
import styles from './period-close-counts.module.css';

export function PeriodCloseSuspense({inventory}:{inventory:ReturnType<typeof parsePeriodCloseSuspenseInventoryWire>}){
  const accounts=inventory.rows.filter(row=>row.needsReview);
  const items=inventory.openItems;
  const count=items?.length??accounts.reduce((n,row)=>n+row.lines.length,0);
  return <section className={styles.workReview} aria-labelledby="closing-suspense-heading">
    <header><div>
      <p className={styles.eyebrow}>CLASSIFICATION AT MONTH-END</p>
      <h4 id="closing-suspense-heading">Unclassified money</h4>
      <p>Recorded suspense and unidentified money through {inventory.throughOn}.</p>
    </div></header>
    {count===0?<p>{items?'No open amounts remain on these entries.':'No entries in the suspense accounts checked.'}
      {' '}Other required month-end reviews still apply.</p>:<>
      <p className={styles.warning}>{count} {count===1?'entry needs':'entries need'} classification before closing.
        {' '}An offsetting balance does not resolve these records.</p>
      <ul className={styles.workItems}>{accounts.map(row=><li key={row.accountId}>
        <strong>{row.name}</strong>
        <p>{row.controlKind==='suspense_outflow'?'Unclassified outgoing money':'Unidentified incoming money'}
          {items?' · $'+dollars(BigInt(row.netDebitCents)<0n?row.netDebitCents.slice(1):row.netDebitCents)+' open':
            ' · '+row.lines.length+(row.lines.length===1?' entry':' entries')}{!row.active?' · Archived account':''}</p>
        <small>Resolve the original classification. These entries cannot be approved as unfinished costs.</small>
        {items&&<details><summary>Review open entries</summary><ul>
          {items.filter(item=>item.accountId===row.accountId).map(item=><li key={item.itemId}>
            {item.physicalCashCount?<a href={'/settings/accounts/books?list='+(item.kind==='inflow'?'overages':'shortages')+'&item='+item.itemId}>
              {item.kind==='inflow'?'Excess cash':'Cash shortage'} · ${dollars(item.remainingCents)} · {item.itemId.slice(0,8)}
            </a>:<a href={'/settings/accounts/clearing?kind='+item.kind+'&item='+item.itemId}>
              {item.kind==='inflow'?'Deposit':'Withdrawal'} · ${dollars(item.remainingCents)} · {item.itemId.slice(0,8)}
            </a>}
          </li>)}
        </ul></details>}
      </li>)}</ul>
    </>}
  </section>;
}
