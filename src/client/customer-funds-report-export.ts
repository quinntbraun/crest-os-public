import type {parseCustomerFundsReport} from '../bookkeeping/customer-funds-report-contract.ts';
type Report=ReturnType<typeof parseCustomerFundsReport>;
export function customerFundsReportCsvRows(report:Report):string[][]{
 return [['As of','Total held (cents)','Total entries','Entries included'],
  [report.throughOn,report.totalCents,report.lotCount,String(report.rows.length)],
  ...(report.includesOpening?[
   ['Time zone','Checked at','Coverage'],[report.timeZone,report.observedAt,'Recorded customer funds including opening deposits; refund-only amounts shown separately in the ledger'],
   ['Detail coverage',report.truncated?'First 100 entries by date; total includes all held funds':'All held entries in this report'],
  ]:[]),
  [],['Lot ID','Funding origin ID','Customer ID','Customer','Held since','Held (cents)',
   ...(report.includesOpening?['Opening cutover ID','Opening item ID','Opening reference','Opened on','Documented refund limit (cents)']:[])],
  ...report.rows.map(row=>[row.lotId,row.originId,row.customerId,row.customerName,row.heldOn,row.heldCents,
   ...(report.includesOpening?[row.opening?.cutoverId??'',row.opening?.itemId??'',row.opening?.reference??'',row.opening?.openedOn??'',row.opening?.refundableCents??'']:[])]),
 ];
}
