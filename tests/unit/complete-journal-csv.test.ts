import {expect,it,vi} from 'vitest';
import {completeJournalCsv as collect} from '../../src/client/complete-journal-csv';
import {prepareReportCsv} from '../../src/client/report-csv';
import type {financeAccounts} from '../../src/client/finance-accounts';
import {id} from '../support/unclassified-money-fixture';
type Journal=Awaited<ReturnType<typeof financeAccounts.readOpeningJournal>>;
const businessId=id(),accountId=id(),throughOn='2026-11-30',sourceSha256='a'.repeat(64),expected={businessId,throughOn,sourceSha256,accountId:null};
const line=()=>({lineId:id(),eventId:id(),operationId:id(),effectiveOn:'2026-11-01',accountId,code:'1000',name:'Synthetic bank',debitCents:'41',creditCents:'0',runningBalanceCents:'41',commitSequence:'1',template:'P14',source:{kind:'supplier_payable',id:id()},references:[]});
function page(rows:ReturnType<typeof line>[],hasMore=false):Journal{return {schemaVersion:18,businessId,throughOn,observedAt:'2026-12-07T12:00:00.000000Z',timeZone:'UTC',rows,hasMore,nextAfterLineId:hasMore?rows.at(-1)!.lineId:null,sourceSha256} as unknown as Journal;}
it('collects every source-pinned page once and seals an explicitly complete selected journal',async()=>{
 const a=line(),b=line(),read=vi.fn<Parameters<typeof collect>[1]>().mockResolvedValueOnce(page([a],true)).mockResolvedValueOnce(page([b]));const signal=AbortSignal.timeout(1000),report=await collect(expected,read,signal),sealed=await prepareReportCsv(report,signal),text=new TextDecoder().decode(sealed.bytes);
 expect(read).toHaveBeenNthCalledWith(1,null,null,signal);expect(read).toHaveBeenNthCalledWith(2,a.lineId,sourceSha256,signal);expect(report.rows.filter(row=>row[7]===a.lineId)).toHaveLength(1);expect(report.rows.filter(row=>row[7]===b.lineId)).toHaveLength(1);expect(text).toContain('All journal lines for this selection; source-pinned pages');expect(text).toContain('"More pages","false"');expect(text).toContain('"Reconciliation verified","false"');expect(report.scope.filename).toBe('crest-journal-all-2026-11-30.csv');
});
it('refuses a changed source halfway through instead of returning accumulated rows',async()=>{const read=vi.fn<Parameters<typeof collect>[1]>().mockResolvedValueOnce(page([line()],true)).mockResolvedValueOnce({...page([line()]),sourceSha256:'b'.repeat(64)});await expect(collect(expected,read,AbortSignal.timeout(1000))).rejects.toThrow('COMPLETE_JOURNAL_SNAPSHOT_CHANGED');});
it('seals the first page before another asynchronous read can mutate it',async()=>{
 const original=page([line()],true),observedAt=original.observedAt,read=vi.fn<Parameters<typeof collect>[1]>().mockResolvedValueOnce(original).mockImplementationOnce(async()=>{original.observedAt='2026-12-07T13:00:00.000000Z';original.rows[0]!.debitCents='999';return page([line()]);});
 const result=await collect(expected,read,AbortSignal.timeout(1000));expect(result.scope.observedAt).toBe(observedAt);expect(result.rows.some(row=>row[4]==='999')).toBe(false);
});
it('refuses duplicate lines and a broken continuation rather than claiming completeness',async()=>{
 const row=line(),read=vi.fn<Parameters<typeof collect>[1]>().mockResolvedValueOnce(page([row],true)).mockResolvedValueOnce(page([row]));await expect(collect(expected,read,AbortSignal.timeout(1000))).rejects.toThrow('COMPLETE_JOURNAL_DUPLICATE_LINE');await expect(collect(expected,async()=>({...page([line()],true),nextAfterLineId:id()}),AbortSignal.timeout(1000))).rejects.toThrow('COMPLETE_JOURNAL_CURSOR_REQUIRED');
});
it('refuses foreign accounts and businesses even when a read adapter returns them',async()=>{await expect(collect({...expected,accountId:id()},async()=>page([line()]),AbortSignal.timeout(1000))).rejects.toThrow('COMPLETE_JOURNAL_ACCOUNT_REQUIRED');await expect(collect(expected,async()=>({...page([]),businessId:id()}),AbortSignal.timeout(1000))).rejects.toThrow('COMPLETE_JOURNAL_SNAPSHOT_CHANGED');});
it('stops an aborted download before another page and propagates a lost reply without retry',async()=>{
 const controller=new AbortController(),read=vi.fn(async()=>{controller.abort();return page([line()],true);});await expect(collect(expected,read,controller.signal)).rejects.toThrow();expect(read).toHaveBeenCalledOnce();const lost=vi.fn(async()=>{throw Error('SYNTHETIC_LOST_REPLY');});await expect(collect(expected,lost,AbortSignal.timeout(1000))).rejects.toThrow('SYNTHETIC_LOST_REPLY');expect(lost).toHaveBeenCalledOnce();
});
it('refuses an oversized export and retains an empty selection without inventing transactions',async()=>{await expect(collect(expected,async()=>page([{...line(),name:'x'.repeat(16777216)}]),AbortSignal.timeout(1000))).rejects.toThrow('COMPLETE_JOURNAL_EXPORT_TOO_LARGE');const report=await collect(expected,async()=>page([]),AbortSignal.timeout(1000));expect(report.rows.filter(row=>row[0]==='Date')).toHaveLength(1);expect(report.rows).toContainEqual(['Account filter','All accounts']);});
