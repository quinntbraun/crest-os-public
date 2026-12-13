import {useState} from 'react';
import type {FormEvent,ReactNode} from 'react';
import {formatMoney} from '../../../reports/owner-metrics';
import type {CostLine, ReviewPage} from '../../../reports/owner-review';
import type {Save} from './owner-review';
import s from './review.module.css';

type Props<K extends 'cost'|'duplicate'> = {
  page:Extract<ReviewPage,{section:K}>; save:Save; children:ReactNode;
};
type DraftPart = Pick<CostLine,'name'|'line'|'account'|'date'|'amount'> & {value:string};
function dollars(cents:string) {
  const n=BigInt(cents);
  const a=n<0n?-n:n;
  return (n<0n?'-':'')+String(a/100n)+'.'+String(a%100n).padStart(2,'0');
}
function cents(value:string) {
  const match=/^(-?)(\d{1,16})(?:\.(\d{1,2}))?$/.exec(value.trim());
  return match?BigInt(match[1]+match[2]!+(match[3]??'').padEnd(2,'0')):null;
}
function reasonOf(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return String(new FormData(event.currentTarget).get('reason')??'').trim();
}
function Reason() {
  return <label>Reason and supporting details
    <textarea required maxLength={600} name="reason" rows={2} placeholder="Explain what you checked"/>
  </label>;
}
function Prior({page}:{page:Props<'cost'>['page']|Props<'duplicate'>['page']}) {
  return <div className={s.intro}>
    <h2>{page.label}</h2>
    {page.current&&<details><summary>Last review · {new Date(page.current.recordedAt).toLocaleDateString('en-US')}</summary>
      <p>{page.current.reason}</p><small>Revision {page.current.sequence} · {page.current.operationId}</small>
    </details>}
  </div>;
}

export function CostAssignment({page,save,children}:Props<'cost'>) {
  const prior=page.current?.data;
  const [parts,setParts]=useState<DraftPart[]>(()=>prior?.parts.map(part=>({...part,value:dollars(part.cents)}))??[]);
  const [travel,setTravel]=useState(prior?.travelCents?dollars(prior.travelCents):'');
  const [problem,setProblem]=useState('');
  const assigned=new Set(parts.map(p=>p.line));
  const sum=parts.reduce((total,part)=>total+(cents(part.value)??0n),0n);
  const estimate=cents(travel);
  function submit(event:FormEvent<HTMLFormElement>) {
    const reason=reasonOf(event);
    const complete=new FormData(event.currentTarget).has('complete');
    const selected=[];
    for (const part of parts) {
      const amount=cents(part.value);
      const limit=BigInt(page.rows.find(r=>r.line===part.line)?.available??part.amount);
      if(!amount|| (limit>0n ? amount<0n||amount>limit : amount>0n||amount<limit)) {
        setProblem('Each split needs a nonzero amount with the same sign, within the available balance.');
        return;
      }
      selected.push({line:part.line,cents:String(amount)});
    }
    if(travel!==''&&(!estimate||estimate<0n||estimate>999999999999999n)) {
      setProblem('Enter a positive travel estimate in dollars or leave it blank.');
      return;
    }
    if(!reason) {setProblem('Add a reason to retain with this review.');return;}
    setProblem('');
    save({kind:'cost',target:page.id!,previous:page.current?.operationId??null,
      reason:reason.replace(/[\r\n\t]+/g,' '),data:{parts:selected,complete,travelCents:estimate===null?null:String(estimate)}});
  }
  return <>
    <Prior page={page}/>
    <p>Choose posted expense lines and enter this job’s share. Each dollar can be assigned once. These choices affect contribution reports only.</p>
    <div className={s.columns}>
      <section className={s.block}>
        <h2>Available expenses</h2>
        {children}
        {page.rows.map(row=><div className={s.source} key={row.line}>
          <div className={s.between}><strong>{row.name}</strong><strong>{formatMoney(BigInt(row.available))}</strong></div>
          <small>{row.date} · Account {row.account} · {row.template}</small>
          <details><summary>Source details</summary>
            <p>Posted {formatMoney(BigInt(row.amount))}</p>
            <small>Line {row.line}<br/>Event {row.event}{row.origin&&<><br/>Record {row.origin}</>}</small>
          </details>
          <button type="button" className="secondary" disabled={assigned.has(row.line)||parts.length>=64}
            onClick={()=>setParts([...parts,{...row,value:dollars(row.available)}])}>
            {assigned.has(row.line)?'Selected':'Assign to job'}
          </button>
        </div>)}
      </section>
      <form onSubmit={submit} className={s.decision}>
        <h2>Costs for this job</h2>
        {parts.length===0?<p>No posted expenses selected.</p>:parts.map((part,i)=>
          <div key={part.line} className={s.part}>
            <label>{part.name} · {part.date}
              <small>Account {part.account} · {part.line.slice(0,8)}</small>
              <input aria-label={part.name+' share in dollars'} required type="text" inputMode="decimal"
                value={part.value} maxLength={20} onChange={e=>setParts(parts.map((p,j)=>j===i?{...p,value:e.target.value}:p))}/>
            </label>
            <button type="button" className="secondary" onClick={()=>setParts(parts.filter(p=>p.line!==part.line))}>Remove</button>
          </div>)}
        <label>Travel estimate in dollars (optional)
          <input inputMode="decimal" value={travel} onChange={e=>setTravel(e.target.value)} maxLength={17}/>
          <small>Leave blank if already included. This estimate never posts to the ledger.</small>
        </label>
        <div className={s.total}><span>Assigned costs</span><strong>{formatMoney(sum)}</strong></div>
        <div className={s.between}><span>With travel estimate</span><strong>{formatMoney(sum+(estimate??0n))}</strong></div>
        <Reason/>
        <label className={s.check}><input type="checkbox" name="complete"/>
          {parts.length ? 'I reviewed every direct cost for this job.' :
            'I confirmed there are no posted expenses to assign to this job.'}
        </label>
        <p>Leave unchecked to save the assignments and keep contribution unavailable.</p>
        {problem&&<p role="alert">{problem}</p>}
        <button type="submit">Save cost review</button>
      </form>
    </div>
  </>;
}

