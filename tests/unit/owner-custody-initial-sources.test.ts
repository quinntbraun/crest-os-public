import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {feeSourceJsonb} from '../../src/bookkeeping/fee-source-hashes';
import {prepareOwnerCustodyIntervalAliasGraph} from '../../src/bookkeeping/owner-custody-interval-aliases';
import {prepareOwnerCustodyInitialInterval,reviewOwnerCustodyInitialIntervalSources} from '../../src/bookkeeping/owner-custody-initial-interval';
const original=JSON.parse(readFileSync('tests/fixtures/owner-custody167/synthetic-initial-interval.json','utf8'));
const request={channelId:original.channelId,throughOn:original.throughOn},business=original.businessId;
function reseal(value:Record<string,unknown>){const {sourceInventorySha256,...material}=value;void sourceInventorySha256;return {...material,sourceInventorySha256:createHash('sha256').update(feeSourceJsonb(material)).digest('hex')};}
it('reviews the genuine held167 synthetic database response including its cutover-day fee',()=>{
 const plan=prepareOwnerCustodyInitialInterval(original,business,request),evidence={reference:'Synthetic initial-period source review',sha256:'f'.repeat(64)};
 const result=reviewOwnerCustodyInitialIntervalSources(original,business,request,{sourceInventorySha256:plan.sourceInventorySha256,aliasSequence:plan.aliasSequence,attestation:{scope:'crest_business_activity',reviewed:true,evidence,reason:'Synthetic initial retained business activity review'},timing:plan.timingEvidenceRequired.map(part=>({...part,expectedClearOn:'2026-08-01',evidence})),exceptions:[]});
 expect(plan.initialBookChangeVerified).toBe(true);expect(result.suppliedArithmeticVerified).toBe(true);expect(result.startDateIncluded).toBe(true);expect(result.closeAuthorized).toBe(false);
});
it('rejects mismatched opening identity, recording cutoff, scope and unsupported intraday boundaries despite resealed wrappers',()=>{
 for(const patch of [{eventId:'10000000-0000-4000-8000-000000000999'},{openingCommitSequence:'9223372036854775807'},{cutoverAt:original.cutoverBoundary.cutoverAt.replace('T00:','T01:')}]){
  const changed=structuredClone(original);Object.assign(changed.cutoverBoundary,patch);const {sourceSha256,...material}=changed.cutoverBoundary;void sourceSha256;changed.cutoverBoundary.sourceSha256=createHash('sha256').update(feeSourceJsonb(material)).digest('hex');expect(()=>prepareOwnerCustodyInitialInterval(reseal(changed),business,request)).toThrow();
 }
 expect(()=>prepareOwnerCustodyInitialInterval(original,'10000000-0000-4000-8000-000000000999',request)).toThrow();
 expect(()=>prepareOwnerCustodyInitialInterval({...original,sourceInventorySha256:'a'.repeat(64)},business,request)).toThrow();
 expect(()=>reviewOwnerCustodyInitialIntervalSources(original,business,request,{sourceInventorySha256:original.intervalSource.sourceInventorySha256})).toThrow();
});

it('accepts a verified single-day initial source while the legacy review path still refuses the empty calendar interval',()=>{
 const one=JSON.parse(readFileSync('tests/fixtures/owner-custody167/synthetic-initial-one-day.json','utf8')),scope={channelId:one.channelId,throughOn:one.throughOn},plan=prepareOwnerCustodyInitialInterval(one,one.businessId,scope),evidence={reference:'Synthetic one-day initial source review',sha256:'f'.repeat(64)};
 const review=reviewOwnerCustodyInitialIntervalSources(one,one.businessId,scope,{sourceInventorySha256:plan.sourceInventorySha256,aliasSequence:plan.aliasSequence,attestation:{scope:'crest_business_activity',reviewed:true,evidence,reason:'Synthetic one-day initial activity review'},timing:plan.timingEvidenceRequired.map(part=>({...part,expectedClearOn:'2026-08-01',evidence})),exceptions:[]});
 expect(review.totals.bookChangeCents).toBe('-1');expect(review.totals.outstandingStartCents).toBe('0');expect(review.suppliedArithmeticVerified).toBe(true);
 expect(()=>prepareOwnerCustodyIntervalAliasGraph(one.intervalSource,one.businessId,{channelId:one.channelId,fromExclusiveOn:one.cutoverBoundary.cutoverOn,throughOn:one.throughOn})).toThrow();
});
