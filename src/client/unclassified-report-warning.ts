import {parseUnclassifiedSuspense} from '../bookkeeping/unclassified-report-shared.ts';
import {expenseDollars} from '../bookkeeping/expenses/expense-contract.ts';

export function unresolvedReportWarning(report:object):string{
 if(!('suspense' in report))return '';
 const suspense=parseUnclassifiedSuspense(report.suspense);
 const warnings:string[]=[];
 if(suspense.unresolvedOutflowCount!=='0'){
  const count=suspense.unresolvedOutflowCount;
  warnings.push(`${count} withdrawal${count==='1'?'':'s'} totaling $${expenseDollars(suspense.unresolvedOutflowCents)} still ${count==='1'?'needs':'need'} classification through this date. Reported expenses and income may change when these withdrawals are classified.`);
 }
 if('unresolvedInflowCount' in suspense && 'unresolvedInflowCents' in suspense && suspense.unresolvedInflowCount!=='0'){
  const count=suspense.unresolvedInflowCount;
  warnings.push(`${count} unidentified deposit${count==='1'?'':'s'} totaling $${expenseDollars(String(suspense.unresolvedInflowCents))} remain${count==='1'?'s':''} in clearing. Classification may change reported balances and income.`);
 }
 return warnings.join(' ');
}