export function DuplicateLead({page,save,children}:Props<'duplicate'>) {
  const [selected,setSelected]=useState<{id:string; name:string}|null>(null);
  const original=page.current?.data.original;
  function submit(event:FormEvent<HTMLFormElement>) {
    const reason=reasonOf(event).replace(/[\r\n\t]+/g,' ');
    if(!reason||(!selected&&!original)) return;
    save({kind:'duplicate',target:page.id!,previous:page.current?.operationId??null,reason,
      data:{original:selected?.id??null}});
  }
  return <>
    <Prior page={page}/>
    <p>Excluding a duplicate adjusts lead conversion only. It keeps both CRM records and all follow-ups. A won lead always counts.</p>
    {original&&<a href={'/leads?lead='+original}>View the current original</a>}
    <div className={s.columns}>
      <section className={s.block}>
        <h2>Original lead</h2>
        {children}
        {page.rows.map(row=><button type="button" className={'secondary '+s.choice}
          key={row.id} aria-pressed={selected?.id===row.id}
          onClick={()=>setSelected(selected?.id===row.id?null:{id:row.id,name:row.label})}>
          {row.label}
          <small>{new Date(row.created_at).toLocaleDateString('en-US')} · {row.source??'Source unknown'} · {row.state.replaceAll('_',' ')}</small>
          <small>{row.id}</small>
        </button>)}
      </section>
      <form onSubmit={submit} className={s.decision}>
        <h2>{selected?'Exclude duplicate':original?'Restore this lead':'Select the original'}</h2>
        {selected?<><p>Keep <strong>{selected.name}</strong> in the report. Exclude <strong>{page.label}</strong>.</p>
          <button type="button" className="secondary" onClick={()=>setSelected(null)}>Clear selection</button></>:
          original?<p>Restore this lead to conversion totals, or choose a different original.</p>:
            <p>Use the creation date and source to confirm which lead came first.</p>}
        {(selected||original)&&<>
          <Reason/>
          <button type="submit">{selected?'Exclude duplicate':'Restore to report'}</button>
        </>}
      </form>
    </div>
  </>;
}
