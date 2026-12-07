'use client';

import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {financeAccountReviewReason} from '../../../bookkeeping/finance-account-contract';
import {openingBalanceDetailKinds,normalizeOpeningBalanceDetails} from '../../../bookkeeping/opening-balance-details-contract';
import type {OpeningBalanceDetailItem,OpeningBalanceDetailKind,OpeningBalanceDetailsInput} from '../../../bookkeeping/opening-balance-details-contract';
import type {MoneyChannel} from '../../../bookkeeping/finance-money-channel-contract';
import {OpeningBalanceItemForm} from './opening-balance-item-form';
import {parseOpeningReference} from '../../../bookkeeping/opening-worksheet-contract';
import type {OpeningReceipt,OpeningReference} from '../../../bookkeeping/opening-worksheet-contract';
import type {parseOpeningBalanceDetailsContext,parseOpeningBalanceDetailsView,parseOpeningBalanceDetailsHistory} from '../../../bookkeeping/opening-balance-details-schedule-contract';
import {openingBalanceDetailsMatchesWorksheet} from '../../../bookkeeping/opening-balance-details-schedule-contract';
import {OpeningEvidencePicker} from './opening-evidence-picker';
import {dollars,readEvidence,value} from './opening-worksheet-fields';
import styles from './screen.module.css';

