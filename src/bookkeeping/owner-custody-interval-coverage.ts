import {confirmedUnmatchedPersonalObservation} from './owner-external-personal-observation.ts';
import {prepareOwnerCustodyIntervalGraph} from './owner-custody-interval-graph.ts';
import type {parseOwnerCustodyIntervalRequest} from './owner-custody-interval-boundaries.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INTERVAL_COVERAGE_REQUIRED');}
const magnitude=(value:string)=>{const n=BigInt(value);return n<0n?-n:n;};
// Audit only documented evidence and current original matches. An exact provider
// identity is canonical; equal amounts/dates are never evidence of a duplicate.
// This does not certify undisclosed activity or introduce alias/closing authority.
export function reviewOwnerCustodyIntervalCoverage(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,aliasReview?:Parameters<typeof prepareOwnerCustodyIntervalGraph>[3],sourceWindow?:'initial_cutover_source'){
 const plan=prepareOwnerCustodyIntervalGraph(value,businessId,request,aliasReview,sourceWindow),identities=new Set<string>();
 let business=0n,personal=0n,unknown=0n,matchedCustody=0n,matchedFunding=0n,unresolvedMagnitude=0n,allocationCount=0;
 const envelopes=plan.matching.map(envelope=>{
  const {receipt,channel}=envelope.snapshot,content=receipt.content;
  const key=JSON.stringify([plan.channelId,channel.providerNamespace,receipt.identity.namespace,receipt.identity.id]);require(!identities.has(key));identities.add(key);
  const current=envelope.matchingState==='active'&&!envelope.reviewNeeded&&envelope.activeMatch!==null;
  const slices=current?envelope.activeMatch!.body.slices:[];let custody=0n,funding=0n,owned=0n,excluded=0n,unclassified=0n;
  const allocations=content.allocations.map(allocation=>{
   allocationCount++;const amount=BigInt(allocation.signedCents),size=magnitude(allocation.signedCents),selected=slices.filter(slice=>slice.allocationId===allocation.id).sort((a,b)=>BigInt(a.allocationOffsetCents)<BigInt(b.allocationOffsetCents)?-1:1);
   let cursor=0n,matched=0n;const gaps:Readonly<{offsetCents:string;cents:string}>[]=[];
   for(const slice of selected){
    require(allocation.scope==='business');const from=BigInt(slice.allocationOffsetCents),to=from+BigInt(slice.cents);require(from>=cursor&&to<=size);
    if(from>cursor)gaps.push(Object.freeze({offsetCents:cursor.toString(),cents:(from-cursor).toString()}));cursor=to;matched+=BigInt(slice.cents);
    const signed=(amount<0n?-1n:1n)*BigInt(slice.cents);if(slice.componentKind==='personal_funding')funding+=signed;else custody+=signed;
   }
   if(allocation.scope==='business'){
    owned+=amount;business+=amount;if(cursor<size)gaps.push(Object.freeze({offsetCents:cursor.toString(),cents:(size-cursor).toString()}));unresolvedMagnitude+=size-matched;
   }else if(allocation.scope==='personal'){excluded+=amount;personal+=amount;}else{unclassified+=amount;unknown+=amount;}
   return Object.freeze({id:allocation.id,scope:allocation.scope,signedCents:allocation.signedCents,matchedCents:matched.toString(),unmatchedCents:allocation.scope==='business'?(size-matched).toString():'0',gaps:Object.freeze(gaps),reason:allocation.reason,evidence:allocation.evidence,...(allocation.scope==='personal'?{excludedPersonalLedgerEffectCents:'0' as const}:{})});
  });
  require(slices.every(slice=>content.allocations.some(allocation=>allocation.id===slice.allocationId)));
  if(current){const totals=envelope.activeMatch!.totals;require(totals.businessCents===owned.toString()&&totals.custodyExternalCents===custody.toString()&&totals.personalFundingExternalCents===funding.toString()&&totals.excludedPersonalCents===excluded.toString()&&unclassified===0n);}
  matchedCustody+=custody;matchedFunding+=funding;
  const complete=current&&allocations.every(row=>row.scope!=='unknown'&&row.unmatchedCents==='0');
  // Fully personal evidence needs no financial match. Its exclusion still has
  // original evidence and reason; unknown/pending provider states stay unresolved.
  const personalOnly=confirmedUnmatchedPersonalObservation(envelope.snapshot,envelope.activeMatch);
  return Object.freeze({envelopeId:envelope.envelopeId,revisionId:envelope.snapshot.reference.revisionId,identity:receipt.identity,externalOn:content.externalOn,providerStatus:content.providerStatus,matchingState:envelope.matchingState,currentMatchUsed:current,allocations:Object.freeze(allocations),businessCents:owned.toString(),excludedPersonalCents:excluded.toString(),unknownCents:unclassified.toString(),matchedCustodyCents:custody.toString(),matchedPersonalFundingCents:funding.toString(),documentedAllocationsCovered:complete||personalOnly});
 });
 return Object.freeze({businessId,channelId:plan.channelId,fromExclusiveOn:plan.fromExclusiveOn,throughOn:plan.throughOn,coverageScope:'retained_channel_evidence' as const,sourceInventorySha256:plan.sourceInventorySha256,envelopes:Object.freeze(envelopes),allocationCount,
  totals:Object.freeze({documentedBusinessCents:business.toString(),excludedPersonalCents:personal.toString(),unknownCents:unknown.toString(),matchedCustodyCents:matchedCustody.toString(),matchedPersonalFundingCents:matchedFunding.toString(),unresolvedBusinessMagnitudeCents:unresolvedMagnitude.toString()}),
  retainedCanonicalIdentitiesUnique:true as const,documentedAllocationCoverageVerified:envelopes.every(row=>row.documentedAllocationsCovered),unresolvedEnvelopeIds:Object.freeze(envelopes.filter(row=>!row.documentedAllocationsCovered).map(row=>row.envelopeId)),
  crossIdentityAliasReviewImplemented:false as const,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}
