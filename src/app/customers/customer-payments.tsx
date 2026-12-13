'use client';

import {useEffect,useState} from 'react';
import {customerPayments} from '../../client/finance-accounts';
import {DirectReceipt} from '../schedule/work/direct-receipt';
import {CollectionFailureRecredit} from './collection-failure-recredit';
import {GroupedPaymentRecredit} from './grouped-payment-recredit';
import {OpeningFundApplication} from './opening-fund-application';
import {ExcessReturn} from '../schedule/work/excess-return';

export function CustomerPayments({businessId,customerId}:{businessId:string;customerId:string}){
  const [payments,setPayments]=useState(false);
  const [recredits,setRecredits]=useState(false);
  const [groupedRecredits,setGroupedRecredits]=useState(false);
  const [fundApplications,setFundApplications]=useState(false);
  const [openingReturns,setOpeningReturns]=useState(false);
  const [access,setAccess]=useState<'loading'|'ready'|'unavailable'>('loading');

  useEffect(()=>{
    let controller:AbortController|undefined;
    function clear(){
      controller?.abort();
      controller=undefined;
      setPayments(false);
      setRecredits(false);
      setGroupedRecredits(false);
      setFundApplications(false);
      setOpeningReturns(false);
      setAccess('loading');
    }
    function inspect(){
      if(document.visibilityState!=='visible'){clear();return;}
      if(controller)return;
      controller=new AbortController();
      const {signal}=controller;
      void customerPayments.context(signal).then(context=>{
        if(signal.aborted)return;
        setPayments(context.businessId===businessId&&context.directReceiptTips===true);
        setRecredits(context.businessId===businessId&&context.collectionFailureRecredits===true);
        setGroupedRecredits(context.businessId===businessId&&context.collectionFailureGroupedRecredits===true);
        setFundApplications(context.businessId===businessId&&context.fundApplications===true);
        setOpeningReturns(context.businessId===businessId&&context.excessReturns===true&&context.openingFunds===true);
        setAccess(context.businessId===businessId?'ready':'unavailable');
      }).catch(()=>{if(!signal.aborted)setAccess('unavailable');});
    }
    function restore(event:PageTransitionEvent){if(event.persisted)inspect();}
    inspect();
    document.addEventListener('visibilitychange',inspect);
    window.addEventListener('pagehide',clear);
    window.addEventListener('pageshow',restore);
    return ()=>{
      controller?.abort();
      document.removeEventListener('visibilitychange',inspect);
      window.removeEventListener('pagehide',clear);
      window.removeEventListener('pageshow',restore);
    };
  },[businessId]);

  return <>
    {access==='loading'&&<p role="status">Checking payment access…</p>}
    {access==='unavailable'&&<p role="status">Customer payment access could not be verified.</p>}
    {access==='ready'&&!payments&&!recredits&&!groupedRecredits&&!fundApplications&&!openingReturns&&<p>No payment actions are available for this customer.</p>}
    {payments&&<DirectReceipt businessId={businessId} customerId={customerId}/>}
    {fundApplications&&<OpeningFundApplication key={businessId+customerId} businessId={businessId} customerId={customerId}/>}
    {openingReturns&&<ExcessReturn key={'opening-return'+businessId+customerId} businessId={businessId} customerId={customerId} opening/>}
    {groupedRecredits&&<GroupedPaymentRecredit businessId={businessId} customerId={customerId}/>}
    {recredits&&<CollectionFailureRecredit businessId={businessId} customerId={customerId} recoveryOnly={groupedRecredits}/>}
  </>;
}
