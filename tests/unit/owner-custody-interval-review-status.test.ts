import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {custodyIntervalReviewBodyMatches,parseCustodyIntervalReviewStatus} from '../../src/bookkeeping/owner-custody-interval-review-contract';
import {readCustodyIntervalReviewStatus} from '../../src/bookkeeping/owner-custody-interval-review-command';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(1),reviewId=id(2),base={schemaVersion:1,businessId:business,reviewId,sourceCurrent:true,superseded:false,predecessorCurrent:true,current:true,checkedReviews:1,sourceCompletenessVerified:false,closeAuthorized:false};
it('distinguishes source changes, superseded originals and invalidated predecessors without granting close authority',()=>{
 for(const state of [base,{...base,sourceCurrent:false,current:false},{...base,superseded:true,current:false},{...base,predecessorCurrent:false,current:false,checkedReviews:256}])expect(parseCustodyIntervalReviewStatus(state,business,reviewId)).toEqual(state);
 for(const state of [{...base,businessId:id(3)},{...base,reviewId:id(3)},{...base,sourceCurrent:false},{...base,superseded:true},{...base,predecessorCurrent:false},{...base,checkedReviews:0},{...base,checkedReviews:257},{...base,checkedReviews:1.5},{...base,closeAuthorized:true},{...base,sourceCompletenessVerified:true},{...base,extra:true}])expect(()=>parseCustodyIntervalReviewStatus(state,business,reviewId)).toThrow();
});
it('binds the status query to the authenticated business and refuses crossed scope before database IO',async()=>{
 const args=[Buffer.from('synthetic'),id(3),id(4),'synthetic',id(5),id(6),new Date(),business],query=vi.fn(async()=>base);
 expect(await readCustodyIntervalReviewStatus(query,args,business,reviewId)).toEqual(base);expect(query.mock.calls).toHaveLength(1);
 await expect(readCustodyIntervalReviewStatus(query,args,id(9),reviewId)).rejects.toThrow();expect(query.mock.calls).toHaveLength(1);
});

it('accepts reordered jsonb objects while preserving decision values and array order',()=>{
 const original={reference:{operationId:id(3),recoveryEpoch:id(4),reviewId},interval:{channelId:id(5),fromExclusiveOn:'2026-06-30',throughOn:'2026-07-31'},priorReviewId:null,predecessorReviewId:null,decisions:{sourceInventorySha256:'a'.repeat(64),aliasSequence:'0',attestation:{scope:'crest_business_activity',reviewed:true,evidence:{reference:'Synthetic reviewed evidence',sha256:'b'.repeat(64)},reason:'Owner reviewed business activity'},timing:[{movementId:id(6)},{movementId:id(7)}],exceptions:[]},reason:'Owner saves the original review'};
 const reorder=(value:unknown):unknown=>Array.isArray(value)?value.map(reorder):value!==null&&typeof value==='object'?Object.fromEntries(Object.entries(value).reverse().map(([key,item])=>[key,reorder(item)])):value;
 expect(custodyIntervalReviewBodyMatches(reorder(original),original)).toBe(true);
 expect(custodyIntervalReviewBodyMatches({...original,reason:'Changed original reason'},original)).toBe(false);
 expect(custodyIntervalReviewBodyMatches({...original,decisions:{...original.decisions,timing:[...original.decisions.timing].reverse()}},original)).toBe(false);
 expect(custodyIntervalReviewBodyMatches({...original,decisions:{...original.decisions,attestation:{...original.decisions.attestation,reviewed:false}}},original)).toBe(false);
});
