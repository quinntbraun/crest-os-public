import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseCustodyIntervalReviewResult,recoverCustodyIntervalReview,retireCustodyIntervalReview} from '../../src/bookkeeping/owner-custody-interval-review-command';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(1),reference={operationId:id(2),recoveryEpoch:id(3),reviewId:id(4)},retired={state:'retired',receipt:{schemaVersion:1,businessId:business,operationId:reference.operationId,reviewId:reference.reviewId,originalEpoch:reference.recoveryEpoch,reviewEpoch:id(5),reason:'Owner explicitly reviewed this absent attempt',auditEventId:id(6)}},args=[Buffer.from('synthetic'),id(7),id(8),'synthetic',id(9),id(10),new Date(),business];
it('retains the actual retirement epoch while refusing crossed original identities and extra claims',()=>{
 expect(parseCustodyIntervalReviewResult(retired,business,reference)).toEqual(retired);
 for(const altered of [{...retired,receipt:{...retired.receipt,businessId:id(20)}},{...retired,receipt:{...retired.receipt,originalEpoch:id(20)}},{...retired,receipt:{...retired.receipt,reviewId:id(20)}},{...retired,receipt:{...retired.receipt,sourceCompletenessVerified:true}},{...retired,receipt:{...retired.receipt,reviewEpoch:null}}])expect(()=>parseCustodyIntervalReviewResult(altered,business,reference)).toThrow();
});
it('uses fresh review authority without replacing the original saved retirement epoch',async()=>{
 const query=vi.fn(async(sql:string,values:unknown[])=>{expect(sql).toContain('retire_fictional_owner_custody_interval_review');expect(values).toHaveLength(13);return retired;}),result=await retireCustodyIntervalReview(query,args,business,id(11),reference,'Owner explicitly reviews the original attempt');expect(result).toEqual(retired);expect(query).toHaveBeenCalledOnce();expect(query.mock.calls[0]![1]).toEqual([...args,id(11),reference.recoveryEpoch,reference.operationId,reference.reviewId,'Owner explicitly reviews the original attempt']);
});
it('does not retry or invent an outcome after uncertain recovery transport',async()=>{
 const failure=Error('Synthetic response unavailable'),query=vi.fn(async()=>{throw failure;});await expect(recoverCustodyIntervalReview(query,args,business,reference)).rejects.toBe(failure);expect(query).toHaveBeenCalledOnce();
});
