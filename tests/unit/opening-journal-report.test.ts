import {expect,it} from 'vitest';
import {parseFictionalJournalV17} from '../../src/bookkeeping/opening-journal-report-contract';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const templates=[...Array.from({length:12},(_,index)=>'P'+String(index+1).padStart(2,'0')),'P14','P15','P27'];
const common={eventId:id(2),entryId:id(3),effectiveOn:'2026-06-01',eventSequence:'1',entrySequence:'1',accountId:id(4),
 code:'1000',name:'Business checking',creditCents:'0',operationId:id(5)};
const opening={...common,lineId:id(6),commitSequence:'2',template:'P27',purpose:'opening_bank',debitCents:'10000',runningBalanceCents:'10000',
 source:{kind:'opening_cutover',id:id(7),componentId:id(8),componentKind:'bank',sourceId:id(9),sourceItemId:null,sourceVersion:'1',sourceSha256:'a'.repeat(64)},
 references:[{kind:'opening_component',id:id(8)},{kind:'opening_cutover',id:id(7)},{kind:'opening_source',id:id(9)}]};
const ordinary={...common,lineId:id(10),eventId:id(11),entryId:id(12),operationId:id(13),commitSequence:'1',template:'P03',purpose:'receipt_money',debitCents:'100',runningBalanceCents:'10100',
 source:{kind:'payment',id:id(14)},references:[{kind:'money_movement',id:id(15)},{kind:'payment',id:id(14)}]};
const report={schemaVersion:17,businessId:id(1),currency:'USD',throughOn:'2026-06-02',observedAt:'2026-06-02T12:00:00.000000Z',
 timeZone:'UTC',coverageStart:'2026-06-01',postedEventCount:'2',coverage:{complete:false,openingBalancesIncluded:true,reconciliationVerified:false,templates},
 controls:{ledgerBalanced:true,receivablesTie:true,moneyMovementsTie:true,customerFundsTie:true,taxPayableTie:true,supplierPayablesTie:true,openingSourcesTie:true},
 refundDue:{count:'0',totalCents:'0',rows:[]},rows:[opening,ordinary],hasMore:false,nextAfterLineId:null,sourceSha256:'b'.repeat(64)};
const parse=(value:unknown,after:string|null=null,hash:string|null=null)=>parseFictionalJournalV17(value,id(1),'2026-06-02',null,after,hash);
it('orders original opening stock before an earlier-recorded same-day transaction without changing sequences',()=>{
 expect(parse(report)).toMatchObject({schemaVersion:17,rows:[opening,ordinary],sourceSha256:'b'.repeat(64)});
 expect(()=>parse({...report,rows:[ordinary,opening]})).toThrow();
});
it('refuses fake source identity, nonmatching component metadata, unknown references and incorrect running cents',()=>{
 for(const row of [{...opening,source:{...opening.source,componentKind:'bank',sourceItemId:id(20)}},
  {...opening,source:{...opening.source,kind:'payment'}},{...opening,purpose:'opening_wallet'},
  {...opening,references:[...opening.references,{kind:'unknown',id:id(20)}]},
  {...opening,runningBalanceCents:'9999'},{...opening,source:{...opening.source,sourceSha256:'bad'}}]){
  expect(()=>parse({...report,rows:[row,ordinary]})).toThrow();
 }
 expect(()=>parse({...report,rows:[opening,{...ordinary,lineId:opening.lineId}]})).toThrow();
 expect(()=>parse({...report,coverage:{...report.coverage,openingBalancesIncluded:false}})).toThrow();
});
it('binds continuation to an exact source snapshot and retains a page-local running balance check',()=>{
 const next={...report,rows:[ordinary]};expect(parse(next,opening.lineId,report.sourceSha256)).toMatchObject({rows:[ordinary]});
 expect(()=>parse(next,opening.lineId,'c'.repeat(64))).toThrow();expect(()=>parse(next,opening.lineId,null)).toThrow();
 expect(()=>parse({...report,hasMore:true,nextAfterLineId:ordinary.lineId})).toThrow();
});
