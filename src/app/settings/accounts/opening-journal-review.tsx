'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {financeAccounts} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {OpeningJournalReviewRefused} from '../../../bookkeeping/opening-journal-workspace-contract';
import type {OpeningJournalWorkspace,OpeningJournalPreview,OpeningJournalPrepare,OpeningAccountReview} from '../../../bookkeeping/opening-journal-workspace-contract';
import {OpeningJournalActions} from './opening-journal-actions';
import {OpeningEvidencePicker} from './opening-evidence-picker';
import {amount,dollars,readEvidence} from './opening-worksheet-fields';
import styles from './opening-journal-review.module.css';

type Draft={state:'unknown'|OpeningAccountReview['state'];amount:string};
const pageSize=12;
export function OpeningJournalReview({context}:{context:FinanceAccountContext}){
 const [workspace,setWorkspace]=useState<OpeningJournalWorkspace|null>(null),[drafts,setDrafts]=useState<Record<string,Draft>>({});
 const [preview,setPreview]=useState<OpeningJournalPreview|null>(null),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [preparation,setPreparation]=useState<OpeningJournalPrepare|null>(null),[cutoverId,setCutoverId]=useState<string|null>(null);
 const retainCutover=useCallback((id:string|null)=>{setCutoverId(id);if(id===null){setPreparation(null);setPreview(null);}},[]);
 const request=useRef<AbortController|null>(null),heading=useRef<HTMLHeadingElement>(null),result=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
  const title=heading.current;
 if(title&&window.location.hash==='#opening-journal-title'&&!title.closest('[hidden]')){
  title.focus({preventScroll:true});
  title.scrollIntoView({block:'start'});
 }
 const clear=()=>{request.current?.abort();request.current=null;setWorkspace(null);setDrafts({});setPreview(null);setPreparation(null);setCutoverId(null);setBusy(false);setMessage('Reload saved balances to continue your review.');};
  const hide=()=>{if(document.visibilityState==='hidden')clear();};
  window.addEventListener('pagehide',clear);document.addEventListener('visibilitychange',hide);
  return()=>{request.current?.abort();window.removeEventListener('pagehide',clear);document.removeEventListener('visibilitychange',hide);};
 },[]);
 function begin(){if(request.current)return null;const controller=new AbortController();request.current=controller;setBusy(true);setMessage('');return controller;}
 function finish(controller:AbortController){if(request.current===controller){request.current=null;setBusy(false);}}
 function failure(error:unknown){
  if(error instanceof OpeningJournalReviewRefused){
   if(error.reason.endsWith('REVISION_CONFLICT'))return 'Saved balances changed. Reload them and review the current amounts.';
   if(error.reason==='OPENING_EQUITY_MAPPING_REQUIRED')return 'Choose the opening equity account in account mappings, then reload this review.';
   return 'The saved opening records are not complete or do not agree with this review. Check the worksheet and supporting schedules, then reload.';
  }
  return 'The review could not be checked. Confirm your sign-in is recent and that saving is available, then try again.';
 }
 async function load(){
  if(workspace&&Object.keys(drafts).length&&!window.confirm('Reload saved balances and discard this account review?'))return;
  const controller=begin();if(!controller)return;
  setWorkspace(null);setDrafts({});setPreview(null);setPage(0);
  try{const next=await financeAccounts.openingJournalWorkspace(context,controller.signal);controller.signal.throwIfAborted();setWorkspace(next);setMessage(next.state==='review'?'Saved balances loaded. Review every account against your records.':'Save the opening worksheet before reviewing balances.');requestAnimationFrame(()=>{if(!controller.signal.aborted)heading.current?.focus();});}
  catch(error){if(!controller.signal.aborted)setMessage(failure(error));}finally{finish(controller);}
 }
 const review=workspace?.state==='review'?workspace:null;
 const accounts=review?.accounts.filter(row=>row.account.id!==review.equityAccountId)??[];
 const verified=accounts.filter(row=>drafts[row.account.id]?.state&&drafts[row.account.id]?.state!=='unknown').length;
 const pages=Math.max(1,Math.ceil(accounts.length/pageSize));
 function change(id:string,update:Partial<Draft>){setDrafts(current=>({...current,[id]:{state:'unknown',amount:'',...current[id],...update}}));setPreview(null);setMessage('');}
 async function prepare(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!review)return;const form=new FormData(event.currentTarget),controller=begin();if(!controller)return;setPreview(null);
  try{
   const evidence=readEvidence(form,'opening-journal-evidence');
   const reviews=accounts.map(row=>{
    const draft=drafts[row.account.id];if(!draft||draft.state==='unknown')throw Error('REVIEW_INCOMPLETE');
    const netDebitCents=draft.state==='verified'?amount(draft.amount.trim()):'0';
    if(netDebitCents!==row.netDebitCents||draft.state!=='verified'&&row.sourceCount!==0)throw Error('REVIEW_MISMATCH');
    return {accountId:row.account.id,state:draft.state,netDebitCents,evidence};
   });
   const input={versions:review.versions,cutoverId:cutoverId??crypto.randomUUID(),reviews};
   const next=await financeAccounts.prepareOpeningJournal(context,input,controller.signal);
   controller.signal.throwIfAborted();setPreparation(input);setPreview(next);setMessage('Review prepared. No opening balances have been recorded.');requestAnimationFrame(()=>{if(!controller.signal.aborted)result.current?.focus();});
  }catch(error){if(!controller.signal.aborted)setMessage(error instanceof Error&&error.message==='REVIEW_INCOMPLETE'?'Review every account before preparing the journal.':error instanceof Error&&error.message==='REVIEW_MISMATCH'?'An account review does not agree with its saved sources. Correct the source records or your reviewed amount. Accounts with sources must be reviewed as an amount.':failure(error));}
  finally{finish(controller);}
 }
 return <section className={styles.shell} aria-labelledby="opening-journal-title" aria-busy={busy}>
  <header className={styles.header}><div><p className={styles.eyebrow}>Opening balances · Account review</p><h3 id="opening-journal-title" ref={heading} tabIndex={-1}>Opening journal</h3><p>Bring the saved worksheet and supporting schedules together, then compare each account with your records.</p></div>
   <button type="button" className="secondary" disabled={busy||context.writeState!=='ready'} onClick={()=>{void load();}}>{busy?'Checking balances…':workspace?'Reload saved balances':'Load saved balances'}</button></header>
  <p role="status" className={styles.notice}>{message}</p>
  {workspace?.state==='needs_worksheet'&&<p>Complete and save the opening worksheet in this setup section, then load balances here.</p>}
  {review&&<>
   <div className={styles.metrics}><div><span>Opening date</span><strong>{review.cutoverOn}</strong><small>{review.timeZone}</small></div><div><span>Accounts reviewed</span><strong>{verified} / {accounts.length}</strong><progress aria-label="Accounts reviewed" max={Math.max(1,accounts.length)} value={verified}/></div><div><span>Saved source records</span><strong>{review.sources.reduce((n,row)=>n+row.count,0)}</strong><small>Across your supporting schedules</small></div></div>
   {!review.equityAccountId&&<p className={styles.warning}>Opening equity is not mapped. Choose the opening equity account in account mappings, then reload this review.</p>}
   <form onSubmit={event=>{void prepare(event);}} onChange={()=>{setPreview(null);setPreparation(null);}}>
    <fieldset disabled={busy} className={styles.fields}><legend>Verify each account</legend><p>Enter the independently checked balance as debits minus credits. Credit balances are negative. Nothing is marked verified automatically.</p>
     <div className={styles.accounts}>{accounts.slice(page*pageSize,(page+1)*pageSize).map(row=>{const draft=drafts[row.account.id]??{state:'unknown',amount:''},id='opening-review-'+row.account.id;return <div key={row.account.id} className={styles.account}>
      <div><small>{row.account.code} · {row.account.accountType}</small><h4>{row.account.name}</h4><p>{row.sourceCount} source {row.sourceCount===1?'record':'records'} · Saved net debit <strong>${dollars(row.netDebitCents)}</strong></p></div>
      <div className={styles.inputs}><label htmlFor={id}>Review status</label><select id={id} value={draft.state} onChange={event=>change(row.account.id,{state:event.target.value as Draft['state']})}><option value="unknown">Needs review</option><option value="verified">Verified amount</option><option value="verified_zero" disabled={row.sourceCount>0}>Verified zero</option><option value="not_applicable" disabled={row.sourceCount>0}>Not applicable</option></select>
       {draft.state==='verified'&&<><label htmlFor={id+'-amount'}>Reviewed net debit (USD)</label><input id={id+'-amount'} inputMode="decimal" autoComplete="off" value={draft.amount} maxLength={22} onChange={event=>change(row.account.id,{amount:event.target.value})}/></>}</div>
     </div>;})}</div>
     {pages>1&&<nav className={styles.pager} aria-label="Account review pages"><button type="button" className="secondary" disabled={page===0} onClick={()=>setPage(n=>n-1)}>Previous</button><span aria-live="polite">Page {page+1} of {pages}</span><button type="button" className="secondary" disabled={page+1>=pages} onClick={()=>setPage(n=>n+1)}>Next</button></nav>}
    </fieldset>
    <fieldset disabled={busy} className={styles.fields}><legend>Supporting records</legend><p>Choose the document or combined records used to verify these accounts. Keep the originals with your business records.</p><OpeningEvidencePicker name="opening-journal-evidence" label="Account review evidence"/></fieldset>
    <button type="submit" disabled={busy||!review.equityAccountId||verified!==accounts.length}>Prepare opening journal</button>
   </form>
  </>}
  {preview&&<div className={styles.preview}><h4 ref={result} tabIndex={-1}>Your prepared opening journal</h4><p>Preparing this review made no changes to recorded balances.</p>{preview.zeroEffect?<p>No financial entries are needed for this prepared opening.</p>:<>
   <div className={styles.metrics}><div><span>Total debits</span><strong>${dollars(preview.totalDebitCents)}</strong></div><div><span>Total credits</span><strong>${dollars(preview.totalCreditCents)}</strong></div></div>
   <div className={styles.tableScroll}><table><caption>Opening journal by account · USD</caption><thead><tr><th scope="col">Account</th><th scope="col">Debit</th><th scope="col">Credit</th></tr></thead><tbody>{preview.rows.map(row=><tr key={row.accountId}><th scope="row">{row.code} · {row.name}</th><td>{dollars(row.debitCents)}</td><td>{dollars(row.creditCents)}</td></tr>)}</tbody></table></div></>}
   {preview.negativeAccountIds.length>0&&<p className={styles.warning}>This journal includes negative money-account balances. Verify them against the original statements before approval.</p>}
  </div>}
  {context.openingJournalCommands&&<OpeningJournalActions context={context} preparation={preparation} preview={preview} cutoverOn={review?.cutoverOn??null} onCutover={retainCutover}/>}
 </section>;
}
