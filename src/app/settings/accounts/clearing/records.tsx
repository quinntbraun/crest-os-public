import type {ReactNode} from 'react';
import {
  clearingLabels,type ClearingKind,type ClearingPage,type ClearingSection,type ClearingHistory,
  type ClearingItem,type ClearingQuery,
} from '../../../../bookkeeping/clearing-contract';
import {causes,money,sides,title,type Task} from './drafts';
import s from './clearing.module.css';

export const directory=(kind:ClearingKind,filter=''):ClearingQuery=>({
  kind,filter,section:kind==='claim'?'history':'directory',offset:0,cause:null,itemId:null,
});
export function Find<S extends ClearingSection>({page,label,find}:{
  page:ClearingPage<S>;label:string;find:(request:ClearingQuery)=>void;
}) {
  const {request,total,rows}=page;
  const {offset,filter}=request;
  const step=(direction:number)=>find({...request,offset:offset+direction*25});
  return <div className={s.find}>
    <form onSubmit={event=>{
      event.preventDefault();
      find({...request,offset:0,filter:String(new FormData(event.currentTarget).get('search')||'').trim()});
    }} role="search">
      <input type="search" aria-label={label} placeholder={label} name="search" maxLength={160} defaultValue={filter}/>
      <button className="secondary" type="submit">Search</button>
      {filter&&<button className="secondary" type="button" onClick={()=>find({...request,filter:'',offset:0})}>Clear</button>}
    </form>
    {(total>25||offset>0)&&<div className={s.actions}>
      <button className="secondary" type="button" onClick={()=>step(-1)} disabled={!offset}>Previous</button>
      <span>{rows.length?offset+1+'–'+(offset+rows.length)+' of '+total:'End of results'}</span>
      <button className="secondary" type="button" onClick={()=>step(1)} disabled={offset+rows.length>=total}>Next</button>
    </div>}
  </div>;
}

export function Summary({item}:{item:ClearingItem}){
  return <div className={s.summary}>
    <span><small>{item.channel} · {item.effectiveOn}</small><strong>{item.label}</strong></span>
    <span><small>Original</small><strong>{money(item.cents)}</strong></span>
    <span><small>Unclassified</small><strong>{money(item.remainingCents)}</strong></span>
  </div>;
}

export function Directory({page,open,find}:{
  page:ClearingPage<'directory'>;open:(row:ClearingItem)=>void;find:(query:ClearingQuery)=>void;
}){
  const kind=page.request.kind;
  const inflow=kind==='inflow';
  return <section className={s.stack} aria-label={sides[kind]}>
    <div className={s.between}><h2>{sides[kind]} <span className={s.count}>{page.total}</span></h2>
      {page.total>0&&<small>Unclassified amounts first</small>}</div>
    <Find page={page} key={page.request.filter} label="Find an entry or account" find={find}/>
    {!page.rows.length&&<div className={s.empty}><strong>{page.request.filter?'No matching entries':
      inflow?'No deposits recorded here':'No withdrawals recorded here'}</strong>
      <p>{page.request.filter?'Search by the supporting reference, account label or record ID.':
        inflow?'Record a confirmed deposit here when you still need to identify its source.':
        'Record an unexplained withdrawal first. You can then assign principal and tax payments here.'}</p></div>}
    <ul className={s.list}>
      {page.rows.map(row=><li key={row.id}>
        <button className={s.row} type="button" onClick={()=>open(row)}>
          <span><small>{row.effectiveOn} · {row.channel}</small><strong>{row.label}</strong>
            {row.remainingCents!=='0'&&<small className={row.dueOn<page.businessOn?s.due:undefined}>
              {row.dueOn<page.businessOn?'Past due':'Follow up'} · {row.dueOn}</small>}</span>
          <span><strong>{money(row.cents)}</strong><small>{row.remainingCents==='0'?'Resolved':
            money(row.remainingCents)+' open'}</small></span>
          <span aria-hidden="true" className={s.arrow}>›</span>
        </button>
      </li>)}
    </ul>
    {!inflow&&<a href="/settings/accounts?view=unclassified">Record or classify other withdrawals</a>}
  </section>;
}

