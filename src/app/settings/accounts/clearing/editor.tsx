import {useEffect,useRef} from 'react';
import type {MoneyChannel} from '../../../../bookkeeping/finance-money-channel-contract';
import type {ClearingPage,ClearingQuery} from '../../../../bookkeeping/clearing-contract';
import {dollars} from '../opening-worksheet-fields';
import {Find,Summary} from './records';
import {money,targetNames,title,type Reviewed,type Task} from './drafts';
import s from './clearing.module.css';

export type EditorState=Readonly<{
  task:Task;review:Reviewed|null;choices:ClearingPage<'choices'>|null;channels:readonly MoneyChannel[];more:boolean;
}>;
const guide={
  customer_payment:'These funds will stay with the selected customer until you apply them to an invoice or record another authorized use.',
  owner_contribution:'Confirm the owner supplied these funds as capital. Keep the funding evidence with your records.',
  borrowing:'Use the agreement to identify the lender and the principal received. Record interest separately.',
  transfer_arrival:'Match a transfer already dispatched to this account. Record its departure first if it is missing.',
  supplier_refund_claim:'Match this deposit with an existing supplier claim. The original cost was already reduced.',
  supplier_refund_cost:'Use an eligible posted cost without a prior claim for this amount. A claim already on file must be settled against that claim.',
  other_income:'Choose this only for proven non-service income. Record customer payments under Customer funds.',
  debt_principal:'Use only the principal portion of this payment, up to the balance of the selected debt.',
  tax_payable_settlement:'Match tax actually paid to the correct jurisdiction and its payable balance.',
  deposit:'Use a posted bank or wallet entry whose source is still unknown. This records cash and a liability until you identify it.',
  return:'Record only a confirmed bank movement against the original mistaken deposit. Crest will not send money.',
} as const;
const channelName=(channel:MoneyChannel)=>channel.label+(channel.maskedSuffix?' · '+channel.maskedSuffix:'');

function Target({task,page}:{task:Task;page:ClearingPage<'choices'>}){
  if(task.cause==='deposit'||task.cause==='return')return null;
  const label=targetNames[task.cause];
  return <label>{label}
    <select name="target" defaultValue="" required>
      <option value="">Select {label?.toLowerCase()}</option>
      {page.rows.map(row=><option key={row.id} value={row.id}>{row.label}
        {row.capacityCents!==null?' · '+money(row.capacityCents)+' available · '+row.effectiveOn:''}
        {' · '+row.id.slice(0,8)}</option>)}
    </select>
    <small>Check the record ID when names match.</small>
  </label>;
}

function ExtraFields({task}:{task:Task}){
  if(task.original)return null;
  if(task.kind==='claim')return <>
    <div className={s.fields}>
      <label>Supplier<input name="supplier" required maxLength={200}/></label>
      <label>Claim reference<input name="claim" required maxLength={200}/></label>
    </div>
    <label className={s.consent}><input type="checkbox" name="unconditional" required/>
      The supplier has confirmed an unconditional refund due to Crest.</label>
  </>;
  if(task.cause==='other_income')return <label>Income type<select name="income" required defaultValue="">
    <option value="">Select a type</option><option value="bank_interest">Bank interest</option>
    <option value="documented_non_service">Other documented non-service income</option>
  </select></label>;
  if(task.cause==='borrowing')return <div className={s.fields}>
    <label>Lender<input name="lender" required maxLength={200}/></label>
    <label>Agreement reference<input name="agreement" required maxLength={200}/></label>
  </div>;
  if(task.cause==='deposit')return <div className={s.fields}>
    <label>Follow up by<input name="due" type="date" required min="1900-01-01" max="9999-12-31"/></label>
    <label>Next step<input name="followUp" placeholder="Who or what will you check?" required maxLength={1000}/></label>
  </div>;
  return null;
}

