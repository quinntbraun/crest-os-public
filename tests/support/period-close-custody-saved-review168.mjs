import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb.ts';
import {parsePeriodCloseCustodyReviews} from '../../src/bookkeeping/period-close-custody-reviews.ts';
import {prepareOwnerCustodyInitialInterval} from '../../src/bookkeeping/owner-custody-initial-interval.ts';
import {prepareOwnerCustodyIntervalAliasGraph} from '../../src/bookkeeping/owner-custody-interval-aliases.ts';
import {custodyAliasFixture168} from './period-close-custody-aliases168.mjs';
const hash=value=>createHash('sha256').update(postgresJsonb(value)).digest('hex');
function savedRow(source,family,decisions){
 const initial=family==='initial',inner=initial?source.intervalSource:source,reference={reviewId:randomUUID(),operationId:randomUUID(),recoveryEpoch:randomUUID()},body={reference,interval:initial?{channelId:source.channelId,throughOn:source.throughOn}:{channelId:source.channelId,fromExclusiveOn:source.fromExclusiveOn,throughOn:source.throughOn},priorReviewId:null,...(initial?{}:{predecessorReviewId:null}),decisions,reason:'Synthetic original retained review'};
 const receipt={schemaVersion:1,...(initial?{profile:'crest.owner-custody-initial-review.v1'}:{}),businessId:source.businessId,...reference,sequence:'1',body,sourceSnapshot:source,sourceCompletenessVerified:false,closeAuthorized:false},status={schemaVersion:1,businessId:source.businessId,reviewId:reference.reviewId,sourceCurrent:true,superseded:false,...(initial?{}:{predecessorCurrent:true,checkedReviews:1}),current:true,sourceCompletenessVerified:false,closeAuthorized:false};
 const marker={profile:'crest.custody-review-evidence-order.v1',businessId:source.businessId,reviewKind:family,...reference,channelId:source.channelId,sourceInventorySha256:source.sourceInventorySha256,baselineId:randomUUID(),ordinal:'0',evidenceSha256:'a'.repeat(64)},evidenceOrder={binding:{...marker,bindingSha256:hash(marker)},heads:inner.envelopes.map(e=>({envelopeId:e.envelopeId,revisionId:e.snapshot.reference.revisionId}))};
 return{family,receipt,status,evidenceOrder};
}
function inventory(row,binding){
 const s=row.receipt.sourceSnapshot,inner=row.family==='initial'?s.intervalSource:s,channel={id:randomUUID(),channelId:inner.channelId,version:'1',effectiveFrom:inner.openingBasis.on,accountId:inner.accountId,ownerId:inner.ownerId,kind:'bank',active:true},base={profile:'crest.period-close-custody-reviews.v1',businessId:binding.businessId,periodId:binding.periodId,periodGeneration:binding.generation,periodState:binding.state,startsOn:binding.startsOn,throughOn:binding.throughOn,timeZone:binding.timeZone,channels:[channel],reviews:[{family:row.family,receipt:row.receipt,status:row.status}],retainedReviewInventoryRead:true,sourceCompletenessVerified:false,externalCoverageVerified:false,completeExceptionInventory:false,postingAuthorized:false,lockAuthorized:false,lockPerformed:false},body={...base,profile:'crest.period-close-custody-reviews.v2',reviews:[row],legacySourceSha256:hash(base)};
 return{...body,sourceSha256:hash(body)};
}
export async function exercisePeriodCloseCustodySavedReview168(admin){
 const ordinary=custodyAliasFixture168();const {sourceInventorySha256,...material}=ordinary;void sourceInventorySha256;ordinary.sourceInventorySha256=hash(material);
 const initial=JSON.parse(await readFile('tests/fixtures/owner-custody167/synthetic-initial-one-day.json','utf8')),evidence={reference:'Synthetic owner-reviewed source evidence',sha256:'a'.repeat(64)};let compared=0,positive=0,refused=0;
 for(const [source,family]of [[ordinary,'interval'],[initial,'initial']]){
  const plan=family==='initial'?prepareOwnerCustodyInitialInterval(source,source.businessId,{channelId:source.channelId,throughOn:source.throughOn}):prepareOwnerCustodyIntervalAliasGraph(source,source.businessId,{channelId:source.channelId,fromExclusiveOn:source.fromExclusiveOn,throughOn:source.throughOn}),decisions={sourceInventorySha256:source.sourceInventorySha256,aliasSequence:plan.aliasSequence,attestation:{scope:'crest_business_activity',reviewed:true,evidence,reason:'Synthetic owner reviewed relevant activity'},timing:plan.timingEvidenceRequired.map(row=>({...row,expectedClearOn:'2026-08-03',evidence})),exceptions:[]};
  for(const mode of ['ordered','legacy','stale']){
   const row=savedRow(source,family,decisions),binding={businessId:source.businessId,periodId:randomUUID(),generation:'0',startsOn:family==='initial'?source.cutoverBoundary.cutoverOn:'2026-07-01',throughOn:source.throughOn,timeZone:'UTC',state:'open'};
   if(mode==='legacy')row.evidenceOrder={binding:null,heads:null};if(mode==='stale'){row.status.sourceCurrent=false;row.status.current=false;}
   const expected=parsePeriodCloseCustodyReviews(inventory(row,binding),binding).reviews[0],actual=(await admin.query('SELECT crest_private.period_close_custody_saved_review_v168($1::jsonb,$2::uuid,$3::date,$4::date,$5::text) AS result',[row,binding.businessId,binding.startsOn,binding.throughOn,binding.timeZone])).rows[0].result;
   for(const key of Object.keys(actual).filter(key=>key!=='evidenceMembershipState'))assert.deepEqual(actual[key],expected[key]);assert.equal(actual.evidenceMembershipState,expected.evidenceMembership.state);compared++;if(actual.coveringReviewVerified)positive++;
   if(mode==='ordered'){
    const wrong=structuredClone(row);wrong.evidenceOrder.heads=[];assert.throws(()=>parsePeriodCloseCustodyReviews(inventory(wrong,binding),binding));await assert.rejects(admin.query('SELECT crest_private.period_close_custody_saved_review_v168($1::jsonb,$2::uuid,$3::date,$4::date,$5::text)',[wrong,binding.businessId,binding.startsOn,binding.throughOn,binding.timeZone]),{code:'22023'});refused++;
   }
  }
 }
 assert(positive>0);return{custodySavedReviewCasesCompared:compared,custodyCoveringReviewsVerified:positive,custodyWrongMembershipRefused:refused,custodyOriginalAuditProvenanceVerifiedByThisFixture:false,custodyClosePolicyEnabled:false};
}