function eventName(row:ClearingHistory,kind:ClearingKind){
  if(row.cause==='mistaken_return')return row.action==='return'?'Returned to bank':'Bank recredit';
  const label=kind==='claim'?'Supplier claim':clearingLabels[row.cause];
  return row.action==='reverse'?'Correction · '+label:label;
}

function HistoryRow({row,kind,item,edit}:{row:ClearingHistory;kind:ClearingKind;item:ClearingItem|null;edit:(task:Task)=>void}){
  const bank=row.cause==='mistaken_return';
  return <li><details className={s.event}>
    <summary><span><small>{row.effectiveOn} · {eventName(row,kind)}</small><strong>{row.label}</strong></span>
      <strong>{money(row.cents)}</strong></summary>
    <div className={s.details}>
      <p>{row.reason}</p><span>Evidence · {row.evidence}</span>
      <small>Record {row.id}</small><small>Journal event {row.eventId}</small>
      {row.reversesId&&<small>Corrects {row.reversesId}</small>}
      {row.remainingCents!=='0'&&<>
        <p>{money(row.remainingCents)} remains on this entry. Later use can limit corrections.</p>
        <button type="button" className="secondary" onClick={()=>edit({
          kind,item,original:row,cause:row.cause==='mistaken_return'?'return':row.cause,
        })}>{bank?'Record a bank recredit':'Correct this entry'}</button>
      </>}
    </div>
  </details></li>;
}

export function ItemHistory({page,item,edit,find,back}:{
  page:ClearingPage<'history'>;item:ClearingItem|null;edit:(task:Task)=>void;find:(query:ClearingQuery)=>void;back:ReactNode;
}){
  const kind=page.request.kind;
  return <section className={s.stack}>
    {item&&<>
      <div className={s.between}>{back}<small>Follow up by {item.dueOn}</small></div>
      <Summary item={item}/>
      <details className={s.details}>
        <summary>Original record</summary><small>Record {item.id}</small><small>Journal event {item.eventId}</small>
      </details>
      {item.remainingCents!=='0'&&<>
        <h2>{kind==='inflow'?'Identify the deposit':'Settle a liability'}</h2>
        <p>Choose the source for all or part of the open amount.</p>
        <div className={s.menu}>
          {causes[kind].map(cause=><button type="button" className="secondary" key={cause}
            onClick={()=>edit({kind,item,original:null,cause})}>{clearingLabels[cause]}</button>)}
        </div>
        {kind==='inflow'&&<div className={s.between}>
          <span>Did the bank send money back?</span>
          <button type="button" className="secondary" onClick={()=>edit({kind,item,original:null,cause:'return'})}>
            Record a returned deposit
          </button></div>}
      </>}
      {kind==='outflow'&&<a href="/settings/accounts?view=unclassified">Other classifications and full withdrawal history</a>}
    </>}
    <div className={s.between}>
      <h2>{kind==='outflow'?'Principal and tax history':kind==='claim'?'Claim history':'Deposit history'}</h2>
      <span className={s.count}>{page.total}</span>
    </div>
    {(page.total>0||page.request.filter)&&<Find key={page.request.filter} page={page} label="Find a posted entry" find={find}/>}
    {!page.rows.length&&<p>{page.request.filter?'No matching entries.':
      kind==='claim'?'Recognize a supplier’s unconditional refund promise here. Match the deposit to the claim when the money arrives.':
      'No entries in this history yet.'}</p>}
    <ul className={s.list}>
      {page.rows.map(row=><HistoryRow key={row.id} row={row} kind={kind} item={item} edit={edit}/>)}
    </ul>
  </section>;
}

export function start(kind:ClearingKind):Task {
  return {kind,item:null,original:null,cause:kind==='claim'?'supplier_refund_cost':'deposit'};
}
export function StartAction({kind,edit}:{kind:ClearingKind;edit:(task:Task)=>void}) {
  if(kind==='outflow')return <a href="/settings/accounts?view=unclassified" className="primary-action">Record a withdrawal</a>;
  return <button type="button" onClick={()=>edit(start(kind))}>{title(start(kind))}</button>;
}
