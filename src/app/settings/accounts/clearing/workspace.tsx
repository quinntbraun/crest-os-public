'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import {customerUuid} from '../../../../customer/customer-contract';
import { bookkeepingClient } from '../../../../client/owner-bookkeeping';
import { moneyChannelClient } from '../../../../client/money-channels';
import {financePendingInventory} from '../../../../client/finance-pending-inventory';
import {clearingPending,type ClearingPending} from '../../../../client/clearing-pending';
import {ClearingRefusal} from '../../../../client/clearing-api';
import type {ClearingOutcome} from '../../../../bookkeeping/clearing-attempt';
import {
  requireClearing as check,type ClearingKind,type ClearingPage,type ClearingQuery,type ClearingItem,
} from '../../../../bookkeeping/clearing-contract';
import {needsTarget,prepare,sides,type Session,type Task} from './drafts';
import {Editor,type EditorState} from './editor';
import {directory,Directory,ItemHistory,StartAction} from './records';
import s from './clearing.module.css';

type Records={page:ClearingPage<'directory'>;item:null}|{page:ClearingPage<'history'>;item:ClearingItem|null};
type SaveCheck={entry:ClearingPending;result:ClearingOutcome|null};
const store=()=>clearingPending(window.sessionStorage);
const messages:Record<string,string>={
  CLEARING_ACCOUNT_REQUIRED:'Choose an active, dedicated business bank account or wallet for the bank date.',
  CLEARING_DOCUMENT_REQUIRED:'Supply a document reference and a file or its 64-character SHA-256 fingerprint.',
  CLEARING_DOCUMENT_SIZE:'Choose a supporting file between 1 byte and 12 MB.',
  CLEARING_ITEM_CAPACITY_REQUIRED:'The amount is higher than the unclassified balance. Cancel and refresh the record.',
  CLEARING_TARGET_CAPACITY_REQUIRED:'Check the balance and original date of the selected record. It cannot cover this amount.',
  CLEARING_CORRECTION_CAPACITY_REQUIRED:'A later entry has used part of this amount. Review its history before correcting it.',
  CLEARING_CONTRIBUTION_LATER_MOVEMENT:'This contribution has a later movement. Review that movement first.',
  CLEARING_CLAIM_DUPLICATE:'That supplier claim is already recorded. Check the original claim before continuing.',
  CLEARING_REVIEW_CHANGED:'The source changed. Check current balances and review this entry again.',
  CLEARING_DATE_REQUIRED:'Check that the original posting and any linked activity precede this date.',
  ACCOUNTING_OPEN_PERIOD_REQUIRED:'The date needs an open accounting period. Check the date and period in Accounting.',
  UNCLASSIFIED_INFLOW_RETURN_CAPACITY_REQUIRED:'Only the remaining unidentified amount can be returned.',
  CLEARING_OTHER_PENDING:'Review the interrupted accounting save before posting here.',
  CLEARING_UNAVAILABLE:'Deposits and settlements are unavailable with this accounting setup.',
  CLEARING_PAUSED:'Accounting is paused for a recovery review. Keep this tab open and check access after review.',
  CLEARING_PENDING_REVIEW_REQUIRED:'This tab’s saved reference could not be verified. Keep the tab open and review interrupted saves.',
};
function warning(error:unknown,fallback:string) {
  const key=error instanceof Error?error.message:'';
  if(key.includes('MAPPING')||key==='CLEARING_ACTIVE_ACCOUNTS_REQUIRED')
    return 'Check the account mappings in Accounting. Both accounts must be active on the selected date.';
  if(key==='Enter dollar amounts with up to two decimal places.')return key;
  return messages[key]??fallback;
}

