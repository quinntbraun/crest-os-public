import '../../src/app/globals.css';
import '../../src/app/workspace-design.css';
import {createRoot} from 'react-dom/client';
import {useEffect,useState} from 'react';
import {OpeningLedger} from '../../src/app/settings/accounts/opening-ledger';
import {RecordedIncomeStatement} from '../../src/app/settings/accounts/recorded-income-statement';
import {UnclassifiedMoney} from '../../src/app/settings/accounts/unclassified-money';
import {financeAccounts} from '../../src/client/finance-accounts';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
function Workspace(){
 const [context,setContext]=useState<FinanceAccountContext|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{const controller=new AbortController();void financeAccounts.context(controller.signal).then(value=>{if(!value.unclassifiedOutflows174)throw Error();setContext(value);}).catch(()=>{if(!controller.signal.aborted)setFailed(true);});return()=>controller.abort();},[]);
 return <main className="customers services-workspace accounting-page"><header className="workflow-heading"><h1>Accounting</h1><p>Review posted balances, customer funds, and outstanding invoices.</p></header>{context?<><UnclassifiedMoney context={context}/><OpeningLedger businessId={context.businessId} pdfAvailable={context.reportPdfDownloads===true} onAccessDenied={()=>setFailed(true)}/><RecordedIncomeStatement businessId={context.businessId} onAccessDenied={()=>setFailed(true)}/></>:<p role="status">{failed?'Accounting access unavailable.':'Checking accounting access…'}</p>}</main>;
}
createRoot(document.getElementById('review-root')!).render(<Workspace/>);
