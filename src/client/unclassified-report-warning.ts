import {parseUnclassifiedSuspense} from '../bookkeeping/unclassified-report-shared.ts';
import {expenseDollars} from '../bookkeeping/expenses/expense-contract.ts';

export function unresolvedReportWarning(report:object):string{
 if(!('suspense' in report))return '';
 const suspense=parseUnclassifiedSuspense(report.suspense);
 if(suspense.unresolvedOutflowCount==='0')return '';
 return `${suspense.unresolvedOutflowCount} withdrawal${suspense.unresolvedOutflowCount==='1'?'':'s'} totaling $${expenseDollars(suspense.unresolvedOutflowCents)} still ${suspense.unresolvedOutflowCount==='1'?'needs':'need'} classification through this date. Reported expenses and income may change when these withdrawals are classified.`;
}