function readyToStart() {
  const inventory=financePendingInventory(window.sessionStorage);
  if(inventory.state!=='checked'||inventory.items.length)throw Error('CLEARING_OTHER_PENDING');
}
async function loadRecords(session:Session,request:ClearingQuery,signal:AbortSignal,item:ClearingItem|null=null):Promise<Records>{
  const {context}=session;
  if(request.section==='history'){
    check(request.kind==='claim'?item===null:request.itemId===item?.id);
    const page=await bookkeepingClient.clearingPage(context,{...request,section:'history'},signal);
    return {page,item};
  }
  check(request.section==='directory');
  const page=await bookkeepingClient.clearingPage(context,{...request,section:'directory'},signal);
  return {page,item:null};
}
function historyRequest(kind:ClearingKind,item:ClearingItem):ClearingQuery {
  return {...directory(kind),section:'history',itemId:item.id};
}
async function initial(session:Session,signal:AbortSignal,kind?:ClearingKind) {
  const params=new URLSearchParams(window.location.search);
  const selected=kind??(params.get('kind')==='outflow'?'outflow':params.get('kind')==='claim'?'claim':'inflow');
  const id=params.get('item');
  if(!kind&&customerUuid(id)&&selected!=='claim'){
    const entries=await bookkeepingClient.clearingPage(session.context,{...directory(selected,id),section:'directory'},signal);
    const item=entries.rows.find(row=>row.id===id);
    if(item)return loadRecords(session,historyRequest(selected,item),signal,item);
  }
  return loadRecords(session,directory(selected),signal);
}

