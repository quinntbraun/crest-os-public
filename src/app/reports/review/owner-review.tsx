'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import type {FormEvent} from 'react';
import { ownerReviewClient } from '../../../client/owner-review';
import type { FinanceAccountContext } from '../../../client/finance-context';
import {reviewPending} from '../../../client/owner-review-pending';
import type {ReviewReference} from '../../../client/owner-review-pending';
import {customerUuid} from '../../../customer/customer-contract';
import {parseReviewSave,reviewFilter} from '../../../reports/owner-review';
import type {ReviewFilter,ReviewPage,ReviewCommand,Receipt} from '../../../reports/owner-review';
import {CostAssignment, DuplicateLead} from './assignments';
import {HistoryImport, HistoryPreview, HistoryRecords, HistoryBatches} from './history-import';
import s from './review.module.css';

export type Save = (command: ReviewCommand) => void;
type View = Readonly<{page:ReviewPage; context:FinanceAccountContext}>;
const titles={
  cost:'Job costs', duplicate:'Duplicate leads', batches:'Import history',
  history:'Reference history', batch:'Review import', lookup:'Check a save',
};
const conflicts={
  operation:'The saved reference has changed. Check the earlier record before continuing.',
  revision:'This record changed on another device. Refresh to see the latest decision.',
  allocation:'An expense is missing or has less available. Refresh the expense list and check the split.',
  original:'Check the original lead. Won leads stay in the report and a lead cannot point to another duplicate.',
  preview:'History changed after this preview. Discard this batch and import it again to review new matches.',
};

function initial():ReviewFilter {
  const search=new URLSearchParams(window.location.search);
  const id=search.get('id');
  const section=search.get('section');
  if (customerUuid(id) && (section==='cost'||section==='duplicate'||section==='batch')) return reviewFilter(section,id);
  return reviewFilter(section==='history'?'history':'batches');
}

function afterSave(receipt:Receipt):ReviewFilter {
  if (receipt.kind==='cost'||receipt.kind==='duplicate') return reviewFilter(receipt.kind,receipt.target);
  if (receipt.kind==='stage'||receipt.kind==='decide') return reviewFilter('batch',receipt.target);
  return initial();
}

function confirmation(receipt:Receipt) {
  switch (receipt.kind) {
    case 'cost': return receipt.data.complete ? 'Cost review saved. Open Reports for the updated contribution.' : 'Assignments saved. Costs still need review.';
    case 'duplicate': return receipt.data.original ? 'Duplicate excluded from lead conversion.' : 'Lead included again.';
    case 'stage': return 'Preview ready. Check the rows before approval.';
    case 'decide': return receipt.data.decision==='discard' ? 'Batch discarded. No history added.' :
      receipt.data.accepted + ' reference records added. No money posted.';
    case 'retire': return 'The earlier request is closed. A delayed copy cannot be saved.';
  }
}
function ReviewSearch({page, find}:{page:ReviewPage;find:(filter:string,offset:number)=>void}) {
  const label=page.section==='cost' ? 'Find an expense by date, account or ID' :
    page.section==='duplicate'?'Find the original lead':'Search records';
  function search(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    find(String(new FormData(event.currentTarget).get('term')??'').trim(),0);
  }
  return <div className={s.search}>
    <form onSubmit={search}>
      <label>{label}<input name="term" type="search" defaultValue={page.filter} maxLength={160}/></label>
      <button type="submit" className="secondary">Search</button>
    </form>
    <div className={s.actions}>
      <p>{page.rows.length ? (page.offset+1)+'–'+(page.offset+page.rows.length)+' of '+page.total.toLocaleString('en-US') :
        page.filter ? 'No matches' : 'No records yet'}</p>
      {page.total>25 && <>
        <button type="button" className="secondary" disabled={!page.offset} onClick={()=>find(page.filter,Math.max(0,page.offset-25))}>Previous</button>
        <button type="button" className="secondary" disabled={page.offset+25>=page.total} onClick={()=>find(page.filter,page.offset+25)}>Next</button>
      </>}
    </div>
  </div>;
}

