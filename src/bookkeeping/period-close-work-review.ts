import type {parsePeriodCloseWorkflowInventory} from './period-close-workflow-contract.ts';
type Inventory=ReturnType<typeof parsePeriodCloseWorkflowInventory>;
// Drafts reserve work; they are not additional earned or billed amounts.
export function periodCloseWorkTotals(work:Inventory){return Object.freeze({pendingDraftCount:work.pendingDrafts.length,unbilledItemCount:work.unbilledWork.length,unbilledCents:work.unbilledWork.reduce((sum,row)=>sum+BigInt(row.completedCents),0n).toString(),invoicedLaterCount:work.unbilledWork.filter(row=>row.laterInvoiceId!==null).length});}
export function periodCloseWorkCsvRows(work:Inventory){
 return [['Period ID','Through date','Period generation','Source SHA256','Kind','Source ID','Job ID','Customer ID','Completed on','Unbilled completed cents','Description','Draft ID','Draft revision','Later invoice ID','Later issued on'],
 ...work.unbilledWork.map(row=>[work.periodId,work.throughOn,work.generation,work.sourceSha256,'unbilled_work',row.outcomeId,row.jobId,row.customerId,row.completedOn,row.completedCents,row.description,row.pendingDraftIds.join(';'),'',''+(row.laterInvoiceId??''),row.laterIssuedOn??'']),
 ...work.pendingDrafts.map(row=>[work.periodId,work.throughOn,work.generation,work.sourceSha256,'pending_draft',row.draftRevisionId,row.jobId,row.customerId,'','','',row.draftId,row.revision,'',''])];
}
