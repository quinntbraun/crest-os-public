import {confirmedUnmatchedPersonalObservation} from './owner-external-personal-observation.ts';
import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseOwnerCustodyIntervalOpening} from './owner-custody-interval-opening.ts';
import type {parseOwnerCustodyIntervalRequest} from './owner-custody-interval-boundaries.ts';
import {reviewOwnerCustodyInterval,reviewOwnerCustodyIntervalSourceWindow} from './owner-custody-interval-review.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INTERVAL_GRAPH_REQUIRED');}
type Evidence=Readonly<{reference:string;sha256:string}>;
type External=Readonly<{envelopeId:string;revisionId:string;allocationId:string;allocationOffsetCents:string;externalOn:string;providerStatus:'confirmed'}>;
type Settlement=Readonly<{offsetCents:string;cents:string;external:External|null;expectedClearOn:string|null;evidence:Evidence|null}>;
type Component=Readonly<{id:string;kind:'custody_movement'|'receipt_gross'|'receipt_fee'|'noncash';eventId:string;sourceSha256:string;effectiveOn:string;signedCents:string;flow:'external'|'noncash';evidence:Evidence;settlements:readonly Settlement[]}>;
// Build the arithmetic graph from the checked database inventory. The owner can
// supply only missing timing evidence, never amounts, source identities or matches.
export function prepareOwnerCustodyIntervalGraph(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,aliasReview?:Readonly<{checkedEnvelopeIds:ReadonlySet<string>;invalidatedEnvelopeIds:ReadonlySet<string>}>,sourceWindow?:'initial_cutover_source'){
 const parsed=parseOwnerCustodyIntervalOpening(value,businessId,request,sourceWindow),raw=value as Record<string,unknown>;
 require(parsed.matching.every(row=>!row.activeMatch?.body.aliasReview||aliasReview?.checkedEnvelopeIds.has(row.envelopeId)));
 require(!aliasReview||[...aliasReview.invalidatedEnvelopeIds].every(id=>aliasReview.checkedEnvelopeIds.has(id)&&parsed.matching.some(row=>row.envelopeId===id)));
 const base={...parsed,matching:parsed.matching.map(row=>aliasReview?.invalidatedEnvelopeIds.has(row.envelopeId)?{...row,matchingState:'alias_changed' as const,reviewNeeded:true}:row)};
 const rows=raw.movements as Record<string,unknown>[],components:Component[]=[],replaced=new Set<string>(),ids=new Set<string>();
 const proof=(id:string,sha256:string):Evidence=>Object.freeze({reference:'Recorded custody source '+id,sha256});
 const append=(row:Omit<Component,'settlements'>)=>{require(!ids.has(row.id));ids.add(row.id);components.push(Object.freeze({...row,settlements:Object.freeze([])}));};
 for(const receipt of base.receipts){
  if(receipt.custodyMovementId!==null)replaced.add(receipt.custodyMovementId);
  require(receipt.attributionComplete&&!receipt.zeroNetEvidenceMissing);
  for(const part of receipt.components){
   const source=part.kind==='custody_movement'?rows.find(row=>row.id===part.id)?.sourceSha256:part.kind==='receipt_fee'?receipt.fees.find(fee=>fee.id===part.id)?.sourceSha256:base.sourceInventorySha256;
   require(typeof source==='string');append({...part,sourceSha256:source,flow:'external',evidence:proof(part.id,source)});
  }
 }
 let openingMovements=0;
 for(const row of rows){
  if(replaced.has(row.id as string))continue;
  if(row.flow==='opening'){require(row.cause==='opening'&&row.eventId===base.opening.eventId&&row.effectiveOn===base.opening.on&&String(row.effectiveOn)<=base.fromExclusiveOn);openingMovements++;continue;}
  require(row.flow==='external'||row.flow==='noncash_designation');
  append({id:row.id as string,kind:row.flow==='external'?'custody_movement':'noncash',eventId:row.eventId as string,sourceSha256:row.sourceSha256 as string,effectiveOn:row.effectiveOn as string,signedCents:row.direction==='increase'?row.cents as string:(-BigInt(row.cents as string)).toString(),flow:row.flow==='external'?'external':'noncash',evidence:proof(row.id as string,row.sourceSha256 as string)});
 }
 // Only active, unchanged, confirmed evidence supplies clearing dates. Old
 // revisions/corrected matches remain explicit unresolved review items.
 const byComponent=new Map<string,Settlement[]>(),unresolved=base.matching.filter(row=>row.reviewNeeded&&!confirmedUnmatchedPersonalObservation(row.snapshot,row.activeMatch)).map(row=>row.envelopeId),personalRanges=new Map<string,{from:bigint;to:bigint}[]>(),usedAllocation=new Map<string,{from:bigint;to:bigint}[]>();
 let auxiliaryClaims=0;
 for(const envelope of base.matching){
  if(envelope.reviewNeeded||envelope.matchingState!=='active'||!envelope.activeMatch)continue;
  const content=envelope.snapshot.receipt.content;
  for(const slice of envelope.activeMatch.body.slices){
   if(slice.componentKind==='personal_funding'){
    const source=base.fundingBridge.find(row=>row.id===slice.componentId),allocation=content.allocations.find(row=>row.id===slice.allocationId);require(source&&allocation?.scope==='business'&&BigInt(allocation.signedCents)<0n&&content.providerStatus==='confirmed');
    const from=BigInt(slice.componentOffsetCents),to=from+BigInt(slice.cents),allocationStart=BigInt(slice.allocationOffsetCents);require(to<=BigInt(source.personalCents)&&allocationStart+BigInt(slice.cents)<=-BigInt(allocation.signedCents));
    const ranges=personalRanges.get(source.id)??[];ranges.push({from,to});personalRanges.set(source.id,ranges);
    const key=envelope.envelopeId+':'+envelope.snapshot.reference.revisionId+':'+allocation.id,used=usedAllocation.get(key)??[];used.push({from:allocationStart,to:allocationStart+BigInt(slice.cents)});usedAllocation.set(key,used);auxiliaryClaims++;continue;
   }
   const component=components.find(row=>row.kind===slice.componentKind&&row.id===slice.componentId);
   require(component&&component.flow==='external');
   const allocation=content.allocations.find(row=>row.id===slice.allocationId);require(allocation?.scope==='business'&&content.providerStatus==='confirmed'&&BigInt(component.signedCents)*BigInt(allocation.signedCents)>0n);
   require(BigInt(slice.allocationOffsetCents)+BigInt(slice.cents)<=(BigInt(allocation.signedCents)<0n?-BigInt(allocation.signedCents):BigInt(allocation.signedCents)));
   const key=component.kind+':'+component.id,list=byComponent.get(key)??[];
   const atEnd=(component.effectiveOn<=base.throughOn?1:0)-(content.externalOn<=base.throughOn?1:0);
   list.push(Object.freeze({offsetCents:slice.componentOffsetCents,cents:slice.cents,external:Object.freeze({envelopeId:envelope.envelopeId,revisionId:envelope.snapshot.reference.revisionId,allocationId:slice.allocationId,allocationOffsetCents:slice.allocationOffsetCents,externalOn:content.externalOn,providerStatus:'confirmed'}),expectedClearOn:atEnd===0?null:component.effectiveOn>content.externalOn?component.effectiveOn:content.externalOn,evidence:allocation.evidence}));byComponent.set(key,list);
  }
 }
 const gaps:Readonly<{movementId:string;offsetCents:string;cents:string}>[]=[];let ignoredFuture=0;
 const graph:Component[]=[];
 for(const component of components){
  if(component.flow==='noncash'){if(component.effectiveOn<=base.throughOn)graph.push(component);else ignoredFuture++;continue;}
  const list=(byComponent.get(component.kind+':'+component.id)??[]).sort((a,b)=>BigInt(a.offsetCents)<BigInt(b.offsetCents)?-1:1);
  if(component.effectiveOn>base.throughOn&&!list.some(part=>part.external!.externalOn<=base.throughOn)){ignoredFuture++;continue;}
  const magnitude=BigInt(component.signedCents)<0n?-BigInt(component.signedCents):BigInt(component.signedCents),partitions:Settlement[]=[];let cursor=0n;
  function gap(from:bigint,to:bigint){if(to===from)return;const relevant=component.effectiveOn<=base.throughOn,part={offsetCents:from.toString(),cents:(to-from).toString(),external:null,expectedClearOn:null,evidence:relevant?null:component.evidence};partitions.push(Object.freeze(part));if(relevant)gaps.push(Object.freeze({movementId:component.id,offsetCents:part.offsetCents,cents:part.cents}));}
  for(const part of list){const start=BigInt(part.offsetCents),stop=start+BigInt(part.cents);require(start>=cursor&&stop<=magnitude);gap(cursor,start);partitions.push(part);cursor=stop;
   const ref=part.external!,key=ref.envelopeId+':'+ref.revisionId+':'+ref.allocationId,ranges=usedAllocation.get(key)??[];ranges.push({from:BigInt(ref.allocationOffsetCents),to:BigInt(ref.allocationOffsetCents)+BigInt(part.cents)});usedAllocation.set(key,ranges);
  }
  gap(cursor,magnitude);graph.push(Object.freeze({...component,settlements:Object.freeze(partitions)}));
 }
 for(const ranges of [...usedAllocation.values(),...personalRanges.values()]){ranges.sort((a,b)=>a.from<b.from?-1:1);let end=0n;for(const range of ranges){require(range.from>=end);end=range.to;}}
 const bookChange=graph.filter(row=>row.effectiveOn>base.fromExclusiveOn&&row.effectiveOn<=base.throughOn).reduce((sum,row)=>sum+BigInt(row.signedCents),0n);
 require(bookChange===BigInt(base.end.bookCents)-BigInt(base.start.bookCents));
 return Object.freeze({...base,components:Object.freeze(graph),timingEvidenceRequired:Object.freeze(gaps),unresolvedEnvelopeIds:Object.freeze(unresolved),auxiliaryPersonalFundingClaims:auxiliaryClaims,openingMovementCount:openingMovements,ignoredFutureComponentCount:ignoredFuture,retainedGraphBookChangeVerified:true as const,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}
export function reviewOwnerCustodyIntervalGraph(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,decisions:unknown,aliasReview?:Parameters<typeof prepareOwnerCustodyIntervalGraph>[3],sourceWindow?:'initial_cutover_source'){
 const plan=prepareOwnerCustodyIntervalGraph(value,businessId,request,aliasReview,sourceWindow);
 require(exact(decisions,['sourceInventorySha256','attestation','timing','exceptions'])&&decisions.sourceInventorySha256===plan.sourceInventorySha256&&Array.isArray(decisions.timing)&&decisions.timing.length===plan.timingEvidenceRequired.length);
 const seen=new Set<string>(),timing=new Map<string,{expectedClearOn:string;evidence:Evidence}>();
 for(const row of decisions.timing){
  require(exact(row,['movementId','offsetCents','cents','expectedClearOn','evidence'])&&customerUuid(row.movementId)&&typeof row.offsetCents==='string'&&typeof row.cents==='string'&&customerDate(row.expectedClearOn)&&row.expectedClearOn>plan.throughOn&&exact(row.evidence,['reference','sha256'])&&financeAccountReviewReason(row.evidence.reference)&&typeof row.evidence.sha256==='string'&&/^[a-f0-9]{64}$/.test(row.evidence.sha256));
  const gap=plan.timingEvidenceRequired.find(part=>part.movementId===row.movementId&&part.offsetCents===row.offsetCents&&part.cents===row.cents),key=row.movementId+':'+row.offsetCents;require(gap&&!seen.has(key));seen.add(key);timing.set(key,{expectedClearOn:row.expectedClearOn,evidence:{reference:row.evidence.reference,sha256:row.evidence.sha256}});
 }
 const boundary=(row:typeof plan.start)=>({bookCents:row.bookCents,remainingLotCents:row.remainingLotCents,controlBalanceCents:row.controlBalanceCents});
 const movements=plan.components.map(component=>({...component,settlements:component.settlements.map(part=>{if(part.external!==null||component.effectiveOn>plan.throughOn&&part.evidence!==null)return part;const decision=timing.get(component.id+':'+part.offsetCents);require(decision);return {...part,...decision};})}));
 const review=(sourceWindow==='initial_cutover_source'?reviewOwnerCustodyIntervalSourceWindow:reviewOwnerCustodyInterval)({schemaVersion:1,businessId,ownerId:plan.ownerId,channelId:plan.channelId,accountId:plan.accountId,fromExclusiveOn:plan.fromExclusiveOn,throughOn:plan.throughOn,financeSequence:plan.financeSequence,evidenceSequence:plan.evidenceSequence,matchingSequence:plan.matchingSequence,sourceInventorySha256:plan.sourceInventorySha256,opening:{kind:'approved_opening',id:plan.opening.id,sourceSha256:plan.opening.sourceSha256},start:boundary(plan.start),end:boundary(plan.end),attestation:decisions.attestation,movements,exceptions:decisions.exceptions});
 return Object.freeze({...review,unresolvedEnvelopeIds:plan.unresolvedEnvelopeIds,currentMatchingReviewed:plan.unresolvedEnvelopeIds.length===0,retainedGraphBookChangeVerified:true as const,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}