export function OwnerReview() {
  const [view,setView]=useState<View|null>(null);
  const [message,setMessage]=useState('Checking access…');
  const [busy,setBusy]=useState(true);
  const [pending,setPending]=useState<ReviewReference|null>(null);
  const active=useRef<AbortController|null>(null);
  const announcing=useRef<HTMLParagraphElement|null>(null);
  const current=useRef<ReviewFilter|null>(null);
  const writing=useRef(false);
  function announce(value:string) {
    setMessage(value);
    if (value) announcing.current?.scrollIntoView({block:'nearest'});
  }
  const load=useCallback(async (requested?:ReviewFilter, status='', pinned?:FinanceAccountContext) => {
    if(writing.current) return;
    active.current?.abort();
    const controller=new AbortController();
    active.current=controller;
    const signal=controller.signal;
    try {
      const context=pinned??await ownerReviewClient.context(signal);
      if(signal.aborted) return;
      if(!context.ownerActivity) throw Error();
      const reference=reviewPending(sessionStorage).read();
      if(reference && (reference.businessId!==context.businessId||reference.reviewEpoch!==context.recoveryEpoch)) {
        setView(null);
        announce('The pending review belongs to a different business or recovery period. Check the original workspace before continuing.');
        return;
      }
      let filter=requested??current.current??initial();
      let note=status;
      if(reference) {
        const lookup=await ownerReviewClient.readOwnerReview(context,reviewFilter('lookup',reference.operationId),signal);
        if(signal.aborted) return;
        if(lookup.section!=='lookup') throw Error();
        if(!lookup.current) {
          setPending(reference);
          setView({context,page:lookup});
          announce('A save has no confirmed reply. Check again or close the attempt before resubmitting.');
          return;
        }
        if(lookup.current.recoveryEpoch!==reference.reviewEpoch) throw Error();
        reviewPending(sessionStorage).clear(reference);
        note=confirmation(lookup.current);
        filter=afterSave(lookup.current);
      }
      const page=await ownerReviewClient.readOwnerReview(context,filter,signal);
      if(signal.aborted) return;
      current.current=filter;
      setPending(null);
      setView({context,page});
      announce(note);
    } catch {
      if (signal.aborted) return;
      setView(null);
      announce((status?status+' ':'')+'Couldn’t check this record. Check your connection, browser storage and sign-in, then refresh.');
    } finally {
      if(!signal.aborted) setBusy(false);
    }
  },[]);
  useEffect(()=>{
    const initialAccess=new AbortController();
    active.current=initialAccess;
    void ownerReviewClient.context(initialAccess.signal).then(context=>{
      if(!initialAccess.signal.aborted) return load(undefined,'',context);
    },()=>{
      if(!initialAccess.signal.aborted) {
        setBusy(false);
        setMessage('Couldn’t verify access. Check sign-in and refresh.');
      }
    });
    const pause=()=>{
      active.current?.abort();
      writing.current=false;
      setView(null);
      setPending(null);
      setBusy(false);
      setMessage('Review paused. Refresh to check the saved state. Unsubmitted changes have been cleared.');
    };
    // A phone can hide the browser while its file chooser is open. Keep
    // unmapped input in memory briefly, and clear it on navigation or idle.
    let expiry:ReturnType<typeof setTimeout>|undefined;
    let hiddenAt=0;
    const hide=()=>{
      clearTimeout(expiry);
      if(document.hidden) {
        hiddenAt=Date.now();
        expiry=setTimeout(pause,60_000);
      } else if(hiddenAt && Date.now()-hiddenAt>=60_000) pause();
    };
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',pause);
    return ()=>{
      active.current?.abort();
      clearTimeout(expiry);
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',pause);
    };
  },[load]);

  async function submit(body:ReviewCommand) {
    if(!view||busy||writing.current) return;
    const {context}=view;
    if(context.writeState!=='ready'||!context.recoveryEpoch) {
      announce('Writes are paused for recovery. You can still review the saved records.');
      return;
    }
    const reference=pending??{operationId:crypto.randomUUID(),reviewEpoch:context.recoveryEpoch,businessId:context.businessId};
    const input={reviewEpoch:reference.reviewEpoch,operationId:reference.operationId,body};
    try {parseReviewSave(input);}
    catch {announce('Check the values and reason. Remove payment credentials, long digit sequences or control characters.');return;}
    const store=reviewPending(sessionStorage);
    try {
      if(!pending) store.retain(reference);
      else if(store.read()?.operationId!==reference.operationId) throw Error();
    } catch {
      announce('Couldn’t reserve a save reference. Check browser storage and refresh before trying again.');
      return;
    }
    const controller=new AbortController();
    active.current?.abort();
    active.current=controller;
    writing.current=true;
    setBusy(true);
    announce('Saving and verifying the decision…');
    try {
      const result=await ownerReviewClient.saveOwnerReview(context,input,controller.signal);
      if(controller.signal.aborted) return;
      store.clear(reference);
      setPending(null);
      writing.current=false;
      if(result.state==='conflict') {
        setBusy(false);
        announce(conflicts[result.reason]);
        return;
      }
      const next=afterSave(result.receipt);
      if(result.receipt.kind==='stage') {
        window.history.replaceState(null,'','/reports/review?section=batch&id='+result.receipt.target);
      }
      setView(null);
      current.current=next;
      await load(next,confirmation(result.receipt));
    } catch {
      if(controller.signal.aborted) return;
      writing.current=false;
      setView(null);
      setBusy(false);
      announce('The save is unconfirmed. Sign in again if needed, then refresh this tab to recover the result.');
    }
  }
  function refresh() {
    setBusy(true);
    setMessage('Checking access and previous saves…');
    void load();
  }
  const page=view?.page;
  const title=page?titles[page.section]:'Owner review';
  const save:Save=body=>void submit(body);
  const search=page&&<ReviewSearch page={page} key={page.section+page.filter} find={(filter,offset)=>{
    setBusy(true);
    setMessage('Finding records…');
    void load({section:page.section,id:page.id,filter,offset},'',view.context);
  }}/>;
  const revision=page?.current?.operationId??page?.id??'first';
  return <div className={s.wrapper}>
    <nav aria-label="Review navigation" className={s.actions}>
      <a href="/reports">Reports</a><a href="/reports/review">Imports</a><a href="/reports/review?section=history">History</a>
    </nav>
    <header className={s.heading}>
      <h1>{title}</h1>
      <button className="secondary" type="button" onClick={refresh} disabled={busy}>{busy?'Checking…':'Refresh'}</button>
    </header>
    <p role="status" ref={announcing} className={message?s.notice:'visually-hidden'}>{message}</p>
    {!busy&&!view&&<a href="/sign-in">Check sign-in</a>}
    {page&&<fieldset className={s.body} disabled={busy} aria-busy={busy} aria-label={title}>
      {page.section==='lookup'&&pending&&<div className={s.block}>
        <h2>Unconfirmed save</h2>
        <p>Closing the attempt preserves any committed decision and blocks a late request that never arrived.</p>
        <button type="button" onClick={()=>save({kind:'retire',target:null,previous:null,data:{},reason:'Close an unconfirmed owner review'})}>
          Check and close attempt
        </button>
      </div>}
      {page.section==='cost'&&<CostAssignment key={revision} page={page} save={save}>{search}</CostAssignment>}
      {page.section==='duplicate'&&<DuplicateLead key={revision} page={page} save={save}>{search}</DuplicateLead>}
      {page.section==='batches'&&<>
        <HistoryImport save={save}/>
        <section className={s.block}><h2>Import batches</h2>{search}<HistoryBatches rows={page.rows}/></section>
      </>}
      {page.section==='history'&&<><p>Reference only. These records never change current revenue, customer balances or scheduled work.</p>
        {search}<HistoryRecords rows={page.rows}/></>}
      {page.section==='batch'&&<HistoryPreview page={page} save={save}/>}
    </fieldset>}
  </div>;
}