type Setup=ReturnType<typeof parseOpeningBalanceDetailsContext>&{reviewerId:string};
type Saved=ReturnType<typeof parseOpeningBalanceDetailsView>;
type History=ReturnType<typeof parseOpeningBalanceDetailsHistory>;
type Review=OpeningBalanceDetailsInput['reviews'][number];
export const balanceLabels:Record<OpeningBalanceDetailKind,string>={wallet:'Business wallets',cash:'Cash on hand',checks:'Checks awaiting deposit',transfer_transit:'Transfers in transit',owner_custody:'Business money held personally',tax_liability:'Taxes owed',debt:'Loan principal',due_owner:'Amounts owed to you',equipment_cost:'Equipment cost',accumulated_depreciation:'Equipment depreciation',prepaid:'Prepaid costs',other_asset:'Other assets',other_liability:'Other liabilities'};
const pendingKey=(businessId:string)=>'crest.opening-balance-details.pending.v1.'+businessId;
function ReviewFields({kind,initial,count,total}:{kind:OpeningBalanceDetailKind;initial:Review|undefined;count:number;total:string}){
 const [choice,setState]=useState<Review['state']>(initial?.state??'unknown');
 const state=count>0&&(choice==='verified_zero'||choice==='not_applicable')||count===0&&choice==='source_recorded'?'unknown':choice;
 const name='balance-'+kind;
 return <details className={styles.balanceReviewCard}>
  <summary><span>{balanceLabels[kind]}</span><small>{state==='unknown'?'Needs review':state==='verified_zero'?'Confirmed zero':state==='not_applicable'?'Does not apply':`${count} recorded`}</small></summary>
  <fieldset className={styles.openingGroup}>
  <legend>{balanceLabels[kind]}</legend>
  <p>{count?`${count} retained ${count===1?'item':'items'} · $${dollars(total)} USD`:'No items recorded'}</p>
  <label htmlFor={name+'-state'}>Review status</label>
  <select id={name+'-state'} name={name+'-state'} value={state} onChange={event=>setState(event.target.value as Review['state'])}>
   <option value="unknown">Still needs review</option>
   <option value="verified_zero" disabled={count>0}>Confirmed zero, with evidence</option>
   <option value="not_applicable" disabled={count>0}>Does not apply, with evidence</option>
   <option value="source_recorded" disabled={count===0}>Itemized evidence recorded</option>
  </select>
  <label htmlFor={name+'-note'}>Review note</label>
  <input id={name+'-note'} name={name+'-note'} required maxLength={1000} defaultValue={initial?.note??'Not yet reviewed'}/>
  {state!=='unknown'&&<OpeningEvidencePicker name={name} label={balanceLabels[kind]+' evidence'} initial={initial?.evidence}/>}
 </fieldset></details>;
}
export function OpeningBalanceDetails({worksheet}:{worksheet:OpeningReceipt}){
 const {businessId,revision,worksheetRevisionId}=worksheet;
 const [setup,setSetup]=useState<Setup|null>(null),[saved,setSaved]=useState<Saved|null|undefined>(undefined);
 const [items,setItems]=useState<readonly OpeningBalanceDetailItem[]>([]),[channels,setChannels]=useState<readonly MoneyChannel[]>([]);
 const [editing,setEditing]=useState<{key:string;kind:OpeningBalanceDetailKind;initial:OpeningBalanceDetailItem|null}|null>(null),[newKind,setNewKind]=useState<OpeningBalanceDetailKind>('cash');
 const [dirty,setDirty]=useState(false);
 const [history,setHistory]=useState<History|null>(null),[inspected,setInspected]=useState<Saved|null>(null);
 const [earlier,setEarlier]=useState<Awaited<ReturnType<typeof financeAccounts.readOpeningBalanceDetailsSource>>|null>(null),[historicalIds,setHistoricalIds]=useState<ReadonlySet<string>>(new Set());
 const [pending,setPending]=useState<OpeningReference|null>(null),[mayClose,setMayClose]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const request=useRef<AbortController|null>(null);
 function clear(){request.current?.abort();request.current=null;setSetup(null);setSaved(undefined);setItems([]);setChannels([]);setEditing(null);setDirty(false);setHistory(null);setInspected(null);setEarlier(null);setHistoricalIds(new Set());setPending(null);setMayClose(false);setBusy(false);setMessage('');}
 useEffect(()=>{
  const hidden=()=>{if(document.visibilityState==='hidden')clear();},restored=(event:PageTransitionEvent)=>{if(event.persisted)clear();};
  document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',restored);
  return()=>{request.current?.abort();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',restored);};
 },[]);
 async function run(action:(context:FinanceAccountContext,signal:AbortSignal)=>Promise<void>,failure:string){
  if(request.current)return;const controller=new AbortController();request.current=controller;setBusy(true);setMessage('');
  try{const context=await financeAccounts.context(controller.signal);controller.signal.throwIfAborted();if(context.businessId!==businessId||!context.openingBalanceDetails||!context.recoveryEpoch)throw Error('ACCESS_REQUIRED');await action(context,controller.signal);}
  catch{if(!controller.signal.aborted)setMessage(failure);}finally{if(request.current===controller){request.current=null;setBusy(false);}}
 }
 function readPending(){const raw=sessionStorage.getItem(pendingKey(businessId));return raw===null?null:parseOpeningReference(JSON.parse(raw));}
 function clearPending(){sessionStorage.removeItem(pendingKey(businessId));setPending(null);setMayClose(false);}
 async function read(context:FinanceAccountContext,signal:AbortSignal){
  const actual=await financeAccounts.readOpeningBalanceDetailsContext(context,revision,signal);
  if(!openingBalanceDetailsMatchesWorksheet(actual,worksheet))throw Error('WORKSHEET_CHANGED');
  const current=await financeAccounts.readOpeningBalanceDetailsSchedule(context,revision,worksheetRevisionId,signal);
  const available:MoneyChannel[]=[];let cursor:string|null=null,total=0;
  for(;;){
   const page=await financeAccounts.moneyChannels(context,cursor,signal);total+=page.rows.length;if(total>2048)throw Error('CHANNEL_LIMIT');
   for(const channel of page.rows){
    let selected:MoneyChannel|undefined;
    if(channel.effectiveFrom<=actual.cutoverOn)selected=channel;
    else{
     let before:string|null=null,versions=0;
     for(;;){const history=await financeAccounts.moneyChannelHistory(context,channel.channelId,before,signal);versions+=history.rows.length;if(versions>2048)throw Error('CHANNEL_HISTORY_LIMIT');selected=history.rows.find(version=>version.effectiveFrom<=actual.cutoverOn);if(selected||!history.hasMore)break;before=history.rows.at(-1)!.version;}
    }
    if(selected?.active)available.push(selected);
   }
   if(!page.hasMore)break;cursor=page.rows.at(-1)!.channelId;
  }
  signal.throwIfAborted();setSetup(actual);setSaved(current.schedule);setItems(current.schedule?.evidence.items??[]);setChannels(available);setEditing(null);setDirty(false);setHistory(null);setInspected(null);setEarlier(null);setHistoricalIds(new Set());
 }
 function load(){void run(async(context,signal)=>{
  const original=readPending();if(original){setPending(original);setMessage('Check your interrupted balance review before making another save.');return;}
  await read(context,signal);setMessage('Balance review loaded. An empty section stays unreviewed until you confirm its evidence.');
 },'Crest could not load this balance review. Check your sign-in and reload the opening worksheet.');}
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!setup||saved===undefined||editing)return;
  const form=new FormData(event.currentTarget);let input:OpeningBalanceDetailsInput;
  try{
   input={schemaVersion:1,reason:value(form,'balances-reason'),items,reviews:openingBalanceDetailKinds.map(kind=>{
    const name='balance-'+kind,state=value(form,name+'-state') as Review['state'];return {kind,state,note:value(form,name+'-note'),evidence:state==='unknown'?null:readEvidence(form,name)};
   })};normalizeOpeningBalanceDetails(input,{cutoverOn:setup.cutoverOn,cutoverAt:setup.cutoverAt},setup.accounts);
  }catch{setMessage('Check each review note, document and status. Confirmed zero cannot include recorded items. Changed account settings may require another review.');return;}
  void run(async(context,signal)=>{
   const original=readPending();if(original){setPending(original);setMessage('Check the interrupted review first.');return;}
   if(context.writeState!=='ready'||!context.recoveryEpoch)throw Error('WRITES_PAUSED');
   const reference={operationId:crypto.randomUUID(),recoveryEpoch:context.recoveryEpoch};sessionStorage.setItem(pendingKey(businessId),JSON.stringify(reference));
   const retained=readPending();if(retained?.operationId!==reference.operationId||retained.recoveryEpoch!==reference.recoveryEpoch)throw Error('REFERENCE_REQUIRED');setPending(reference);
   const result=await financeAccounts.saveOpeningBalanceDetails(context,reference,setup,{worksheetRevision:revision,expectedRevision:saved?.revision??'0',input},signal);signal.throwIfAborted();
   if(result.state==='committed'){
    clearPending();setSaved(undefined);setSetup(null);
    try{await read(context,signal);setMessage(`Balance review ${result.receipt.revision} saved. Your books have not been posted.`);}catch{if(!signal.aborted)setMessage(`Balance review ${result.receipt.revision} was saved. Reload to see it.`);}
   }else if(result.state==='revision_conflict'){clearPending();setSaved(undefined);setSetup(null);setMessage('The worksheet or balances changed. Reload before continuing.');}
   else if(result.state==='invalid'){clearPending();setMessage('Crest could not verify this review against the current accounts and source records. Review the details and reload if settings changed.');}
   else setMessage('Check the original save before continuing.');
  },'Crest could not confirm this save. Check the original attempt before saving again.');
 }
 function resolve(reason:string|null){if(!pending)return;void run(async(context,signal)=>{
  const result=await financeAccounts.resolveOpeningBalanceDetails(context,pending,reason,signal);signal.throwIfAborted();
  if(result.state==='committed'||result.state==='retired'){clearPending();setSaved(undefined);setSetup(null);setMessage(result.state==='committed'?'Your original review was saved. Load the balance review to continue.':'The interrupted attempt is closed. Load the balance review to continue.');}
  else if(result.state==='absent'||result.state==='review_required'){setMayClose(true);setMessage('No committed review was found for this attempt. You can explicitly close it before starting another save.');}
  else setMessage('The original reference needs further review. It has been retained.');
 },'The original save could not be checked. Its reference is retained.');}
 function browse(before:string|null){void run(async(context,signal)=>{const page=await financeAccounts.readOpeningBalanceDetailsHistory(context,revision,worksheetRevisionId,before,signal);signal.throwIfAborted();setHistory(page);setInspected(null);},'Crest could not load earlier reviews.');}
 function inspect(selected:string){void run(async(context,signal)=>{const source=await financeAccounts.readOpeningBalanceDetailsRevision(context,revision,worksheetRevisionId,selected,signal);signal.throwIfAborted();setInspected(source);},'Crest could not open this saved review.');}
 function browseEarlier(selected:string){
  if(BigInt(selected)<1n||BigInt(selected)>=BigInt(revision))return;
  void run(async(context,signal)=>{const source=await financeAccounts.readOpeningBalanceDetailsSource(context,selected,signal);signal.throwIfAborted();setEarlier(source);},'Crest could not load that earlier worksheet review. Check your sign-in.');
 }
 function reuse(item:OpeningBalanceDetailItem){
  setHistoricalIds(previous=>new Set([...previous,item.itemId]));setEditing({key:crypto.randomUUID(),kind:item.kind,initial:item});
  setMessage('Check the original amount and evidence against this cutover, then keep the item. Its original identity will be retained.');
 }
 function keep(item:OpeningBalanceDetailItem){
  if(!setup)return;
  try{
   const next=items.some(current=>current.itemId===item.itemId)?items.map(current=>current.itemId===item.itemId?item:current):[...items,item];
   normalizeOpeningBalanceDetails({schemaVersion:1,reason:'Review itemized opening balances',items:next,reviews:openingBalanceDetailKinds.map(kind=>({kind,state:'unknown',evidence:null,note:'Itemized evidence under review'}))},{cutoverOn:setup.cutoverOn,cutoverAt:setup.cutoverAt},setup.accounts);
   setItems(next);setEditing(null);setDirty(true);setMessage('Item kept in this review. Review its category status and save the balance review to retain your changes.');
  }catch{setMessage('Check the original references, dates and amounts. Transfers must balance, and linked depreciation cannot exceed its equipment cost.');}
 }
 function remove(item:OpeningBalanceDetailItem){
  if(items.some(current=>current.kind==='accumulated_depreciation'&&current.detail.costItemId===item.itemId)){setMessage('Remove the linked depreciation from this review before removing its equipment cost.');return;}
  setItems(current=>current.filter(candidate=>candidate.itemId!==item.itemId));setDirty(true);setMessage('Item removed from this review. Save the review to retain the change; earlier saved versions remain available.');
 }
 return <section className={styles.balanceReview} aria-label="Other opening balances"><details>
  <summary>Cash, equipment and other opening balances</summary>
  <p>Review the balances you already had on {worksheet.cutoverOn}. Keep unknown amounts marked for review. Saving evidence does not move money or post your opening books.</p>
  <button type="button" className="secondary" disabled={busy} onClick={load}>{busy?'Working…':'Load balance review'}</button>
  {message&&<p role="status">{message}</p>}
  {pending&&<div className={styles.openingGroup}><h4>Check your interrupted save</h4><p>Review the original attempt before saving another version.</p><button type="button" disabled={busy} onClick={()=>resolve(null)}>Check original balance save</button>
   {mayClose&&<form onSubmit={event=>{event.preventDefault();const reason=value(new FormData(event.currentTarget),'balance-close-reason');if(financeAccountReviewReason(reason))resolve(reason);}}><label htmlFor="balance-close-reason">Reason for closing this attempt</label><input id="balance-close-reason" name="balance-close-reason" required maxLength={1000}/><button type="submit" className="secondary" disabled={busy}>Close interrupted balance save</button></form>}
  </div>}
  {setup&&saved!==undefined&&!pending&&<>
   <p>{saved?`Saved review ${saved.revision} · ${saved.evidence.items.length} itemized balances`:'No review saved for this worksheet yet.'}</p>
   {dirty&&<p role="status">Your item changes have not been saved.</p>}
   {BigInt(revision)>1n&&<details hidden={!!editing}><summary>Reuse items from earlier worksheets</summary>
    <p>Review saved items for this cutover before keeping them. Their original references and equipment links will be retained.</p>
    <button type="button" className="secondary" disabled={busy} onClick={()=>browseEarlier(String(BigInt(revision)-1n))}>Load previous worksheet review</button>
    {earlier&&<div><p>Worksheet {earlier.worksheetRevision}{earlier.schedule?' · cutover '+earlier.schedule.evidence.cutoverOn+' · review '+earlier.schedule.revision:' · no saved balance review'}</p>
     {earlier.schedule?.evidence.items.map(item=><button key={item.itemId} type="button" className="secondary" disabled={busy||items.some(current=>current.itemId===item.itemId)} onClick={()=>reuse(item)}>Review saved {balanceLabels[item.kind].toLowerCase()} · {item.externalId}{items.some(current=>current.itemId===item.itemId)?' · already included':''}</button>)}
     {BigInt(earlier.worksheetRevision)>1n&&<button type="button" className="secondary" disabled={busy} onClick={()=>browseEarlier(String(BigInt(earlier.worksheetRevision)-1n))}>Older worksheet review</button>}
    </div>}
   </details>}
   <div className={styles.openingGroup} hidden={!!editing}><h4>Itemized balances</h4>
    {items.map(item=><div key={item.itemId}><strong>{balanceLabels[item.kind]}</strong><p>{item.externalId} · ${dollars(item.amountCents)} USD</p><button type="button" className="secondary" disabled={busy||!!editing} onClick={()=>setEditing({key:crypto.randomUUID(),kind:item.kind,initial:item})}>Edit {item.externalId}</button><button type="button" className="secondary" disabled={busy||!!editing} onClick={()=>remove(item)}>Remove {item.externalId} from review</button></div>)}
    {!editing&&<><label htmlFor="balance-new-kind">Balance to add</label><select id="balance-new-kind" value={newKind} onChange={event=>setNewKind(event.target.value as OpeningBalanceDetailKind)}>{openingBalanceDetailKinds.map(kind=><option key={kind} value={kind}>{balanceLabels[kind]}</option>)}</select><button type="button" className="secondary" disabled={busy||items.length>=1000} onClick={()=>setEditing({key:crypto.randomUUID(),kind:newKind,initial:null})}>Add balance item</button></>}
   </div>
   {editing&&<OpeningBalanceItemForm key={editing.key} kind={editing.kind} label={balanceLabels[editing.kind]} initial={editing.initial} identityLocked={!!saved?.evidence.items.some(item=>item.itemId===editing.initial?.itemId)||!!editing.initial&&historicalIds.has(editing.initial.itemId)} items={items} accounts={setup.accounts} channels={channels} reviewerId={setup.reviewerId} businessId={businessId} cutoverOn={setup.cutoverOn} zone={worksheet.timeZone} busy={busy} onKeep={keep} onCancel={()=>setEditing(null)} onError={setMessage}/>}
   <form key={saved?.scheduleRevisionId??worksheetRevisionId} hidden={!!editing} onSubmit={submit}>
    <fieldset disabled={busy||!!editing} className={styles.balanceReviewForm}><legend>Review each balance</legend>
     {openingBalanceDetailKinds.map(kind=><ReviewFields key={kind} kind={kind} initial={saved?.evidence.reviews.find(review=>review.kind===kind)} count={items.filter(item=>item.kind===kind).length} total={items.filter(item=>item.kind===kind).reduce((sum,item)=>sum+BigInt(item.amountCents),0n).toString()}/>)}
     <label htmlFor="balances-reason">What did you review or change?</label><input id="balances-reason" name="balances-reason" required maxLength={1000}/>
     <button type="submit">Save balance review</button>
    </fieldset>
   </form>
   {saved&&<details><summary>Saved items and earlier reviews</summary><button type="button" className="secondary" disabled={busy} onClick={()=>browse(null)}>Browse earlier balance reviews</button>
    {history?.rows.map(row=><button key={row.scheduleRevisionId} type="button" className="secondary" disabled={busy} onClick={()=>inspect(row.revision)}>Review {row.revision} · {row.recordedAt.slice(0,10)}</button>)}
    {history?.hasMore&&<button type="button" className="secondary" disabled={busy} onClick={()=>browse(history.rows.at(-1)!.revision)}>Older balance reviews</button>}
    {inspected&&<p>Viewing saved review {inspected.revision}. These records retain their original account details.</p>}
    {(inspected??saved).evidence.items.map(item=><div key={item.itemId} className={styles.openingGroup}><h4>{balanceLabels[item.kind]}</h4><p>{item.externalId} · ${dollars(item.amountCents)} USD</p><p>{(inspected??saved).accounts.find(account=>account.id===item.accountId)?.name} · {item.evidence.reference}</p></div>)}
   </details>}
  </>}
 </details></section>;
}
