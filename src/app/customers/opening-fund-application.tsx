'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {customerPayments,readPendingFundApplication} from '../../client/finance-accounts';
import {directReceiptReceivableLabel} from '../../bookkeeping/direct-receipt-contract';
import {quoteMoney} from '../../commercial/quote-pricing';
import {FundApplication} from '../schedule/work/fund-application';

type Ready=Extract<Awaited<ReturnType<typeof customerPayments.directReceiptOptions>>,{state:'ready'}>;
type Opening=Extract<Ready['receivables'][number],{invoiceId:null}>;
export function OpeningFundApplication({businessId,customerId}:{businessId:string;customerId:string}){
  const [balances,setBalances]=useState<Opening[]>([]),[selected,setSelected]=useState('');
  const [recovery,setRecovery]=useState<{receivableId:string;label:string}|null>(null);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const request=useRef<AbortController|null>(null);
  const clear=useCallback(()=>{request.current?.abort();request.current=null;setBalances([]);setSelected('');setRecovery(null);setBusy(false);setMessage('');},[]);
  useEffect(()=>{
    function hide(){if(document.visibilityState==='hidden')clear();}
    document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',clear);
    return ()=>{request.current?.abort();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',clear);};
  },[clear]);
  async function load(){
    if(request.current)return;
    const controller=new AbortController();request.current=controller;const {signal}=controller;
    setBalances([]);setSelected('');setRecovery(null);setBusy(true);setMessage('Checking earlier balances…');
    try{
      const context=await customerPayments.context(signal);if(signal.aborted)return;
      if(context.businessId!==businessId||!context.fundApplications||!context.directReceipts){setMessage('Applying held funds is unavailable for this workspace.');return;}
      const pending=readPendingFundApplication();
      if(pending){
        if(pending.businessId!==businessId||pending.binding!==context.binding){setMessage('Open the original workspace in the same sign-in to review the earlier application.');return;}
        if('invoiceId' in pending){setMessage('Open the original invoice to review the earlier funds application.');return;}
        // A committed application may have paid the balance completely. Resolve
        // its retained identity directly rather than losing recovery in an open-only list.
        const original=await customerPayments.receivableFundApplicationOptions(context,customerId,pending.receivableId,null,signal);
        if(signal.aborted)return;
        if(original.state==='absent'){setMessage('Open the original customer to review the earlier application.');return;}
        const source=original.receivableSource;
        setRecovery({receivableId:original.receivableId,label:source.kind==='legacy_collection_failure'?'Failed earlier payment · '+source.reference:source.kind==='opening'?'Opening balance · '+source.reference:'Invoice '+source.reference});
        setMessage('Review the original application before applying any more funds.');return;
      }
      const options=await customerPayments.directReceiptOptions(context,customerId,null,signal);if(signal.aborted)return;
      if(options.state==='absent'){setMessage('This customer’s saved balances are unavailable.');return;}
      const openings=options.receivables.filter((row):row is Opening=>row.invoiceId===null);
      setBalances(openings);setSelected(openings.length===1?openings[0]!.receivableId:'');
      setMessage(openings.length?'Choose the balance to pay with held funds.':'No earlier balances are outstanding as of '+options.actualOn+'.');
    }catch{if(!signal.aborted)setMessage('Earlier balances could not be loaded. Try again after checking your access.');}
    finally{if(request.current===controller){request.current=null;setBusy(false);}}
  }
  return <details className="direct-receipt" onToggle={event=>{if(!event.currentTarget.open)clear();}}>
    <summary>Apply held funds to an opening balance or failed payment</summary>
    <section aria-label="Opening balance funds application" aria-busy={busy}>
      <p className="field-help">Use money you already hold for a verified opening balance or an earlier payment that failed.</p>
      <button type="button" className="secondary" disabled={busy} onClick={()=>void load()}>Load earlier balances</button>
      <p role="status">{message}</p>
      {balances.length>0&&<label>Earlier balance<select value={selected} disabled={busy} onChange={event=>setSelected(event.target.value)}>
        <option value="">Choose a balance</option>
        {balances.map(row=><option key={row.receivableId} value={row.receivableId}>{directReceiptReceivableLabel(row)} · {quoteMoney(row.remainingCents)}</option>)}
      </select></label>}
      {recovery&&<p className="field-help">{recovery.label}</p>}
      {(recovery?.receivableId||selected)&&<FundApplication key={recovery?.receivableId??selected} businessId={businessId} customerId={customerId} receivableId={recovery?.receivableId??selected}/>}
    </section>
  </details>;
}