export function ClearingWorkspace(){
  const [session,setSession]=useState<Session|null>(null);
  const [records,setRecords]=useState<Records|null>(null);
  const [editor,setEditor]=useState<EditorState|null>(null);
  const [recovery,setRecovery]=useState<SaveCheck|null>(null);
  const [busy,setBusy]=useState(true);
  const [status,setStatus]=useState('Checking accounting access…');
  const active=useRef<AbortController|null>(null);
  const announcement=useRef<HTMLParagraphElement>(null);
  const panel=useRef<HTMLFieldSetElement>(null);
  const savedSearch=useRef<ClearingQuery|null>(null);

  const run=useCallback(async (work:(signal:AbortSignal)=>Promise<void>,fallback:string)=>{
    if(active.current)return;
    const controller=new AbortController();
    active.current=controller;
    setBusy(true);
    setStatus('');
    try{await work(controller.signal);}
    catch(error){
      if(!controller.signal.aborted)setStatus(warning(error,fallback));
    }finally{
      if(active.current===controller){
        active.current=null;
        setBusy(false);
      }
    }
  },[]);

  const reset=useCallback(()=>{
    active.current?.abort();
    active.current=null;
    savedSearch.current=null;
    setSession(null);setRecords(null);setEditor(null);setRecovery(null);setBusy(false);
    setStatus('Your private records are hidden. Reload to review them.');
  },[]);
  const refresh=useCallback((kind?:ClearingKind)=>run(async signal=>{
    const context=await bookkeepingClient.context(signal);
    if(!context.clearing)throw Error('CLEARING_UNAVAILABLE');
    if(context.writeState!=='ready')throw Error('CLEARING_PAUSED');
    const owner=await bookkeepingClient.unclassifiedOutflowOptions(context,signal);
    check(owner.writeState==='ready'&&owner.recoveryEpoch===context.recoveryEpoch);
    const current={context,actor:owner.ownerActorId};
    const entry=store().read();
    check(!entry||entry.attempt.businessId===context.businessId);
    const result=entry?null:await initial(current,signal,kind);
    if(signal.aborted)return;
    savedSearch.current=null;
    setSession(current);
    setRecords(result);
    setEditor(null);
    setRecovery(entry?{entry,result:null}:null);
    if(entry)setStatus('Check the earlier save before starting a new entry.');
  },'Accounting could not be loaded. Check your sign-in, connection and interrupted saves.'),[run]);

  useEffect(()=>{
    const start=window.setTimeout(()=>{if(document.visibilityState!=='hidden')void refresh();else reset();},0);
    const hide=()=>{if(document.visibilityState==='hidden')reset();};
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)reset();};
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',reset);
    window.addEventListener('pageshow',restore);
    return ()=>{
      window.clearTimeout(start);
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',reset);
      window.removeEventListener('pageshow',restore);
      active.current?.abort();
      active.current=null;
    };
  },[refresh,reset]);
  useEffect(()=>{
    if(!editor)return;
    const leave=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',leave);
    return ()=>window.removeEventListener('beforeunload',leave);
  },[editor]);
  useEffect(()=>{
    if(status&&!busy)announcement.current?.scrollIntoView({block:'nearest'});
  },[busy,status]);
  useEffect(()=>{
    if(!busy&&recovery)panel.current?.focus({preventScroll:true});
  },[busy,recovery]);

  const kind=records?.page.request.kind??'inflow';
  function find(request:ClearingQuery,item:ClearingItem|null=records?.item??null){
    if(!session)return;
    void run(async signal=>{
      if(request.section==='choices'&&editor){
        const choices=await bookkeepingClient.clearingPage(session.context,{...request,section:'choices'},signal);
        if(!signal.aborted)setEditor({...editor,choices});
      }else{
        const result=await loadRecords(session,request,signal,item);
        if(signal.aborted)return;
        setRecords(result);
        setEditor(null);
        if(request.section==='directory')savedSearch.current=request;
      }
    },'These records could not be verified. Check the search and try again.');
  }
  function open(item:ClearingItem){
    savedSearch.current=records?.page.request??null;
    find(historyRequest(kind,item),item);
  }
  function edit(task:Task){
    if(!session||editor||recovery)return;
    void run(async signal=>{
      readyToStart();
      const {context}=session;
      const bank=task.cause==='return'||task.cause==='deposit';
      const options=bank?await moneyChannelClient.moneyChannels(context,null,signal):null;
      const choices=!bank&&needsTarget(task)?
        await bookkeepingClient.clearingPage(context,{...directory(kind),section:'choices',itemId:task.item?.id??null,cause:task.cause},signal):null;
      if(!signal.aborted)setEditor({task,choices,review:null,channels:options?.rows??[],more:options?.hasMore??false});
    },'Entry options could not be verified. Check the original record and sign-in.');
  }
  function more(){
    if(!session||!editor?.more)return;
    void run(async signal=>{
      const after=editor.channels.at(-1)?.channelId;
      check(after);
      const next=await moneyChannelClient.moneyChannels(session.context,after,signal);
      if(!signal.aborted)setEditor({...editor,more:next.hasMore,channels:[...editor.channels,...next.rows]});
    },'More accounts could not be loaded.');
  }
  function review(data:FormData){
    if(!editor||!session||editor.review)return;
    void run(async signal=>{
      readyToStart();
      const review=await prepare(session,editor.task,data,signal);
      if(!signal.aborted)setEditor({...editor,review});
    },'Nothing was posted. Check the amount, open period, evidence, duplicate references and matching account.');
  }

  function conclude(entry:ClearingPending,result:ClearingOutcome){
    if(result.state==='committed'||result.state==='retired')store().clear(entry);
    setEditor(null);
    setRecovery({entry,result});
  }
  function post(){
    if(!editor?.review||!session||recovery)return;
    const {submission}=editor.review;
    void run(async signal=>{
      readyToStart();
      const {context,actor}=session;
      const entry=store().write({binding:context.binding,attempt:submission.attempt});
      try{
        const result=await bookkeepingClient.saveClearing(context,actor,submission,signal);
        if(!signal.aborted)conclude(entry,result);
      }catch(error){
        if(signal.aborted)return;
        if(error instanceof ClearingRefusal){
          store().clear(entry);
          setEditor({...editor,review:null});
          setStatus(warning(error,'The entry was declined. Check the date, evidence and remaining amount before reviewing again.'));
          return;
        }
        setEditor(null);
        setRecovery({entry,result:null});
        setStatus('The result is unknown. Check the original save before doing anything else.');
      }
    },'The saved reference could not be checked. Reload and check the original before making another entry.');
  }
  function recover(reason?:string){
    if(!session||!recovery)return;
    const {entry,result}=recovery;
    void run(async signal=>{
      check(reason===undefined||result?.state==='absent'||result?.state==='review_required');
      store().requireSame(entry);
      const original=await bookkeepingClient.recoverClearing(session.context,entry.attempt,signal,reason);
      if(!signal.aborted)conclude(entry,original);
    },'The original result could not be confirmed. Keep this tab and check again after verifying access.');
  }
  const page=records?.page;
  return <div className={s.wrap}>
    <nav aria-label="Accounting navigation" className={s.actions}>
      {session?.context.physicalMoney&&<a href="/settings/accounts/checks">Cash and checks</a>}
      {session?.context.reviewedBooks&&<a href="/settings/accounts/books">Book entries and equipment</a>}
      <a href="/settings/accounts">Accounting</a><a href="/reports">Reports</a><a href="/save-review">Interrupted saves</a>
    </nav>
    <div className={s.between}>
      <h1>Deposits and settlements</h1>
      {!editor&&!recovery&&<button type="button" disabled={busy} className="secondary"
        onClick={()=>void refresh(records?kind:undefined)}>{busy?'Checking…':session?'Refresh':'Reload'}</button>}
    </div>
    <p role="status" ref={announcement} className={status?s.notice:'visually-hidden'}>{status}</p>
    {!busy&&!session&&<a href="/sign-in">Check sign-in</a>}
    {session&&<fieldset ref={panel} tabIndex={-1} className={s.panel} aria-label="Deposits and settlements" disabled={busy} aria-busy={busy}>
      {recovery?<Original current={recovery} recover={recover} done={()=>void refresh(kind)}/>:
        editor&&page?<Editor editor={editor} day={page.businessOn} more={more} find={find} review={review} post={post}
          edit={()=>{setStatus('');setEditor({...editor,review:null});}} back={()=>{setStatus('');setEditor(null);}}/>:
          page&&<>
            {!records.item&&<header className={s.between}>
              <div role="group" aria-label="Entry type" className={s.modes}>
                {(['inflow','outflow','claim'] as const).map(section=>
                  <button type="button" key={section} aria-pressed={kind===section}
                    onClick={()=>find(directory(section),null)}>{sides[section]}</button>)}
              </div>
              <StartAction kind={kind} edit={edit}/>
            </header>}
            {page.request.section==='directory'?
              <Directory page={page as ClearingPage<'directory'>} open={open} find={find}/>:
              <ItemHistory page={page as ClearingPage<'history'>} item={records.item} edit={edit} find={find}
                back={<button className="secondary" type="button" onClick={()=>find(savedSearch.current??directory(kind),null)}>
                  All {sides[kind].toLowerCase()}</button>}/>}
          </>}
    </fieldset>}
  </div>;
}

