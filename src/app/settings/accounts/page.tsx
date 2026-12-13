import {FinanceAccountsScreen} from './screen';
import {FinancePendingNotice} from '../../finance-pending-notice';

export const dynamic='force-dynamic';
export const runtime='nodejs';

export default function FinanceAccountsPage(){
 return <main className="customers services-workspace accounting-page">
  <header className="workflow-heading">
   <a href="/settings">Business settings</a>
   <h1>Accounting</h1>
   <p>Review posted balances, customer funds, and outstanding invoices.</p>
   <a href="/reports">Operating reports and mileage</a>
  </header>
  <details><summary>Review interrupted accounting saves</summary><FinancePendingNotice/></details>
  <FinanceAccountsScreen/>
 </main>;
}