export function Editor({editor,day,find,more,back,review,edit,post}:{
  editor:EditorState;day:string;find:(request:ClearingQuery)=>void;more:()=>void;back:()=>void;
  review:(data:FormData)=>void;edit:()=>void;post:()=>void;
}){
  const {task,choices,channels,review:result}=editor;
  const {cause,item,original}=task;
  const movement=cause==='deposit'||cause==='return';
  const available=channels.filter(channel=>channel.ownershipScope==='dedicated_business'
    &&(channel.kind==='wallet'||channel.kind==='bank'));
  const originalAmount=original?.remainingCents??item?.remainingCents??null;
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    heading.current?.focus({preventScroll:true});
    heading.current?.scrollIntoView({block:'start',behavior:'instant'});
  },[result]);
  return <section className={s.stack}>
    <h2 tabIndex={-1} ref={heading}>{result?'Review before posting':title(task)}</h2>
    {item&&<Summary item={item}/>}
    {original&&<div>
      <strong>{original.label} · {money(original.cents)}</strong>
      <p>Original entry from {original.effectiveOn} · {original.evidence}</p><small>{original.id}</small>
    </div>}
    <div hidden={!!result}>
      <div className={s.stack}>
        <p>{original&&cause!=='return'?'This creates a linked correction. The original stays in your records.':
          task.kind==='claim'?'Choose the original cost and keep the supplier’s written confirmation. The claim will remain open until the deposit is matched.':
          guide[cause]}</p>
        {choices&&<>
          <Find key={choices.request.filter} page={choices} label="Find a matching record" find={find}/>
          {!choices.rows.length&&<p>No eligible records found. Check your search, the original posting and its available balance.</p>}
        </>}
        {movement&&<div className={s.actions}>
          {editor.more&&<button type="button" className="secondary" onClick={more}>Load more accounts</button>}
          {!available.length&&<a href="/settings/accounts/channels">Set up a dedicated bank or wallet</a>}
        </div>}
        <form autoComplete="off" onSubmit={event=>{
          event.preventDefault();
          review(new FormData(event.currentTarget));
        }}>
          <fieldset className={s.form} disabled={!!result}>
            {choices&&<Target key={choices.request.offset+'-'+choices.request.filter} page={choices} task={task}/>}
            {movement&&<div className={s.fields}>
              <label>Actual bank or wallet<select name="channel" defaultValue="" required>
                <option value="">Choose an account</option>
                {available.map(channel=><option key={channel.channelId} value={channel.channelId}>{channelName(channel)}</option>)}
              </select></label>
              <label>Statement transaction ID<input name="external" required autoCapitalize="off" spellCheck={false} maxLength={200}/>
                <small>Use the bank’s exact reference, including capitalization.</small></label>
            </div>}
            <div className={s.fields}>
              <label>{movement?'Bank date':'Posting date'}<input type="date" name="on" required
                defaultValue={movement?'':day} min={original?.effectiveOn??item?.effectiveOn??'1900-01-01'} max={day}/></label>
              <label>Amount in USD<input inputMode="decimal" required name="amount" maxLength={19}
                defaultValue={dollars(originalAmount)} placeholder="0.00"/>
                {originalAmount!==null&&<small>Up to {money(originalAmount)} before checking related entries</small>}</label>
            </div>
            <ExtraFields task={task}/>
            <div className={s.proof}>
              <h3>Supporting evidence</h3>
              <p>Keep the original in your records. Crest saves the reference and a fingerprint calculated on this device.</p>
              <div className={s.fields}>
                <label>Document reference<input name="document" required maxLength={200} placeholder="Statement date and page, or notice ID"/></label>
                <label>Supporting file up to 12 MB<input name="proof" type="file"/></label>
              </div>
              <details>
                <summary>Use an existing file fingerprint</summary>
                <label>SHA-256<input name="hash" spellCheck={false} autoCapitalize="off" maxLength={64}/>
                  <small>Enter all 64 characters. A selected file takes precedence.</small></label>
              </details>
            </div>
            <label>Reason<input required name="reason" maxLength={1000} placeholder="Explain the entry for your records"/></label>
            <div className={s.actions}>
              <button type="submit" disabled={!!choices&&!choices.rows.length||movement&&!available.length}>Review entry</button>
              <button type="button" className="secondary" onClick={back}>Cancel</button>
            </div>
          </fieldset>
        </form>
      </div>
    </div>
    {result&&<Approval task={task} review={result} edit={edit} post={post}/>}
  </section>;
}

function Approval({task,review,edit,post}:{task:Task;review:Reviewed;edit:()=>void;post:()=>void}){
  const {entry,submission,account}=review;
  const body=submission.kind==='decision'?submission.body.input:submission.body;
  const {reason,cents}=body;
  const on='actualOn' in body?body.actualOn:body.effectiveOn;
  const evidence='externalEvidence' in body?body.externalEvidence.evidence:body.evidence;
  const up=submission.kind==='deposit'||submission.kind==='bank'&&submission.body.action==='bank_recredit';
  const debitHolding=task.kind==='outflow'?!!task.original:!task.original;
  const holding=entry?entry.holding.code+' · '+entry.holding.name:'2390 · Unidentified deposits';
  const target=entry?entry.target.code+' · '+entry.target.name:account;
  const debit=entry?debitHolding:!up;
  return <div className={s.stack}>
    <div className={s.approval}>
      <div className={s.between}><h3>{title(task)} · {on}</h3><strong className={s.amount}>{money(cents)}</strong></div>
      <p>{entry?'No new bank movement.':up?'Records a confirmed bank increase.':'Records a confirmed bank decrease.'}</p>
      <dl>
        <div><dt>Debit</dt><dd>{debit?holding:target}</dd></div>
        <div><dt>Credit</dt><dd>{debit?target:holding}</dd></div>
        {entry&&<div><dt>Applies to</dt><dd>{entry.targetLabel}</dd></div>}
        {entry?.remainingCents!=null&&<div><dt>Still unclassified</dt><dd>{money(entry.remainingCents)}</dd></div>}
        {'externalEvidence' in body&&<div><dt>Statement transaction</dt><dd>{body.externalEvidence.rawReference}</dd></div>}
        {'resolutionTask' in body&&<div><dt>Follow up by {body.resolutionTask.dueOn}</dt><dd>{body.resolutionTask.reason}</dd></div>}
        {'detail' in body&&body.detail&&<div><dt>Type or agreement</dt><dd>{typeof body.detail==='string'?
          body.detail==='bank_interest'?'Bank interest':'Documented non-service income':
          'lender' in body.detail?body.detail.lender+' · '+body.detail.agreementReference:body.detail.supplier+' · '+body.detail.claimReference}</dd></div>}
        <div><dt>Reason</dt><dd>{reason}</dd></div>
        <div><dt>Evidence</dt><dd>{evidence.reference}<small>{evidence.sha256}</small></dd></div>
      </dl>
    </div>
    <form onSubmit={event=>{event.preventDefault();post();}} className={s.stack}>
      <label className={s.consent}><input type="checkbox" required/>
        {entry?'I checked the accounts, amount and evidence and approve this posting.':
          'I verified this bank movement, checked for duplicates and approve this posting.'}</label>
      <div className={s.actions}>
        <button type="submit">Post {money(cents)}</button><button type="button" className="secondary" onClick={edit}>Edit details</button>
      </div>
    </form>
  </div>;
}
