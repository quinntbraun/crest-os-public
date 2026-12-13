import {customerDate,customerUuid} from '../customer/customer-contract.ts';
import type {financeAccounts} from './finance-accounts';
import {openingJournalCsvRows} from './opening-ledger-export.ts';
import type {ReportCsv} from './report-csv';
type Journal=Awaited<ReturnType<typeof financeAccounts.readOpeningJournal>>;
type Read=(after:string|null,sourceSha256:string|null,signal:AbortSignal)=>Promise<Journal>;
export async function completeJournalCsv(expected:Readonly<{businessId:string;throughOn:string;accountId:string|null;sourceSha256:string}>,read:Read,signal:AbortSignal):Promise<ReportCsv>{
 if(!customerUuid(expected.businessId)||!customerDate(expected.throughOn)||expected.accountId!==null&&!customerUuid(expected.accountId)||!/^([a-f0-9]{64})$/.test(expected.sourceSha256))throw Error('COMPLETE_JOURNAL_SCOPE_REQUIRED');
 const scope={...expected},seen=new Set<string>(),cursors=new Set<string>();let first:Journal|null=null,after:string|null=null,bytes=0;
 const rows:string[][]=[];
 do{
  signal.throwIfAborted();const page=await read(after,after===null?null:scope.sourceSha256,signal);signal.throwIfAborted();
  if(page.businessId!==scope.businessId||page.throughOn!==scope.throughOn||page.sourceSha256!==scope.sourceSha256||first&&page.timeZone!==first.timeZone)throw Error('COMPLETE_JOURNAL_SNAPSHOT_CHANGED');
  if(scope.accountId!==null&&page.rows.some(row=>row.accountId!==scope.accountId))throw Error('COMPLETE_JOURNAL_ACCOUNT_REQUIRED');
  first??=structuredClone(page);
  for(const row of page.rows){if(seen.has(row.lineId))throw Error('COMPLETE_JOURNAL_DUPLICATE_LINE');seen.add(row.lineId);}
  const pageRows=openingJournalCsvRows(page).slice(6);bytes+=new TextEncoder().encode(JSON.stringify(pageRows)).byteLength;
  if(seen.size>99980||bytes>16777216)throw Error('COMPLETE_JOURNAL_EXPORT_TOO_LARGE');rows.push(...pageRows);
  if(!page.hasMore){if(page.nextAfterLineId!==null)throw Error('COMPLETE_JOURNAL_CURSOR_REQUIRED');break;}
  if(!page.rows.length||!page.nextAfterLineId||page.nextAfterLineId!==page.rows.at(-1)?.lineId||cursors.has(page.nextAfterLineId)||cursors.size>=1000)throw Error('COMPLETE_JOURNAL_CURSOR_REQUIRED');
  cursors.add(page.nextAfterLineId);after=page.nextAfterLineId;
 }while(after!==null);
 if(!first)throw Error('COMPLETE_JOURNAL_SOURCE_REQUIRED');
 const header=openingJournalCsvRows(first).slice(0,6);header[1]![4]='All journal lines for this selection; source-pinned pages';header[2]=['More pages','false'];
 return {scope:{businessId:scope.businessId,kind:'journal_page',period:'All journal lines through '+scope.throughOn+(scope.accountId?' · account '+scope.accountId:' · all accounts'),observedAt:first.observedAt,timeZone:first.timeZone,filename:'crest-journal-all-'+scope.throughOn+'.csv',units:'USD'},rows:[...header,['Account filter',scope.accountId??'All accounts'],['Reconciliation verified','false'],...rows]};
}
