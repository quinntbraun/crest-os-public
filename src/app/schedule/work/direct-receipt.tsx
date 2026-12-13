'use client';
import { useTestWorkspace } from "../../workspace-mode";
import {CheckReceipt,checkFromForm} from './check-receipt';
import feeStyles from './direct-receipt-fee.module.css';
import {parseDirectReceiptFeeSave} from '../../../bookkeeping/direct-receipt-fee-contract';
import type {parseDirectReceiptFeeResult} from '../../../bookkeeping/direct-receipt-fee-contract';
import {AuthenticationError} from '../../../client/authentication';
import {SignInLink} from '../../sign-in-link';

import {useCallback,useEffect,useRef,useState} from 'react';
import {clearPendingDirectReceipt,downloadFinanceHistory,customerPayments,readPendingDirectReceipt,
  retainPendingDirectReceipt} from '../../../client/finance-accounts';
import type {FinanceAccountContext} from '../../../client/finance-accounts';
import {directReceiptReceivableLabel,parseDirectReceiptInput,parseDirectReceiptResult} from '../../../bookkeeping/direct-receipt-contract';
import {calculateInclusiveFinanceCharge,isFinanceCents} from '../../../bookkeeping/finance-inclusive-charge';
import {quoteDollarsInput,quoteMoney} from '../../../commercial/quote-pricing';

type Options=Extract<Awaited<ReturnType<typeof customerPayments.directReceiptOptions>>,{state:'ready'}>;
type FeeOptions=Awaited<ReturnType<typeof customerPayments.directReceiptFeeOptions>>;
type FeeReceipt=Extract<ReturnType<typeof parseDirectReceiptFeeResult>['outcome'],{state:'committed'}>['receipt'];
type Receipt=Extract<Awaited<ReturnType<typeof customerPayments.lookupDirectReceipt>>|Awaited<ReturnType<typeof customerPayments.lookupCustodyReceipt>>,{state:'committed'}>['receipt'];
// Fee receipts use the same validated held-funds/tip core; custody fees use outer version v7.
type CoreReceipt=Extract<ReturnType<typeof parseDirectReceiptResult>,{state:'committed'}>['receipt'];
type HeldFunds=Extract<CoreReceipt,{heldFunds:unknown}>['heldFunds'];
type SavedTip=Extract<CoreReceipt,{tip:unknown}>['tip'];
type TipOptions=Extract<Awaited<ReturnType<typeof customerPayments.directReceiptTipOptions>>,{state:'ready'}>;
const failureText:Readonly<Record<string,string>>={
  DIRECT_RECEIPT_DUPLICATE_REVIEW_REQUIRED:'A similar payment is already saved. Review it before recording a distinct receipt.',
  DIRECT_RECEIPT_EXTERNAL_ID_ALREADY_RECORDED:'This provider reference is already recorded.',
  DIRECT_RECEIPT_ALREADY_RECORDED:'This payment is already recorded.',
  DIRECT_RECEIPT_ALLOCATION_EXCEEDS_BALANCE:'The balance changed. Reload balances and review the payment.',
  DIRECT_RECEIPT_VERIFIED_CHANNEL_REQUIRED:'The destination account changed. Reload and select a verified account.',
  DIRECT_RECEIPT_DATE_REQUIRED:'Enter the date the money was received.',
  DIRECT_RECEIPT_FUNDS_MAPPING_REQUIRED:'The customer funds account for this date changed. Reload payment details and review the remainder.',
  DIRECT_RECEIPT_TIP_BASIS_REQUIRED:'The approved tip tax or accounts changed. Review the tip before saving again.',
  DIRECT_RECEIPT_TIP_AMOUNT_REQUIRED:'The tip and invoice amounts must fit within the total received.',
  MAPPING_NOT_READY:'The customer funds account needs review. Reload payment details before recording the remainder.',
  ACCOUNTING_OPEN_PERIOD_REQUIRED:'Open the accounting period for the receipt date before posting.',
};

function amounts(options:Options|null, allocations:Readonly<Record<string,string>>, received:string,tipAmount:string){
  if(!options)return null;
  const applications:Record<string,string>={};
  let applied=0n;
  try{
    for(const [id,amount] of Object.entries(allocations)){
      if(!amount.trim())continue;
      const cents=quoteDollarsInput(amount),balance=options.receivables.find(row=>row.receivableId===id)?.remainingCents;
      if(!balance||cents==='0'||BigInt(cents)>BigInt(balance))return null;
      applications[id]=cents;
      applied+=BigInt(cents);
    }
    const tip=tipAmount.trim()?BigInt(quoteDollarsInput(tipAmount)):0n;
    const assigned=applied+tip;
    const grossCents=received.trim()?quoteDollarsInput(received):String(assigned);
    if(!isFinanceCents(grossCents)||BigInt(grossCents)<assigned)return null;
    return {applications,grossCents,appliedCents:String(applied),tipCents:String(tip),heldCents:String(BigInt(grossCents)-assigned)};
  }catch{return null;}
}

