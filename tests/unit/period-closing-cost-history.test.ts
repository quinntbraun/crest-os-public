import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {verifyPeriodClosingCostHistory as verify} from '../../src/bookkeeping/period-closing-cost-history';
import type {CurrentBusinessRows} from '../../src/security/current-business-source';
import {createHash} from 'node:crypto';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb';
type Source=CurrentBusinessRows['sources'][number];type Row=Source['rows'][number];
const business='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222',op='33333333-3333-4333-8333-333333333333',later='44444444-4444-4444-8444-444444444444',at='2026-11-01T00:00:00.000001Z',closedAt='2026-11-01T00:00:00.000002Z';
function fixture(){
 const row:Row={business_id:business,expense_id:id,revision:'1',operation_id:op,actor_id:business,recorded_at:at,payload:JSON.stringify({paidOn:'2026-10-20',description:'Original cost'})};
 const sources:Source[]=['crest.expense_revisions','crest.supplier_bill_draft_revisions','crest.posted_expenses','crest.supplier_payables'].map(source=>({source,columns:Object.keys(row),primaryKey:['id'],types:Object.fromEntries(Object.keys(row).map(k=>[k,'text'])),rows:source==='crest.expense_revisions'?[row]:[]}));
 const operations=new Map<string,Row>([[op,{business_id:business,operation_id:op,state:'committed',committed_at:at}]]);
 const image={businessId:business,expenseId:id,revision:'1',operationId:op,actorId:business,recordedAt:at,payload:JSON.parse(row.payload!)};
 const costs={businessId:business,throughOn:'2026-10-31',expenseRevisions:[image],billRevisions:[],postedExpenses:[],postedBills:[],supplierCancellations:[]};
 return {capture:{businessId:business,sources},operations,costs,row,image};
}
it('reconstructs the original cost inventory and rejects an omitted draft',()=>{
 const f=fixture();expect(verify(f.capture,f.costs,closedAt,f.operations).revisionCount).toBe(1);expect(()=>verify(f.capture,{...f.costs,expenseRevisions:[]},closedAt,f.operations)).toThrow('PERIOD_CLOSING_COST_HISTORY_REQUIRED');
});
it('keeps all pre-close revisions of a cost moved outside the month',()=>{
 const f=fixture(),next={...f.row,revision:'2',operation_id:later,payload:JSON.stringify({paidOn:'2026-12-01'})};f.capture.sources[0]={...f.capture.sources[0]!,rows:[f.row,next]};f.operations.set(later,{...f.operations.get(op)!,operation_id:later});
 const costs={...f.costs,expenseRevisions:[f.image,{...f.image,revision:'2',operationId:later,payload:{paidOn:'2026-12-01'}}]};expect(verify(f.capture,costs,closedAt,f.operations).revisionCount).toBe(2);expect(()=>verify(f.capture,f.costs,closedAt,f.operations)).toThrow();
});
it('excludes later revisions at microsecond precision without losing the original close inventory',()=>{
 const f=fixture(),next={...f.row,revision:'2',operation_id:later};f.capture.sources[0]={...f.capture.sources[0]!,rows:[f.row,next]};f.operations.set(later,{...f.operations.get(op)!,operation_id:later,committed_at:'2026-11-01T00:00:00.000003Z'});expect(verify(f.capture,f.costs,closedAt,f.operations).revisionCount).toBe(1);
});
it('excludes an unrelated future-only cost root, but refuses its insertion in the historical snapshot',()=>{
 const f=fixture();f.capture.sources[0]={...f.capture.sources[0]!,rows:[{...f.row,payload:JSON.stringify({paidOn:'2026-12-01'})}]};expect(verify(f.capture,{...f.costs,expenseRevisions:[]},closedAt,f.operations).revisionCount).toBe(0);expect(()=>verify(f.capture,f.costs,closedAt,f.operations)).toThrow();
});
it('rejects changed retained payloads and missing or foreign original operations',()=>{
 const f=fixture();expect(()=>verify(f.capture,{...f.costs,expenseRevisions:[{...f.image,payload:{paidOn:'2026-10-20',description:'Changed cost'}}]},closedAt,f.operations)).toThrow();f.operations.set(op,{...f.operations.get(op)!,business_id:later});expect(()=>verify(f.capture,f.costs,closedAt,f.operations)).toThrow();f.operations.clear();expect(()=>verify(f.capture,f.costs,closedAt,f.operations)).toThrow();
});
it('excludes opening supplier balances without an in-app draft root, as the SQL reader does',()=>{
 const f=fixture();f.capture.sources[3]={...f.capture.sources[3]!,rows:[{id:later,bill_id:null,opening_bill_id:id,review:JSON.stringify({kind:'opening_balance'})}]};expect(verify(f.capture,f.costs,closedAt,f.operations).postedCostCount).toBe(0);
});
it('retains supplier drafts, canonical posted row hashes and scoped cancellation originals',()=>{
 const f=fixture(),draft={business_id:business,bill_id:id,revision:'1',operation_id:op,actor_id:business,recorded_at:at,payload:JSON.stringify({incurredOn:'2026-10-20'})},post={id:later,business_id:business,bill_id:id,bill_revision:'1',review:JSON.stringify({incurredOn:'2026-10-20'}),gross_cents:'31',duplicate_payable_ids:'{}',operation_id:later,recorded_at:at};
 f.capture.sources[0]={...f.capture.sources[0]!,rows:[]};f.capture.sources[1]={...f.capture.sources[1]!,rows:[draft]};f.capture.sources[3]={source:'crest.supplier_payables',columns:Object.keys(post),primaryKey:['id'],rows:[post],types:{id:'uuid',business_id:'uuid',bill_id:'uuid',bill_revision:'bigint',review:'jsonb',gross_cents:'bigint',duplicate_payable_ids:'uuid[]',operation_id:'uuid',recorded_at:'timestamp with time zone'}};
 f.operations.set(later,{...f.operations.get(op)!,operation_id:later});const hash=createHash('sha256').update(postgresJsonb({...post,bill_revision:1n,review:{incurredOn:'2026-10-20'},gross_cents:31n,duplicate_payable_ids:[],recorded_at:'2026-11-01T00:00:00.000001+00:00'})).digest('hex');
 const costs={...f.costs,expenseRevisions:[],billRevisions:[{businessId:business,billId:id,revision:'1',operationId:op,actorId:business,recordedAt:at,payload:{incurredOn:'2026-10-20'}}],postedBills:[{id:later,billId:id,revision:'1',incurredOn:'2026-10-20',grossCents:'31',sourceSha256:hash}]};expect(verify(f.capture,costs,closedAt,f.operations).postedCostCount).toBe(1);expect(()=>verify(f.capture,{...costs,postedBills:[]},closedAt,f.operations)).toThrow();
 f.capture.sources[3]={...f.capture.sources[3]!,rows:[]};const cancellation={billId:id,operationId:later,reason:'Original duplicate cancellation'};f.operations.set(later,{...f.operations.get(later)!,command_type:'finance.supplier_draft.cancel',result:JSON.stringify(cancellation)});expect(verify(f.capture,{...costs,postedBills:[],supplierCancellations:[cancellation]},closedAt,f.operations).cancellationCount).toBe(1);expect(()=>verify(f.capture,{...costs,postedBills:[]},closedAt,f.operations)).toThrow();
});
