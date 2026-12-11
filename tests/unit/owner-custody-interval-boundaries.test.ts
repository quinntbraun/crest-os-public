import {it,expect} from 'vitest';
import {parseOwnerCustodyIntervalBoundaries,parseOwnerCustodyIntervalRequest,readOwnerCustodyIntervalBoundaries} from '../../src/bookkeeping/owner-custody-interval-boundaries';
const id=(value:number)=>'10000000-0000-4000-8000-'+String(value).padStart(12,'0'),businessId=id(1),request={channelId:id(2),fromExclusiveOn:'2026-06-30',throughOn:'2026-07-31'};
const boundary=(on:string,cents:string)=>({on,bookCents:cents,remainingLotCents:cents,controlBalanceCents:cents,lotCount:1,rangeCount:2,lotSourceSha256:'a'.repeat(64),journalSourceSha256:'b'.repeat(64),lotsAndControlTie:true,currentRangeHistoryVerified:true});
function fixture(){return {schemaVersion:2,purpose:'owner.custody.interval.inventory',businessId,...request,ownerId:id(3),accountId:id(4),financeSequence:'12',evidenceSequence:'2',matchingSequence:'1',startBookCents:'100',endBookCents:'98',movements:[],embeddedReceipts:[],fundingSplits:[],envelopes:[],sourceInventoryRead:true,sourceCompletenessVerified:false,externalCoverageVerified:false,closeAuthorized:false,sourceInventorySha256:'c'.repeat(64),boundaries:{start:boundary(request.fromExclusiveOn,'100'),end:boundary(request.throughOn,'98')}};}
it('extracts bound controls without admitting raw sources or close authority',()=>{const proof=parseOwnerCustodyIntervalBoundaries(fixture(),businessId,request);expect(proof.boundariesVerified).toBe(true);expect(proof).not.toHaveProperty('movements');expect(proof.closeAuthorized).toBe(false);expect(proof.sourceCompletenessVerified).toBe(false);});
it('preserves actual mismatches while refusing a fabricated matching status',()=>{const input=fixture();input.boundaries.end.controlBalanceCents='97';expect(()=>parseOwnerCustodyIntervalBoundaries(input,businessId,request)).toThrow();input.boundaries.end.lotsAndControlTie=false;expect(parseOwnerCustodyIntervalBoundaries(input,businessId,request).boundariesVerified).toBe(false);});
it('refuses foreign channel/business/date, legacy protocol and forged approval fields',()=>{
 for(const change of [{businessId:id(9)},{channelId:id(9)},{throughOn:'2026-07-30'},{schemaVersion:1},{schemaVersion:3},{closeAuthorized:true},{sourceCompletenessVerified:true},{sourceInventorySha256:'invalid'}])expect(()=>parseOwnerCustodyIntervalBoundaries({...fixture(),...change},businessId,request)).toThrow();
 const input=fixture();input.boundaries.end.on=request.fromExclusiveOn;expect(()=>parseOwnerCustodyIntervalBoundaries(input,businessId,request)).toThrow();
});
it('refuses negative custody as reconciled and validates boundary source controls',()=>{
 const input=fixture();input.endBookCents='-1';input.boundaries.end=boundary(request.throughOn,'-1');expect(()=>parseOwnerCustodyIntervalBoundaries(input,businessId,request)).toThrow();input.boundaries.end.lotsAndControlTie=false;expect(parseOwnerCustodyIntervalBoundaries(input,businessId,request).boundariesVerified).toBe(false);
 for(const patch of [{rangeCount:20001},{lotCount:1.5},{lotSourceSha256:'bad'},{currentRangeHistoryVerified:false}])expect(()=>parseOwnerCustodyIntervalBoundaries({...fixture(),boundaries:{...fixture().boundaries,end:{...fixture().boundaries.end,...patch}}},businessId,request)).toThrow();
});
it('preserves large aggregate cents exactly and refuses noncanonical numeric strings',()=>{
 const input=fixture(),large='92233720368547758080';input.endBookCents=large;input.boundaries.end=boundary(request.throughOn,large);expect(parseOwnerCustodyIntervalBoundaries(input,businessId,request).end.bookCents).toBe(large);
 for(const cents of ['-0','01','1.0','1e3'])expect(()=>parseOwnerCustodyIntervalBoundaries({...fixture(),endBookCents:cents,boundaries:{...fixture().boundaries,end:boundary(request.throughOn,cents)}},businessId,request)).toThrow();
});
it('binds the read command to authenticated business and exact selected interval',async()=>{
 const auth=[null,null,null,null,null,null,null,businessId],calls:unknown[][]=[];await readOwnerCustodyIntervalBoundaries(async(sql,args)=>{calls.push([sql,args]);return fixture();},auth,businessId,request);expect(calls[0]![1]).toEqual([...auth,request.channelId,request.fromExclusiveOn,request.throughOn]);
 await expect(readOwnerCustodyIntervalBoundaries(async()=>fixture(),auth,id(9),request)).rejects.toThrow();expect(()=>parseOwnerCustodyIntervalRequest({...request,fromExclusiveOn:request.throughOn})).toThrow();
});
