import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createHash} from 'node:crypto';
import {parseOwnerCustodyCutoverBoundary,readOwnerCustodyCutoverBoundary} from '../../src/bookkeeping/owner-custody-cutover-boundary';
import {feeSourceJsonb} from '../../src/bookkeeping/fee-source-hashes';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(1),channel=id(2);
function seal<T extends Record<string,unknown>>(material:T){return {...material,sourceSha256:createHash('sha256').update(feeSourceJsonb(material)).digest('hex')};}
function fixture(){return seal({profile:'crest.owner-custody-cutover-boundary.v1',businessId:business,channelId:channel,accountId:id(3),ownerId:id(4),kind:'cutover_before_ordinary_activity',cutoverId:id(5),approvalId:id(6),eventId:id(7),openingCommitSequence:'9223372036854775807',cutoverOn:'2026-06-30',cutoverAt:'2026-06-30T04:00:00+00:00',timeZone:'America/Indiana/Indianapolis',openingSourceSha256:'a'.repeat(64),openingPlanSha256:'b'.repeat(64),reviewState:'verified',boundary:{on:'2026-06-30',bookCents:'92233720368547758080',remainingLotCents:'92233720368547758080',controlBalanceCents:'92233720368547758080',lotCount:1,rangeCount:0,lotSourceSha256:'c'.repeat(64),journalSourceSha256:'d'.repeat(64),lotsAndControlTie:true,currentRangeHistoryVerified:true},openingPostingVerified:true,sourceCompletenessVerified:false,externalCoverageVerified:false,closeAuthorized:false});}
function changed(patch:Record<string,unknown>){const {sourceSha256,...material}=fixture();void sourceSha256;return seal({...material,...patch});}
it('retains exact opening commit sequence and aggregate cents without granting close authority',()=>{const result=parseOwnerCustodyCutoverBoundary(fixture(),business,channel);expect(result.openingCommitSequence).toBe('9223372036854775807');expect(result.boundary.bookCents).toBe('92233720368547758080');expect(result.closeAuthorized).toBe(false);expect(Object.isFrozen(result.boundary)).toBe(true);});
it('refuses foreign scope, caller-defined cutoff, fabricated completion and invalid signed sequences even with a new digest',()=>{
 for(const patch of [{businessId:id(9)},{channelId:id(9)},{kind:'calendar_day_end'},{openingCommitSequence:'0'},{openingCommitSequence:'9223372036854775808'},{closeAuthorized:true},{externalCoverageVerified:true},{sourceCompletenessVerified:true},{openingPostingVerified:false},{reviewState:'pending'},{throughSequence:'1'}])expect(()=>parseOwnerCustodyCutoverBoundary(changed(patch),business,channel)).toThrow();
});
it('checks local cutover day and real controls rather than trusting a matching digest',()=>{
 for(const patch of [{cutoverAt:'2026-06-30T00:00:00+00:00'},{cutoverAt:'2026-02-30T04:00:00+00:00'},{timeZone:'Unknown/Nowhere'},{boundary:{...fixture().boundary,controlBalanceCents:'99'}},{boundary:{...fixture().boundary,on:'2026-07-01'}},{boundary:{...fixture().boundary,rangeCount:20001}}])expect(()=>parseOwnerCustodyCutoverBoundary(changed(patch),business,channel)).toThrow();
 expect(()=>parseOwnerCustodyCutoverBoundary({...fixture(),openingCommitSequence:'1'},business,channel)).toThrow();
});
it('only sends authenticated business and channel, refusing scope errors before any query',async()=>{
 const auth=[null,id(8),id(4),'issuer',id(9),id(10),'2026-07-01T12:00:00Z',business],query=vi.fn(async()=>fixture());await readOwnerCustodyCutoverBoundary(query,auth,business,channel);expect(query.mock.calls[0]).toBeDefined();
 query.mockClear();await expect(readOwnerCustodyCutoverBoundary(query,[...auth.slice(0,7),id(12)],business,channel)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