export function DirectReceipt({businessId,customerId,invoiceId}: {businessId:string;customerId:string;invoiceId?:string}){
  const testWorkspace = useTestWorkspace();
  const receiptLabel = testWorkspace ? 'Record a fictional payment' : 'Record a payment';
  const [fundingMode,setFundingMode]=useState<'dedicated'|'custody_fee'|'custody'>('dedicated');
  const [allowCustody,setAllowCustody]=useState(false),[allowPlainCustody,setAllowPlainCustody]=useState(false);
  const [date,setDate]=useState('');
  const [options,setOptions]=useState<Options|null>(null);
  const [channel,setChannel]=useState('');
  const [allocations,setAllocations]=useState<Readonly<Record<string,string>>>({});
  const [received,setReceived]=useState('');
  const [allowFees,setAllowFees]=useState(false),[includeFee,setIncludeFee]=useState(false),[feeOptions,setFeeOptions]=useState<FeeOptions|null>(null),[feeAmount,setFeeAmount]=useState(''),[feeConfirmation,setFeeConfirmation]=useState(''),[feeReference,setFeeReference]=useState(''),[feeNamespace,setFeeNamespace]=useState(''),[feeProof,setFeeProof]=useState<{reference:string;sha256:string}|null>(null);
  const feeGeneration=useRef(0);
  const [fundsMapping,setFundsMapping]=useState('');
  const [allowTips,setAllowTips]=useState(false);
  const [tipAmount,setTipAmount]=useState('');
  const [tipJurisdiction,setTipJurisdiction]=useState('');
  const [tipConfirmation,setTipConfirmation]=useState('');
  const [tipOptions,setTipOptions]=useState<TipOptions|null>(null);
  const tipStatus=useRef<HTMLParagraphElement>(null);
  const [confirmation,setConfirmation]=useState('');
  const [referenceId,setReferenceId]=useState('');
  const [namespace,setNamespace]=useState('');
  const [distinctReason,setDistinctReason]=useState('');
  const [retireReason,setRetireReason]=useState('');
  const [receipt,setReceipt]=useState<Receipt|null>(null);
  const [pending,setPending]=useState(false);
  const [absent,setAbsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [canWrite,setCanWrite]=useState(false);
  const [message,setMessage]=useState('');
  const [signedOut,setSignedOut]=useState(false);
  const [tipMessage,setTipMessage]=useState('');
  const request=useRef<AbortController|null>(null);
  const status=useRef<HTMLParagraphElement>(null);
  const distribution=amounts(options,allocations,received,tipAmount);
  const method=options?.channels.find(row=>row.channelId===channel)?.kind;
  const selectedCash=method==='cash',selectedCheck=method==='checks';
  const physical=selectedCash||selectedCheck;
  const [lastCheck,setLastCheck]=useState<string|null>(null);
  const remainder=!!distribution&&distribution.heldCents!=='0';
  const excessAvailable=options?.fundsMappingId!==undefined;
  const heldFunds=receipt&&'heldFunds' in receipt?receipt.heldFunds as HeldFunds:null;
  const savedTip=receipt&&'tip' in receipt?receipt.tip as SavedTip:null;
  const savedFee=receipt&&'embeddedFee' in receipt?receipt.embeddedFee as FeeReceipt['embeddedFee']:null;
  const feeDetails=(()=>{if(!includeFee||!feeOptions||!options||!distribution||!feeOptions.feeMappingId||feeOptions.period?.state!=='open'||feeOptions.actualOn!==options.actualOn)return null;try{const cents=quoteDollarsInput(feeAmount),source=options.channels.find(c=>c.channelId===channel),settled=feeOptions.channels.find(c=>c.channelId===channel);if(cents==='0'||BigInt(cents)>BigInt(distribution.grossCents)||!source||!settled||settled.versionId!==source.channelVersionId||settled.accountId!==source.accountId)return null;return{cents,netCents:(BigInt(distribution.grossCents)-BigInt(cents)).toString(),mappingId:feeOptions.feeMappingId,providerNamespace:settled.providerNamespace,accountId:settled.accountId};}catch{return null;}})();
  const feeReady=!!feeDetails&&!!feeProof&&!!feeReference.trim()&&!!feeNamespace.trim()&&!!feeConfirmation.trim();
  const resetFee=useCallback(()=>{feeGeneration.current++;setIncludeFee(false);setFeeAmount('');setFeeConfirmation('');setFeeReference('');setFeeNamespace('');setFeeProof(null);},[]);
  const tipRequested=tipAmount.trim()!=='';
  const tipBasis=tipOptions?.selected;
  const tipReady=!!tipBasis&&tipOptions.openPeriod&&tipOptions.fundsMappingId!==null
    &&tipOptions.fundsMappingId===options?.fundsMappingId
    &&tipBasis.jurisdiction===tipJurisdiction&&!!tipConfirmation.trim()&&!!distribution&&distribution.tipCents!=='0';
  const tipTax=tipBasis&&distribution&&distribution.tipCents!=='0'
    ?calculateInclusiveFinanceCharge(distribution.tipCents,'0',tipBasis.rate??'0'):null;

  const resetTip=useCallback(()=>{
    setTipAmount('');setTipJurisdiction('');setTipConfirmation('');setTipOptions(null);setTipMessage('');
  },[]);

  const clearPrivate=useCallback(()=>{
    setFundingMode('dedicated');setAllowCustody(false);setAllowPlainCustody(false);
    setDate('');setOptions(null);setChannel('');setAllocations({});setConfirmation('');
    setReceived('');setFundsMapping('');
    setAllowTips(false);resetTip();setAllowFees(false);setFeeOptions(null);resetFee();
    setReferenceId('');setNamespace('');setDistinctReason('');setRetireReason('');setReceipt(null);setLastCheck(null);
    setPending(false);setAbsent(false);setBusy(false);setCanWrite(false);setMessage('');setSignedOut(false);
  },[resetTip,resetFee]);
  const invalidateFee=useCallback(()=>{feeGeneration.current++;},[]);
  const suspend=useCallback(()=>{request.current?.abort();request.current=null;clearPrivate();},[clearPrivate]);
  useEffect(()=>{
    const hidden=()=>{if(document.visibilityState==='hidden')suspend();};
    document.addEventListener('visibilitychange',hidden);
    window.addEventListener('pagehide',suspend);
    return ()=>{
      request.current?.abort();invalidateFee();
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('pagehide',suspend);
    };
  },[businessId,customerId,invoiceId,suspend,invalidateFee]);

  async function run(action:(context:FinanceAccountContext,signal:AbortSignal)=>Promise<void>,failure:string,reviewingTip=false){
    if(request.current)return;
    const controller=new AbortController();
    const announce=reviewingTip?setTipMessage:setMessage;
    let accessDenied=false;
    request.current=controller;setBusy(true);announce(reviewingTip?'Checking saved tip settings…':'Checking saved payment details…');
    try{
      const context=await customerPayments.context(controller.signal);
      if(controller.signal.aborted)return;
      if(!context.directReceipts||context.businessId!==businessId){clearPrivate();setMessage('Payments are unavailable for this workspace.');return;}
      setSignedOut(false);
      setAllowCustody(context.custodyReceiptFees===true);setAllowPlainCustody(context.custodyReceipts===true);
      setCanWrite(context.writeState==='ready');
      await action(context,controller.signal);
    }catch(error){if(!controller.signal.aborted){
      if(error instanceof AuthenticationError&&error.kind==='denied'){
        accessDenied=true;clearPrivate();setSignedOut(true);setMessage('Sign in again to review payments.');
      }else announce(failure);
    }}
    finally{
      if(request.current===controller){
        request.current=null;setBusy(false);(reviewingTip&&!accessDenied?tipStatus:status).current?.focus();
      }
    }
  }

  function resolve(reason?:string,destination=fundingMode){
    void run(async(context,signal)=>{
      const original=readPendingDirectReceipt();
      setPending(original!==null);setAbsent(false);
      if(original){
        const matchesLocation='invoiceId' in original?original.invoiceId===invoiceId
          :invoiceId===undefined&&original.customerId===customerId;
        if(original.businessId!==businessId||original.binding!==context.binding||!matchesLocation){
          setMessage(('invoiceId' in original?'Open the original invoice':'Open the original customer')
            +' in the same sign-in to review the interrupted payment.');return;
        }
        const result=original.fundingMode==='custody_fee'||original.fundingMode==='custody'?(reason?await customerPayments.retireCustodyReceipt(context,original.reference,reason,signal):await customerPayments.lookupCustodyReceipt(context,original.reference,signal))
          :reason?await customerPayments.retireDirectReceipt(context,original.reference,reason,signal):await customerPayments.lookupDirectReceipt(context,original.reference,signal);
        if(signal.aborted)return;
        if(result.state==='committed'||result.state==='retired'){
          if(result.state==='committed'&&result.receipt.customerId!==customerId)throw Error();
          clearPendingDirectReceipt(original);setPending(false);setOptions(null);
          if(result.state==='committed'){
            setReceipt(result.receipt);setAllocations({});setConfirmation('');
            setReceived('');setFundsMapping('');resetFee();
            resetTip();
            setReferenceId('');setNamespace('');setDistinctReason('');
          }
          setMessage(result.state==='committed'?'The original payment was saved.':'The original attempt was closed.');
          setRetireReason('');
          return;
        }
        setAbsent(result.state==='absent'&&context.writeState==='ready');
        setMessage(result.state==='absent'?'No saved payment was found. Close this attempt before recording another.'
          :'Crest could not confirm the original payment.');
        return;
      }
      setOptions(null);setReceipt(null);
      let available:Awaited<ReturnType<typeof customerPayments.directReceiptOptions>>,feeContext:FeeOptions|null=null;
      if(destination==='custody_fee'){
        if(!context.custodyReceiptFees){setMessage('Custody settlements are unavailable. Reload payment details.');return;}
        const source=await customerPayments.custodyReceiptOptions(context,customerId,date||null,signal);if(signal.aborted)return;
        if(source.state==='absent'){setMessage('The saved customer is unavailable.');return;}
        available={state:'ready',actualOn:source.actualOn,channels:source.channels.map(row=>({channelId:row.channelId,channelVersionId:row.channelVersionId,version:row.version,accountId:row.accountId,label:row.label,kind:row.kind})),receivables:[...source.receivables],fundsMappingId:source.fundsMappingId};
        feeContext={schemaVersion:1,businessId,actualOn:source.actualOn,businessOn:source.businessOn,timeZone:source.timeZone,period:source.period,feeMappingId:source.feeMappingId,unattributedEmbeddedFees:source.unattributedEmbeddedFees,completeBooks:false,channels:source.channels.map(row=>({channelId:row.channelId,versionId:row.channelVersionId,version:row.version,accountId:row.accountId,label:row.label,kind:row.kind,accountCode:row.accountCode,maskedSuffix:row.maskedSuffix,providerNamespace:row.providerNamespace}))};
      }else if(destination==='custody'){if(!context.custodyReceipts){setMessage('Custody payments are unavailable. Reload payment details.');return;}available=await customerPayments.plainCustodyReceiptOptions(context,customerId,date||null,signal);}else available=await customerPayments.directReceiptOptions(context,customerId,date||null,signal);
      if(signal.aborted)return;
      if(available.state==='absent'){setMessage('The saved customer is unavailable.');return;}
      if(destination==='dedicated'&&context.embeddedReceiptFees)feeContext=await customerPayments.directReceiptFeeOptions(context,available.actualOn,signal);if(signal.aborted)return;setAllowFees(destination==='custody_fee'||destination==='dedicated'&&context.embeddedReceiptFees===true);setFeeOptions(feeContext);resetFee();if(destination==='custody_fee')setIncludeFee(true);
      setOptions(available);setDate(available.actualOn);setChannel(available.channels.length===1?available.channels[0]!.channelId:'');
      setAllocations({});setReceived('');setFundsMapping('');
      setAllowTips(context.directReceiptTips===true);resetTip();
      setMessage(!available.channels.length?'Set up a verified business money account to record payment.'
        :context.writeState!=='ready'?'Saved balances loaded. Payment posting is paused.'
        :!available.receivables.length?'This customer has no outstanding balances for that date.':'Saved balances loaded.');
    },'Crest could not verify the payment details. Try loading them again.');
  }

  async function identifyFee(file:File|undefined){const current=++feeGeneration.current;setFeeProof(null);if(!file)return;if(file.size<1||file.size>12*1024*1024){setMessage('Choose a fee notice or settlement file up to 12 MB.');return;}let bytes:Uint8Array|undefined;try{const buffer=await file.arrayBuffer();bytes=new Uint8Array(buffer);const digest=await crypto.subtle.digest('SHA-256',buffer);if(current===feeGeneration.current&&document.visibilityState!=='hidden')setFeeProof({reference:file.name.slice(0,200),sha256:Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')});}catch{if(current===feeGeneration.current)setMessage('The fee document could not be identified. Choose it again.');}finally{bytes?.fill(0);}}

  function reviewTip(){
    if(!options)return;
    void run(async(context,signal)=>{
      const result=await customerPayments.directReceiptTipOptions(context,customerId,options.actualOn,tipJurisdiction||null,signal);
      if(signal.aborted)return;
      if(result.state==='absent'){setTipOptions(null);setTipMessage('The saved customer is unavailable.');return;}
      setTipOptions(result);
      setTipMessage(!result.openPeriod?'Open the accounting period for the receipt date before recording a tip.'
        :!result.fundsMappingId?'Set up customer funds before recording a tip.'
        :result.fundsMappingId!==options.fundsMappingId?'The customer funds account changed. Reload saved balances before recording a tip.'
        :result.selected?'Approved tip tax loaded. Review the amount and customer confirmation.'
        :!result.jurisdictions.length?'No approved tip tax is available for this date.'
        :tipJurisdiction?'The saved tip settings for this jurisdiction need review.'
        :'Choose an approved tip jurisdiction and review its tax.');
    },'Crest could not verify tip tax. Review the saved payment details and try again.',true);
  }

  function record(form:FormData){
    const selected=options?.channels.find(row=>row.channelId===channel);
    if(!selected||!options||!confirmation.trim()){setMessage('Choose a destination and describe how you verified the receipt.');return;}
    if(!distribution||distribution.grossCents==='0'){
      setMessage(excessAvailable?'Enter a positive receipt total and keep each application within its saved balance and the amount received.'
        :'Enter a positive dollar amount within the saved balance for each invoice you are paying.');return;
    }
    const maxInvoices=180-Number(tipRequested)-Number(remainder);
    if(Object.keys(distribution.applications).length>maxInvoices){
      setMessage('Apply this payment to at most '+maxInvoices+' balances.');return;
    }
    if(includeFee&&!feeReady){setMessage('Review the withheld fee, its provider references, confirmation and settlement document. The fee cannot exceed the customer payment.');return;}
    if(tipRequested&&!tipReady){setMessage('Review tip tax and confirm that the customer designated the tip.');return;}
    if(remainder&&(!options.fundsMappingId||fundsMapping!==options.fundsMappingId)){
      setMessage('Choose how to hold the remaining amount before recording the payment.');return;
    }
    const paymentId=crypto.randomUUID();
    let identity:ReturnType<typeof checkFromForm>|null=null;
    if(selectedCheck){
      try{identity=checkFromForm(form,paymentId,options.actualOn);}
      catch{setMessage('Review the name, bank, number, evidence and date. A postdated check cannot settle an invoice today.');return;}
    }
    if(!physical&&!!referenceId.trim()!==!!namespace.trim()){setMessage('Enter both the provider ID and its namespace, or leave both blank.');return;}
    void run(async(context,signal)=>{
      if(context.writeState!=='ready'||!context.recoveryEpoch||readPendingDirectReceipt()){
        setMessage('Payments are paused or an original payment needs review.');return;
      }
      if(remainder&&!context.excessReceipts){setMessage('Customer funds posting is unavailable. Reload payment details.');return;}
      if(fundingMode==='custody'&&!context.custodyReceipts){setMessage('Custody posting is unavailable. Reload payment details.');return;}
      if(fundingMode==='custody_fee'&&(!context.custodyReceiptFees||!includeFee)){setMessage('Review the withheld fee for this custody settlement.');return;}
      if(includeFee&&(!(fundingMode==='custody_fee'?context.custodyReceiptFees:context.embeddedReceiptFees)||!feeReady)){setMessage('Fee posting is unavailable. Reload payment details.');return;}
      if(tipRequested&&(!context.directReceiptTips||!tipReady)){setMessage('Tip posting is unavailable. Reload payment details.');return;}
      const input=parseDirectReceiptInput({
        reference:{operationId:crypto.randomUUID(),recoveryEpoch:context.recoveryEpoch,paymentId},
        customerId,channelId:selected.channelId,channelVersion:selected.version,actualOn:options.actualOn,grossCents:distribution.grossCents,
        confirmation:confirmation.trim(),distinctReason:distinctReason.trim()||null,
        externalIdentity:!physical&&referenceId.trim()?{namespace:namespace.trim(),id:referenceId.trim(),rawReference:referenceId.trim()}:identity,
        applications:distribution.applications,
        ...(tipRequested&&tipBasis?{fundsMappingId:tipOptions.fundsMappingId,tip:{
          tipRealizationId:crypto.randomUUID(),cents:distribution.tipCents,jurisdiction:tipBasis.jurisdiction,taxProfileId:tipBasis.taxProfileId,
          revenueMappingId:tipBasis.revenueMappingId,taxMappingId:tipBasis.taxMappingId,confirmation:tipConfirmation.trim(),
        }}:remainder?{fundsMappingId:fundsMapping}:{}),
      });
      const feeInput=includeFee&&feeDetails&&feeProof?parseDirectReceiptFeeSave({receipt:input,embeddedFee:{cents:feeDetails.cents,netCents:feeDetails.netCents,mappingId:feeDetails.mappingId,confirmation:feeConfirmation.trim()},feeIdentity:{operationId:crypto.randomUUID(),componentId:crypto.randomUUID(),economicFee:{businessId,providerNamespace:feeDetails.providerNamespace,externalAccountId:feeDetails.accountId,namespace:feeNamespace.trim(),id:feeReference.trim(),normalizationRule:'exact_case_v1'},feeEvidence:feeProof,reason:feeConfirmation.trim()}},businessId):null;
      const original=retainPendingDirectReceipt(context,invoiceId?{invoiceId}:{customerId},input.reference,fundingMode==='dedicated'?undefined:fundingMode);
      setPending(true);
      const result=feeInput?(fundingMode==='custody_fee'?await customerPayments.recordCustodyReceiptWithFee(context,feeInput,signal):await customerPayments.recordDirectReceiptWithFee(context,feeInput,signal)):fundingMode==='custody'?await customerPayments.recordCustodyReceipt(context,input,signal):await customerPayments.recordDirectReceipt(context,input,signal);
      if(signal.aborted)return;
      if(result.state==='refused'){
        clearPendingDirectReceipt(original);setPending(false);
        setMessage(failureText[result.reason]??'The payment was refused. Review the saved details.');
        return;
      }
      if(result.state!=='committed')throw Error();
      clearPendingDirectReceipt(original);setPending(false);setOptions(null);setReceipt(result.receipt);setLastCheck(selectedCheck?paymentId:null);
      setAllocations({});setConfirmation('');setReferenceId('');setNamespace('');setDistinctReason('');
      setReceived('');setFundsMapping('');
      resetTip();resetFee();
      setMessage('Payment recorded.');
    },'The payment outcome could not be confirmed. Check the original attempt before recording another.');
  }

  return <details className={'direct-receipt '+feeStyles.payment} onToggle={event=>{if(!event.currentTarget.open)suspend();}}>
    <summary>{receiptLabel}</summary>
    <section aria-label={receiptLabel} aria-busy={busy}>
      {(allowCustody||allowPlainCustody)&&<label>Payment destination<select value={fundingMode} disabled={busy||pending} onChange={event=>{const destination=event.target.value as 'dedicated'|'custody_fee'|'custody';setFundingMode(destination);setOptions(null);setReceipt(null);setChannel('');resetFee();resetTip();resolve(undefined,destination);}}><option value="dedicated">Verified business account</option>{allowPlainCustody&&<option value="custody">Business funds held by you · cash or no fee</option>}{allowCustody&&<option value="custody_fee">Business funds held by you · provider fee</option>}</select></label>}
      {fundingMode!=='dedicated'&&<p className="field-help">Record only Crest’s business funds. Your personal account balance is never imported.</p>}
      <p className="field-help">{fundingMode!=='dedicated'?'Record business funds held in your verified personal-channel custody account.':allowFees?'Record the full customer payment. Show any withheld provider fee separately from the actual deposit.':'Record money already received into a verified business account.'}</p>
      <label>Date received<input type="date" value={date} disabled={busy||pending}
        onChange={event=>{setDate(event.target.value);setOptions(null);setReceipt(null);setReceived('');setFundsMapping('');resetTip();setAllowFees(false);setFeeOptions(null);resetFee();}}/></label>
      <button type="button" className="secondary" disabled={busy} onClick={()=>resolve()}>
        {pending?'Check original payment':'Load saved balances'}
      </button>
      <p ref={status} role="status" tabIndex={-1}>{message}</p>
      {signedOut&&<nav className="actions" aria-label="Payment access recovery"><SignInLink className="primary-action" returnTo="customers">Sign in again</SignInLink><a className="record-return-link" href="/save-review">Review interrupted saves</a></nav>}
      {pending&&absent&&<form onSubmit={event=>{event.preventDefault();if(retireReason.trim())resolve(retireReason.trim());}}>
        <label>Reason for closing the attempt<input required maxLength={1000} value={retireReason}
          onChange={event=>setRetireReason(event.target.value)} disabled={busy}/></label>
        <button type="submit" className="secondary" disabled={busy}>Close original attempt</button>
      </form>}
      {canWrite&&options&&options.channels.length>0&&(options.receivables.length>0||!!options.fundsMappingId)&&!pending&&<form onSubmit={event=>{event.preventDefault();record(new FormData(event.currentTarget));}}>
        <label>{includeFee?'Settlement account':'Money received in'}<select aria-label={includeFee?'Settlement account':'Money received in'} required value={channel} onChange={event=>{setChannel(event.target.value);setReferenceId('');setNamespace('');resetFee();if(fundingMode==='custody_fee')setIncludeFee(true);}} disabled={busy}>
          <option value="">Choose an account</option>
          {options.channels.map(row=><option key={row.channelId} value={row.channelId}>{row.label}</option>)}
        </select></label>
        {excessAvailable&&<div>
          <label>{includeFee?'Customer paid':'Total received'} {options.receivables.length>0&&'(optional)'}<input inputMode="decimal" maxLength={22} value={received}
            required={options.receivables.length===0} disabled={busy} onChange={event=>setReceived(event.target.value)} placeholder="0.00"/></label>
          {options.receivables.length>0&&<p className="field-help">{allowTips?'Leave blank to use the invoice and tip amounts entered below.'
            :'Leave blank to use the total applied to balances.'}</p>}
        </div>}
        {selectedCheck&&<CheckReceipt on={options.actualOn} busy={busy}/>}
      {!physical&&allowFees&&<div className="direct-receipt-options">
          <label className={feeStyles.toggle}><input type="checkbox" checked={includeFee} disabled={busy||fundingMode==='custody_fee'} onChange={event=>{if(!event.target.checked)resetFee();else setIncludeFee(true);}}/>A provider withheld a fee</label>
          {includeFee&&<fieldset><legend>Withheld provider fee</legend><p className="field-help">Keep the full customer payment above. The fee reduces the account deposit and is recorded separately as a business cost.</p>
            <label>Provider fee ($)<input inputMode="decimal" required maxLength={22} value={feeAmount} disabled={busy} onChange={event=>setFeeAmount(event.target.value)} placeholder="0.00"/></label>
            {feeDetails&&<p className={feeStyles.breakdown}><strong>{quoteMoney(distribution!.grossCents)}</strong> customer payment · <strong>{quoteMoney(feeDetails.cents)}</strong> fee · <strong>{quoteMoney(feeDetails.netCents)}</strong> received in the account.{feeDetails.netCents==='0'?' No bank movement will be created.':''}</p>}
            <label>Fee reference<input required maxLength={200} value={feeReference} disabled={busy} autoCapitalize="none" spellCheck={false} onChange={event=>setFeeReference(event.target.value)}/></label>
            <label>Fee reference type<input required maxLength={80} pattern="[A-Za-z0-9][A-Za-z0-9_.-]*" value={feeNamespace} disabled={busy} autoCapitalize="none" spellCheck={false} onChange={event=>setFeeNamespace(event.target.value)}/></label><p className="field-help">Use the provider’s documented fee reference and type. Keep their spelling and case.</p>
            <label>How the provider confirmed the fee<textarea required rows={2} maxLength={1000} value={feeConfirmation} disabled={busy} onChange={event=>setFeeConfirmation(event.target.value)}/></label>
            <label>Fee notice or settlement file<input type="file" disabled={busy} onChange={event=>void identifyFee(event.target.files?.[0])}/></label><p className="field-help">The file stays on your device. Keep the original with your business records.</p>
            {feeProof&&<label>Fee document reference<input required maxLength={200} disabled={busy} value={feeProof.reference} onChange={event=>setFeeProof({...feeProof,reference:event.target.value})}/></label>}
          </fieldset>}
        </div>}
        {options.receivables.length>0&&<fieldset><legend>Apply the payment</legend>
          <p className="field-help">Leave an invoice blank to skip it.</p>
          {[...options.receivables].sort((a,b)=>Number(b.invoiceId===invoiceId)-Number(a.invoiceId===invoiceId)).map(row=>
            <label key={row.receivableId}>{directReceiptReceivableLabel(row)} · {quoteMoney(row.remainingCents)} due
              <input inputMode="decimal" maxLength={22} value={allocations[row.receivableId]??''} disabled={busy}
                onChange={event=>setAllocations({...allocations,[row.receivableId]:event.target.value})} placeholder="0.00"/>
            </label>)}
        </fieldset>}
        {allowTips&&<details className="direct-receipt-options">
          <summary>Include a customer tip</summary>
          <p className="field-help">Leave the tip amount blank if the customer did not designate a tip.</p>
          <label>Tip amount (USD, optional)<input inputMode="decimal" maxLength={22} value={tipAmount}
            disabled={busy} onChange={event=>setTipAmount(event.target.value)} placeholder="0.00"/></label>
          {tipRequested&&<>
            {tipOptions&&tipOptions.jurisdictions.length>0&&<label>Tip tax jurisdiction<select value={tipJurisdiction} disabled={busy}
              onChange={event=>{setTipJurisdiction(event.target.value);setTipMessage('');}}>
              <option value="">Choose an approved jurisdiction</option>
              {tipOptions.jurisdictions.map(item=><option key={item}>{item}</option>)}
            </select></label>}
            <button type="button" className="secondary" disabled={busy||!!tipOptions?.jurisdictions.length&&!tipJurisdiction}
              onClick={reviewTip}>{tipOptions?.jurisdictions.length?'Review tip tax':'Load tip jurisdictions'}</button>
            <p ref={tipStatus} role="status" tabIndex={-1}>{tipMessage}</p>
            {tipTax&&tipBasis?.jurisdiction===tipJurisdiction&&<p className="field-help">{quoteMoney(tipTax.netCents)} tip
              {' · '}{quoteMoney(tipTax.taxCents)} included tax</p>}
            <label>How the customer confirmed the tip<textarea rows={2} maxLength={1000} value={tipConfirmation}
              disabled={busy} onChange={event=>setTipConfirmation(event.target.value)}/></label>
          </>}
        </details>}
        {remainder&&distribution&&<div>
          <p className="field-help">{quoteMoney(distribution.appliedCents)} applied to balances.
            {distribution.tipCents!=='0'&&' '+quoteMoney(distribution.tipCents)+' designated as a tip.'}
            {' '}{quoteMoney(distribution.heldCents)} remaining.</p>
          {options.fundsMappingId?<label>Remaining amount<select required value={fundsMapping} disabled={busy}
            onChange={event=>setFundsMapping(event.target.value)}>
            <option value="">Choose how to record the remainder</option>
            <option value={options.fundsMappingId}>Hold as customer funds</option>
          </select></label>:<p className="field-help">Set up the customer funds account before recording a remainder.</p>}
        </div>}
        <label className="receipt-confirmation">How you verified the payment<textarea required rows={2} maxLength={1000} value={confirmation}
          onChange={event=>setConfirmation(event.target.value)} disabled={busy}/></label>
        <details className="direct-receipt-options">
          <summary>{physical?'Similar payment review':'Provider reference and duplicate review'}</summary>
          {!physical&&<><p className="field-help">Use the ID and namespace shown in the provider record.</p>
          <label>Provider transaction ID (optional)<input maxLength={200} value={referenceId}
            onChange={event=>setReferenceId(event.target.value)} disabled={busy}/></label>
          <label>Provider ID namespace (optional)<input maxLength={80} value={namespace}
            onChange={event=>setNamespace(event.target.value)} disabled={busy}/></label></>}
          {selectedCash&&<p className="field-help">Cash has no provider transaction ID. Describe how you counted and verified it above. Use the note below to distinguish similar payments.</p>}
          <label>Why this is a distinct payment (optional)<input maxLength={1000} value={distinctReason}
            onChange={event=>setDistinctReason(event.target.value)} disabled={busy}/></label>
        </details>
        <button type="submit" className="primary-action" disabled={busy||includeFee&&!feeReady||remainder&&!options.fundsMappingId||tipRequested&&!tipReady||
          !received.trim()&&!tipRequested&&!Object.values(allocations).some(amount=>amount.trim())}>Record payment</button>
      </form>}
      {receipt&&<div>
      {receipt.paymentId===lastCheck&&<p>Check in hand. Deposit and statement matching are still due. <a href="/settings/accounts/checks">View checks</a></p>}
        <p><strong>{quoteMoney(receipt.grossCents)}</strong> {savedFee?'paid by the customer':'received'} on {receipt.actualOn}.</p>
        {savedFee&&<p>{quoteMoney(savedFee.cents)} provider fee · <strong>{quoteMoney(savedFee.netCents)}</strong> {'custody' in receipt?'recorded as business funds held by you.':'received in the account.'}{savedFee.netCents==='0'?('custody' in receipt?' No custody movement was created.':' No bank movement was created.'):''}</p>}
        {heldFunds&&<p><strong>{quoteMoney(heldFunds.cents)}</strong> held as customer funds.</p>}
        {savedTip&&<p><strong>{quoteMoney(savedTip.inclusiveCents)}</strong> recorded as a confirmed tip
          {' · '}{quoteMoney(savedTip.taxCents)} included tax.</p>}
        <button type="button" className="secondary" onClick={()=>downloadFinanceHistory('crest-payment.csv',savedFee?[
          ['Payment ID','Received on','Customer paid cents','Account received cents','Provider fee cents','Component','Source ID','Component cents'],
          ...receipt.applications.map(row=>[receipt.paymentId,receipt.actualOn,receipt.grossCents,savedFee.netCents,savedFee.cents,'Invoice',row.receivableId,row.cents]),
          ...(heldFunds?[[receipt.paymentId,receipt.actualOn,receipt.grossCents,savedFee.netCents,savedFee.cents,'Customer funds',heldFunds.lotId,heldFunds.cents]]:[]),
          ...(savedTip?[[receipt.paymentId,receipt.actualOn,receipt.grossCents,savedFee.netCents,savedFee.cents,'Tip',savedTip.tipRealizationId,savedTip.inclusiveCents]]:[]),
          [receipt.paymentId,receipt.actualOn,receipt.grossCents,savedFee.netCents,savedFee.cents,'Provider fee expense',receipt.eventId,savedFee.cents],
        ]:savedTip?[
          ['Payment ID','Received on','Total cents','Component','Source ID','Component cents','Tip net cents','Tip tax cents','Tip jurisdiction'],
          ...receipt.applications.map(row=>[receipt.paymentId,receipt.actualOn,receipt.grossCents,'Invoice',row.receivableId,row.cents,'','','']),
          ...(heldFunds?[[receipt.paymentId,receipt.actualOn,receipt.grossCents,'Customer funds',heldFunds.lotId,heldFunds.cents,'','','']]:[]),
          [receipt.paymentId,receipt.actualOn,receipt.grossCents,'Tip',savedTip.tipRealizationId,savedTip.inclusiveCents,
            savedTip.netCents,savedTip.taxCents,savedTip.jurisdiction],
        ]:heldFunds?[
          ['Payment ID','Received on','Total cents','Receivable ID','Applied cents','Held funds lot ID','Held funding partition ID','Held funds mapping ID','Held cents'],
          ...receipt.applications.map(row=>[receipt.paymentId,receipt.actualOn,receipt.grossCents,row.receivableId,row.cents,'','','','']),
          [receipt.paymentId,receipt.actualOn,receipt.grossCents,'','',heldFunds.lotId,heldFunds.fundingPartitionId,
            heldFunds.mappingId,heldFunds.cents],
        ]:[
          ['Payment ID','Received on','Total cents','Receivable ID','Applied cents'],
          ...receipt.applications.map(row=>[receipt.paymentId,receipt.actualOn,receipt.grossCents,row.receivableId,row.cents]),
        ])}>Download payment (CSV)</button>
      </div>}
    </section>
  </details>;
}