function Original({current,recover,done}:{current:SaveCheck;recover:(reason?:string)=>void;done:()=>void}){
  const {entry,result}=current;
  const state=result?.state;
  const finished=state==='committed'||state==='retired';
  return <section className={s.stack}>
    <h2>{state==='committed'?'Entry posted':state==='retired'?'Earlier request closed':'Check the original save'}</h2>
    <p>{state==='committed'?'The original journal event is on file.':
      state==='retired'?'The request was closed without a posting. A delayed copy cannot post later.':
      state==='absent'?'No entry was found under this reference. Check the bank and books before closing the request.':
      state==='review_required'?'The books were restored. Compare the original statement and restored ledger before closing this request.':
      state==='conflict'?'Another operation has this reference. Keep the reference for review and do not submit a new entry.':
      'A save in this tab still needs confirmation. Check the result without submitting another entry.'}</p>
    <small>Operation {entry.attempt.reference.operationId}</small>
    {result?.eventId&&<small>Journal event {result.eventId}</small>}
    <div className={s.actions}>
      {finished?<button type="button" onClick={done}>Return to entries</button>:
        <button type="button" onClick={()=>recover()}>Check original save</button>}
      <a href="/settings/accounts?view=reports">Check the journal</a>
    </div>
    {(state==='absent'||state==='review_required')&&<form className={s.stack} onSubmit={event=>{
      event.preventDefault();
      recover(String(new FormData(event.currentTarget).get('reason')??'').trim());
    }}>
      <label>Reason for closing the request<input required maxLength={1000} name="reason"/></label>
      <label className={s.consent}><input required type="checkbox"/>I checked the statement and the ledger for this entry.</label>
      <button type="submit">Close unposted request</button>
    </form>}
  </section>;
}
