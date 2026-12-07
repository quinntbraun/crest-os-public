import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {indexClosingReviewOriginals,verifyClosingReviewProjection} from '../../src/bookkeeping/period-closing-review-history';
import type {CurrentBusinessRows} from '../../src/security/current-business-source';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
const business='11111111-1111-4111-8111-111111111111',period='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',op='44444444-4444-4444-8444-444444444444',at='2026-11-01T00:00:00.000001Z',closedAt='2026-11-01T00:00:00.000002Z',sha='a'.repeat(64);
function fixture(name:string){
 const group=name==='duplicateReviews'||name==='documentReviews',balance=name==='balanceReviews',cost=name==='costReviews',command=cost?'finance.close_cost_review.save':group?name==='duplicateReviews'?'finance.close_duplicate_review.save':'finance.close_document_duplicate_review.save':'finance.close_work_review.save',kind=group?null:balance?'balance_account':cost?'expense_draft':'pending_draft',decision=group?'distinct_costs':balance?'verified':'disclose_for_qualified_close',hashField=group?'projectionSourceSha256':cost?'sourceSha256':'workflowSha256';
 const item={operationId:id,description:'Original item',sourceState:'matched'},receipt={businessId:business,periodId:period,operationId:op,periodGeneration:'0',reviewSequence:'1',decision,[hashField]:sha,...(group?{groupId:id,group:item}:{itemKind:kind,itemId:id,item})};
 const operations=new Map<string,Row>([[op,{business_id:business,operation_id:op,command_type:command,state:'committed',committed_at:at,result:JSON.stringify(receipt)}]]),snapshot={businessId:business,periodId:period};
 const spec={name,command,items:new Map([[JSON.stringify([kind,id]),item]]),hashField,hash:sha};
 const row:Record<string,unknown>={...(group?{groupId:id}:balance?{accountId:id}:{itemKind:kind,itemId:id}),reviewOperationId:op,reviewSequence:'1',decision,sourceCurrent:true,...(group?{reviewGeneration:'0',reviewProjectionSourceSha256:sha,distinctApproved:true}:balance?{verified:true}:cost?{reviewGeneration:'0',reviewSourceSha256:sha,reviewItemOperationId:id,disclosureApproved:true}:{disclosureApproved:true})};
 const verify=(value:Record<string,unknown>=row,generation='0')=>verifyClosingReviewProjection(spec,[value],indexClosingReviewOriginals(snapshot,closedAt,operations),generation);
 return {verify,row,receipt,operations,snapshot,spec};
}
for(const name of ['costReviews','workDisclosures','balanceReviews','duplicateReviews','documentReviews']){
 it('binds '+name+' to its original and refuses fabricated approval metadata',()=>{
  const f=fixture(name);expect(f.verify()).toBe(1);for(const change of [{reviewOperationId:null},{reviewSequence:'0'},{decision:'needs_review'},{sourceCurrent:false}])expect(()=>f.verify({...f.row,...change})).toThrow('PERIOD_CLOSING_REVIEW_HISTORY_REQUIRED');
  f.operations.clear();expect(()=>f.verify()).toThrow();
 });
 it('recomputes '+name+' currency from the exact saved item and generation',()=>{
  const f=fixture(name);expect(()=>f.verify(f.row,'2')).toThrow();const stale={...f.row,sourceCurrent:false,...(name==='balanceReviews'?{verified:false}:name==='duplicateReviews'||name==='documentReviews'?{distinctApproved:false}:{disclosureApproved:false})};expect(f.verify(stale,'2')).toBe(1);
  f.spec.items.set(JSON.stringify([name==='duplicateReviews'||name==='documentReviews'?null:name==='balanceReviews'?'balance_account':name==='costReviews'?'expense_draft':'pending_draft',id]),{operationId:id,description:'Changed item',sourceState:'matched'});expect(()=>f.verify()).toThrow();expect(f.verify(stale)).toBe(1);
 });
}
it('selects the latest pre-close sequence independent of input order and excludes later reviews',()=>{
 const f=fixture('costReviews'),second='55555555-5555-4555-8555-555555555555',future='66666666-6666-4666-8666-666666666666',original=f.operations.get(op)!;
 f.operations.clear();f.operations.set(future,{...original,operation_id:future,committed_at:'2026-11-01T00:00:00.000003Z',result:JSON.stringify({...f.receipt,operationId:future,reviewSequence:'3'})});f.operations.set(second,{...original,operation_id:second,result:JSON.stringify({...f.receipt,operationId:second,reviewSequence:'2'})});f.operations.set(op,original);
 expect(f.verify({...f.row,reviewOperationId:second,reviewSequence:'2'})).toBe(1);expect(()=>f.verify()).toThrow();
});
it('refuses missing projected rows, duplicate rows and a foreign review original',()=>{
 const f=fixture('costReviews'),index=indexClosingReviewOriginals(f.snapshot,closedAt,f.operations);expect(()=>verifyClosingReviewProjection(f.spec,[],index,'0')).toThrow();expect(()=>verifyClosingReviewProjection(f.spec,[f.row,f.row],index,'0')).toThrow();f.operations.set(op,{...f.operations.get(op)!,business_id:id});expect(()=>f.verify()).toThrow();
});
