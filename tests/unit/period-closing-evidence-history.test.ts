import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {verifyPeriodClosingEvidenceHistory as verify} from '../../src/bookkeeping/period-closing-evidence-history';
import type {CurrentBusinessRows} from '../../src/security/current-business-source';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
const business='11111111-1111-4111-8111-111111111111',period='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',op='44444444-4444-4444-8444-444444444444',later='55555555-5555-4555-8555-555555555555',at='2026-11-01T00:00:00.000001Z',closedAt='2026-11-01T00:00:00.000002Z',sha='a'.repeat(64);
function fixture(){
 const tables:Record<string,Row[]>={'crest.expense_receipt_revisions':[],'crest.supplier_bill_originals':[],'crest.period_close_physical_counts':[],'crest.period_close_cash_count_locations':[],'crest.period_close_check_count_items':[]};
 const count:Row={id,period_id:period,account_id:id,revision:'1',operation_id:op,kind:'cash_count',source_sha256:sha,period_generation:'0',as_of_on:'2026-10-31',book_cents:'31',source_state:'matched',observed_at:at,recorded_at:at,recorded_by:business,reason:'Original count',evidence_reference:'Original evidence',evidence_sha256:sha};tables['crest.period_close_physical_counts']!.push(count);
 const receipt={schemaVersion:1,operationId:op,countId:id,revision:'1'},operations=new Map<string,Row>([[op,{business_id:business,operation_id:op,state:'committed',committed_at:at,result:JSON.stringify(receipt)}]]);
 const view={receipt,observedAt:at,recordedAt:at,recordedBy:business,reason:'Original count',evidence:{reference:'Original evidence',sha256:sha},sourceState:'matched',detail:{kind:'cash_count',locations:[] as unknown[]},sourceCurrent:true};
 const components={costs:{expenseRevisions:[{expenseId:id}],billRevisions:[{billId:id}]},costDuplicates:{receiptRevisions:[] as unknown[]},documentDuplicates:{receiptRevisions:[] as unknown[],supplierOriginals:[] as unknown[]},balances:{sourceSha256:sha,periodGeneration:'0',asOfOn:'2026-10-31',rows:[{accountId:id,bookCents:'31',sourceState:'matched'}]},physicalCounts:{rows:[view] as unknown[]}};
 const sources=Object.entries(tables).map(([source,rows])=>({source,rows,columns:[],types:{},primaryKey:[]})),capture={businessId:business,sources},snapshot={businessId:business,periodId:period,components};
 return {tables,count,receipt,view,operations,components,run:()=>verify(capture,snapshot,closedAt,operations)};
}
it('retains exact count evidence and refuses omitted counts, altered evidence or invented currency',()=>{
 const f=fixture();expect(f.run().latestPhysicalCounts).toBe(1);f.components.physicalCounts.rows=[];expect(()=>f.run()).toThrow();f.components.physicalCounts.rows=[{...f.view,reason:'Changed count'}];expect(()=>f.run()).toThrow();f.components.physicalCounts.rows=[{...f.view,sourceCurrent:false}];expect(()=>f.run()).toThrow();
});
it('selects only the latest count committed by closing time and excludes other periods',()=>{
 const f=fixture();f.tables['crest.period_close_physical_counts']!.unshift({...f.count,id:later,revision:'2',operation_id:later});f.operations.set(later,{...f.operations.get(op)!,operation_id:later,committed_at:'2026-11-01T00:00:00.000003Z'});expect(f.run().latestPhysicalCounts).toBe(1);
 f.operations.set(later,{...f.operations.get(later)!,committed_at:at,result:JSON.stringify({...f.receipt,operationId:later,countId:later,revision:'2'})});expect(()=>f.run()).toThrow();f.components.physicalCounts.rows=[{...f.view,receipt:{...f.receipt,operationId:later,countId:later,revision:'2'}}];expect(f.run().latestPhysicalCounts).toBe(1);f.tables['crest.period_close_physical_counts']!.push({...f.count,period_id:later,operation_id:'not-observed'});expect(f.run().latestPhysicalCounts).toBe(1);
});
it('preserves ordered cash locations rather than accepting matching aggregate totals',()=>{
 const f=fixture();f.tables['crest.period_close_cash_count_locations']!.push({count_id:id,sequence:'2',item_id:later,location:'Office',amount_cents:'11'},{count_id:id,sequence:'1',item_id:id,location:'Vehicle',amount_cents:'20'});f.view.detail.locations.push({itemId:id,location:'Vehicle',amountCents:'20'},{itemId:later,location:'Office',amountCents:'11'});expect(f.run().latestPhysicalCounts).toBe(1);f.view.detail.locations.reverse();expect(()=>f.run()).toThrow();
});
it('retains every check field and its evidence',()=>{
 const f=fixture();f.tables['crest.period_close_physical_counts']![0]={...f.count,kind:'check_inventory'};f.tables['crest.period_close_check_count_items']!.push({count_id:id,sequence:'1',item_id:id,source_namespace:'test',external_id:'original-check',payer:'Fictional payer',received_on:'2026-10-31',dated_on:'2026-10-30',amount_cents:'31',evidence_reference:'Check evidence',evidence_sha256:sha});
 const check={itemId:id,sourceNamespace:'test',externalId:'original-check',payer:'Fictional payer',receivedOn:'2026-10-31',datedOn:'2026-10-30',amountCents:'31',evidence:{reference:'Check evidence',sha256:sha}};f.components.physicalCounts.rows=[{...f.view,detail:{kind:'check_inventory',checks:[check]}}];expect(f.run().latestPhysicalCounts).toBe(1);check.payer='Changed payer';expect(()=>f.run()).toThrow();
});
it('requires the same receipt revision inventory in both duplicate components',()=>{
 const f=fixture(),reservation={receiptId:id,expenseId:id};f.tables['crest.expense_receipt_revisions']!.push({expense_id:id,receipt_id:id,revision:'1',operation_id:op,actor_id:business,recorded_at:at,reservation:JSON.stringify(reservation),candidate:null});const r={receiptVersion:'1',operationId:op,actorId:business,recordedAt:at,reservation,candidate:null};f.components.costDuplicates.receiptRevisions=[r];expect(()=>f.run()).toThrow();f.components.documentDuplicates.receiptRevisions=[r];expect(f.run().receiptRevisions).toBe(1);f.components.documentDuplicates.receiptRevisions=[{...r,candidate:{sha256:sha}}];expect(()=>f.run()).toThrow();
});
it('preserves scoped supplier originals and excludes later or unrelated documents',()=>{
 const f=fixture(),row={id,bill_id:id,bill_revision:'1',document_reference:'Original document',file_sha256:sha,operation_id:op};f.tables['crest.supplier_bill_originals']!.push(row);expect(()=>f.run()).toThrow();f.components.documentDuplicates.supplierOriginals=[{id,billId:id,billRevision:'1',documentReference:'Original document',sha256:sha}];expect(f.run().supplierOriginals).toBe(1);f.tables['crest.supplier_bill_originals']!.push({...row,id:later,bill_id:later,operation_id:'not-observed'},{...row,id:later,operation_id:later});f.operations.set(later,{...f.operations.get(op)!,operation_id:later,committed_at:'2026-11-01T00:00:00.000003Z'});expect(f.run().supplierOriginals).toBe(1);
});
it('rejects absent or foreign original operations and recomputes stale count status',()=>{
 const f=fixture();f.components.balances.sourceSha256='b'.repeat(64);expect(()=>f.run()).toThrow();f.view.sourceCurrent=false;expect(f.run().latestPhysicalCounts).toBe(1);f.operations.set(op,{...f.operations.get(op)!,business_id:later});expect(()=>f.run()).toThrow();f.operations.clear();expect(()=>f.run()).toThrow();
});
