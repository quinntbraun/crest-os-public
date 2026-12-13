import type {parsePeriodCloseBalanceControls} from './period-close-balance-contract.ts';
import type {parsePeriodClosePhysicalCountHistory} from './period-close-saved-count-contract.ts';
type Inventory=ReturnType<typeof parsePeriodCloseBalanceControls>;
type History=ReturnType<typeof parsePeriodClosePhysicalCountHistory>;
// Export only explicitly loaded history. Complete source/export/restore adoption
// is separate; this is not a complete-business or complete-history certificate.
export function periodCloseCountHistoryCsvRows(inventory:Inventory,history:History){
 if(history.businessId!==inventory.businessId||history.periodId!==inventory.periodId||history.periodGeneration!==inventory.generation||history.sourceSha256!==inventory.sourceSha256)throw Error('PERIOD_CLOSE_HISTORY_EXPORT_REVIEW_REQUIRED');
 const account=inventory.rows.find(row=>row.accountId===history.accountId);if(!account)throw Error('PERIOD_CLOSE_HISTORY_EXPORT_REVIEW_REQUIRED');
 const header=['Record type','Business reference','Period reference','Period start','Period end','Time zone','Account reference','Account code','Current account name','Count reference','Revision','Count as of','Counted at UTC','Recorded at UTC','Recorded by reference','Book cents','Count cents','Difference cents','Review status','Matches current sources','Review note','Evidence reference','Evidence SHA-256','Operation reference','Original recovery epoch','Item reference','Item type','Location','Check namespace','Check reference','Payer','Received on','Dated on','Item cents','Item evidence reference','Item evidence SHA-256'];
 const rows:(string|bigint)[][]=[header];
 for(const count of history.rows){
  const r=count.receipt;if(r.accountId!==account.accountId||r.businessId!==inventory.businessId||r.periodId!==inventory.periodId)throw Error('PERIOD_CLOSE_HISTORY_EXPORT_REVIEW_REQUIRED');
  const base=[inventory.businessId,inventory.periodId,inventory.startsOn,inventory.throughOn,inventory.timeZone,account.accountId,account.code,account.name,r.countId,r.revision,r.asOfOn,count.observedAt,count.recordedAt,count.recordedBy,BigInt(r.bookCents),BigInt(r.countedCents),BigInt(r.differenceCents),r.reviewState,count.sourceCurrent?'yes':'no',count.reason,count.evidence.reference,count.evidence.sha256,r.operationId,r.recoveryEpoch];
  rows.push(['count',...base,...Array<string>(11).fill('')]);
  if(count.detail.kind==='cash_count')for(const item of count.detail.locations)rows.push(['item',...base,item.itemId,'cash_location',item.location,'','','','','',BigInt(item.amountCents),count.evidence.reference,count.evidence.sha256]);
  else for(const item of count.detail.checks)rows.push(['item',...base,item.itemId,'check','',item.sourceNamespace,item.externalId,item.payer,item.receivedOn,item.datedOn,BigInt(item.amountCents),item.evidence.reference,item.evidence.sha256]);
 }
 return Object.freeze(rows.map(row=>Object.freeze(row)));
}
