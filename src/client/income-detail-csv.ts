import {incomeSections} from '../bookkeeping/recorded-income-statement';
import type {financeAccounts} from './finance-accounts';
import type {ReportCsv} from './report-csv';
import {reportPeriod} from './report-pdf-model';

type Report=Awaited<ReturnType<typeof financeAccounts.readRecordedIncomeStatement>>;

// Both views select the same posted snapshot as the income statement. Expense
// presentation reverses the income contribution sign, not the source journal.
export function incomeDetailCsv(report:Report,kind:'revenue'|'expenses',coverage:string,basis:string):ReportCsv{
 const selected=Object.entries(incomeSections).filter(([section])=>kind==='expenses'?section==='expense':section!=='expense');
 const amount=(cents:bigint)=>kind==='expenses'?-cents:cents;
 const rows:ReportCsv['rows'][number][]=[
  ['From','Through','Currency','Timezone','Observed UTC','Report version','Coverage start','Basis','Coverage'],
  [report.fromOn,report.throughOn,report.currency,report.timeZone,report.observedAt,String(report.schemaVersion),report.coverageStart??'',basis,coverage],[],
  ['Section','Account ID','Account code','Account','Status','Posted debit cents','Posted credit cents','Net income contribution cents','Report amount cents'],
 ];
 let total=0n;
 for(const [section,label]of selected){
  let subtotal=0n;
  for(const row of report.rows.filter(row=>row.section===section)){
   const contribution=BigInt(row.incomeCents);subtotal+=contribution;
   rows.push([label,row.accountId,row.code,row.name,row.active?'Active':'Archived',BigInt(row.debitCents),BigInt(row.creditCents),contribution,amount(contribution)]);
  }
  total+=subtotal;rows.push([label,'','','Subtotal','','','',subtotal,amount(subtotal)]);
 }
 rows.push(['','','',kind==='expenses'?'Total recorded expenses':'Total revenue and other income','','','',total,amount(total)]);
 return {scope:{businessId:report.businessId,kind,period:reportPeriod(report.fromOn,report.throughOn),observedAt:report.observedAt,timeZone:report.timeZone,filename:'crest-'+kind+'-'+report.fromOn+'-to-'+report.throughOn+'.csv',units:'USD'},rows};
}
