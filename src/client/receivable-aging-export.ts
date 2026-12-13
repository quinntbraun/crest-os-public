import {receivableAgingBuckets} from '../bookkeeping/receivable-aging-contract.ts';
import type {parseReceivableAging} from '../bookkeeping/receivable-aging-contract.ts';

type Report=ReturnType<typeof parseReceivableAging>;
const labels={current:'Current',days1To30:'1–30 days',days31To60:'31–60 days',days61To90:'61–90 days',days91Plus:'91+ days'};

export function receivableAgingCsvRows(report:Report):string[][]{
 return [
  ['As of','Time zone','Currency','Snapshot checked','Coverage'],
  [report.throughOn,report.timeZone,'USD',report.observedAt,report.includesLegacy?'Posted invoices, opening balances and failed earlier payments':report.includesOpening?'Posted invoices and opening receivables; other legacy balances excluded':'Posted invoices only; opening receivables and legacy balances excluded'],
  ['Total outstanding (cents)',report.includesOpening?'Total balances':'Total invoices',report.includesOpening?'Listed balances':'Listed invoices','Detail coverage'],
  [report.totalCents,report.itemCount,String(report.rows.length),report.includesOpening
    ?report.truncated?'First 100 by due date; totals include all outstanding recorded receivables':'All outstanding recorded receivables in this report'
    :report.truncated?'First 100 by due date; totals include all outstanding posted invoices':'All outstanding posted invoices in this report'],
  [],['Age','Outstanding (cents)'],
  ...receivableAgingBuckets.map(key=>[labels[key],report.buckets[key]]),
  [],['Receivable ID','Invoice ID','Invoice','Customer ID','Customer','Issued','Due','Days overdue','Outstanding (cents)',
    ...(report.includesOpening?['Opening origin ID','Opening cutover ID','Opening reference','Opened on']:[]),
    ...(report.includesLegacy?['Failed payment ID','Original cutover ID','Original invoice','Failure date']:[])],
  ...report.rows.map(row=>[row.receivableId,row.invoiceId??'',row.invoiceNumber??'',row.customerId,row.customerName,row.issuedOn??'',row.dueOn,String(row.daysOverdue),row.outstandingCents,
    ...(report.includesOpening?[row.opening?.originId??'',row.opening?.cutoverId??'',row.opening?.reference??'',row.opening?.openedOn??'']:[]),
    ...(report.includesLegacy?[row.failure?.originId??'',row.failure?.cutoverId??'',row.failure?.reference??'',row.failure?.openedOn??'']:[])]),
 ];
}
