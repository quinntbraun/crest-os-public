import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {verifyPeriodClosingComponentReceipts as verify} from '../../src/bookkeeping/period-closing-component-history';
import {createHash} from 'node:crypto';
import {feeSourceJsonb} from '../../src/bookkeeping/fee-source-hashes';
const businessId='11111111-1111-4111-8111-111111111111',operationId='22222222-2222-4222-8222-222222222222',closedAt='2026-11-01T00:00:00.000002Z';
const receipt={profile:'crest.test-original.v1',schemaVersion:1,businessId,operationId,reason:'Original review',recordedAt:'2026-11-01T00:00:00.000001Z'};
function fixture(){return new Map([[operationId,{business_id:businessId,state:'committed',committed_at:'2026-11-01T00:00:00.000001Z',command_type:'finance.test.review',result:JSON.stringify(receipt)}]]);}
it('binds deeply nested and repeated receipts to one retained original operation',()=>{
 const proof=verify({reviews:[{receipt},{receipt}]},businessId,closedAt,fixture());expect(proof.embeddedReceiptCount).toBe(2);expect(proof.distinctReceiptOperations).toBe(1);expect(proof.historicalInventoryCompletenessVerified).toBe(false);
});
it('refuses internally coherent copied receipts whose contents differ from the retained original',()=>{
 for(const changed of [{...receipt,reason:'Rewritten review'},{...receipt,extra:true},{...receipt,recordedAt:closedAt},{...receipt,businessId:operationId}])expect(()=>verify({reviews:[{receipt:changed}]},businessId,closedAt,fixture())).toThrow('PERIOD_CLOSING_COMPONENT_HISTORY_REQUIRED');
});
it('refuses missing, foreign, uncommitted and even one-microsecond-later original operations',()=>{
 const absent=fixture();absent.clear();expect(()=>verify({receipt},businessId,closedAt,absent)).toThrow();
 for(const edit of [{business_id:operationId},{state:'pending'},{committed_at:'2026-11-01T00:00:00.000003Z'}]){const operations=fixture();Object.assign(operations.get(operationId)!,edit);expect(()=>verify({receipt},businessId,closedAt,operations)).toThrow();}
});
it('requires references to retained operations even when a component only exposes an operation pointer',()=>{
 const components={rows:[{operationId,amountCents:'31'}]},operations=fixture();expect(verify(components,businessId,closedAt,operations).operationReferenceCount).toBe(1);operations.clear();expect(()=>verify(components,businessId,closedAt,operations)).toThrow();
});
it('matches only the canonical expense, supplier draft and receipt revision wrappers',()=>{
 for(const [command,key]of [['bookkeeping.expense.save','expense'],['bookkeeping.supplier_bill.save','draft'],['bookkeeping.receipt.reserve','record'],['bookkeeping.receipt.publish','record']] as const){
  const revision={businessId,operationId,recordedAt:receipt.recordedAt,payload:{description:'Original draft'}},operations=fixture(),op=operations.get(operationId)!;op.command_type=command;op.result=JSON.stringify({schemaVersion:1,[key]:revision});expect(verify({revisions:[revision]},businessId,closedAt,operations).embeddedReceiptCount).toBe(1);
  expect(()=>verify({revisions:[{...revision,payload:{description:'Changed draft'}}]},businessId,closedAt,operations)).toThrow();
 }
});
it('validates typed custody-order references without mistaking them for original receipts',()=>{
 const reviewId='33333333-3333-4333-8333-333333333333',recoveryEpoch='44444444-4444-4444-8444-444444444444',channelId='55555555-5555-4555-8555-555555555555',baselineId='66666666-6666-4666-8666-666666666666',sourceInventorySha256='a'.repeat(64),reference={operationId,reviewId,recoveryEpoch};
 const seal=<T extends Record<string,unknown>>(material:T)=>({...material,bindingSha256:createHash('sha256').update(feeSourceJsonb(material)).digest('hex')});
 for(const reviewKind of ['initial','interval'] as const){
  const marker=seal({profile:'crest.custody-review-evidence-order.v1',businessId,reviewKind,...reference,channelId,sourceInventorySha256,baselineId,ordinal:'0',evidenceSha256:'b'.repeat(64)}),original={schemaVersion:1,businessId,...reference,body:{reference,interval:{channelId}},sourceSnapshot:{sourceInventorySha256}},operations=fixture(),op=operations.get(operationId)! as Record<string,unknown>;op.command_type=reviewKind==='initial'?'finance.owner.custody_initial.record':'finance.owner.custody_interval.record';op.recovery_epoch=recoveryEpoch;op.result=JSON.stringify(original);
  expect(verify({evidenceOrderBinding:marker},businessId,closedAt,operations)).toMatchObject({embeddedReceiptCount:0,operationReferenceCount:1,historicalInventoryCompletenessVerified:false});
  expect(()=>verify({receipt:marker},businessId,closedAt,operations)).toThrow();
  const {operationId:missingOperation,...withoutOperation}=marker;void missingOperation;expect(()=>verify({binding:withoutOperation},businessId,closedAt,operations)).toThrow();
  for(const change of [{businessId:reviewId},{reviewId:channelId},{recoveryEpoch:channelId},{channelId:reviewId},{sourceInventorySha256:'c'.repeat(64)},{extra:true}]){const {bindingSha256,...material}=marker;void bindingSha256;expect(()=>verify({binding:seal({...material,...change})},businessId,closedAt,operations)).toThrow();}
  expect(()=>verify({binding:{...marker,bindingSha256:'0'.repeat(64)}},businessId,closedAt,operations)).toThrow();op.command_type='finance.test.review';expect(()=>verify({binding:marker},businessId,closedAt,operations)).toThrow();
 }
});
