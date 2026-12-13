import {customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {parseOwnerCustodyIntervalOpening} from './owner-custody-interval-opening.ts';
import {parseOwnerCustodyIntervalRequest} from './owner-custody-interval-boundaries.ts';
import {parseOwnerExternalAliasResult} from './owner-external-alias-contract.ts';
import {reviewOwnerCustodyIntervalCoverage} from './owner-custody-interval-coverage.ts';
import {prepareOwnerCustodyIntervalGraph,reviewOwnerCustodyIntervalGraph} from './owner-custody-interval-graph.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INTERVAL_ALIASES_REQUIRED');}
function prepareAliasReview(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,sourceWindow?:'initial_cutover_source'){
 require(value!==null&&typeof value==='object'&&!Array.isArray(value));const raw=value as Record<string,unknown>;
 require(raw.schemaVersion===5&&raw.aliasSourceRead===true&&customerVersion(raw.aliasSequence,true)&&Array.isArray(raw.aliasActions)&&raw.aliasActions.length<=10000);
 const {aliasActions,aliasSequence,aliasSourceRead:read,...prior}=raw;require(read===true);const view={...prior,schemaVersion:4},base=parseOwnerCustodyIntervalOpening(view,businessId,request,sourceWindow);
 const canonicalIds=new Set<string>();for(const envelope of base.matching){const snapshot=envelope.snapshot,key=JSON.stringify([base.channelId,snapshot.channel.providerNamespace,snapshot.receipt.identity.namespace,snapshot.receipt.identity.id]);require(!canonicalIds.has(key));canonicalIds.add(key);}
 const ids=new Set<string>();let previous=0n;
 const actions=(aliasActions as unknown[]).map(action=>{
  require(action!==null&&typeof action==='object'&&!Array.isArray(action));const row=action as Record<string,unknown>,result=parseOwnerExternalAliasResult({state:'committed',receipt:row},businessId,{operationId:row.operationId,recoveryEpoch:row.recoveryEpoch,actionId:row.actionId,actionKind:row.actionKind});
  require(result.state==='committed'&&!ids.has(result.receipt.actionId)&&BigInt(result.receipt.sequence)>previous&&BigInt(result.receipt.sequence)<=BigInt(aliasSequence as string));ids.add(result.receipt.actionId);previous=BigInt(result.receipt.sequence);
  require(base.matching.some(envelope=>envelope.envelopeId===result.receipt.aliasEnvelopeId)&&base.matching.some(envelope=>envelope.envelopeId===result.receipt.canonicalEnvelopeId));return result.receipt;
 });
 const links=new Map<string,typeof actions[number]>(),released=new Set<string>();
 for(const action of actions){if(action.actionKind==='link')links.set(action.actionId,action);else{const target=links.get(action.targetLinkId!);require(target&&!released.has(target.actionId)&&target.aliasEnvelopeId===action.aliasEnvelopeId&&target.aliasRevisionId===action.aliasRevisionId&&target.canonicalEnvelopeId===action.canonicalEnvelopeId&&target.canonicalRevisionId===action.canonicalRevisionId);released.add(target.actionId);}}
 const active=[...links.values()].filter(row=>!released.has(row.actionId)),sources=new Set<string>();
 for(const link of active){require(!sources.has(link.aliasEnvelopeId));sources.add(link.aliasEnvelopeId);}
 const observations=active.map(link=>{
  require(!sources.has(link.canonicalEnvelopeId));const alias=base.matching.find(row=>row.envelopeId===link.aliasEnvelopeId)!,canonical=base.matching.find(row=>row.envelopeId===link.canonicalEnvelopeId)!;require(alias.activeMatch===null);
  const current=alias.snapshot.reference.revisionId===link.aliasRevisionId&&canonical.snapshot.reference.revisionId===link.canonicalRevisionId;
  if(current){const a=alias.snapshot.receipt.content,c=canonical.snapshot.receipt.content;require(a.providerStatus==='confirmed'&&c.providerStatus==='confirmed'&&a.externalOn===c.externalOn&&a.signedCents===c.signedCents&&alias.snapshot.unknownAllocationCount===0&&canonical.snapshot.unknownAllocationCount===0);
   const totals=(content:typeof a,scope:string)=>content.allocations.filter(row=>row.scope===scope).reduce((sum,row)=>sum+BigInt(row.signedCents),0n).toString();require(totals(a,'business')===totals(c,'business')&&totals(a,'personal')===totals(c,'personal')&&link.proof.signedCents===a.signedCents&&link.proof.externalOn===a.externalOn&&link.proof.businessCents===totals(a,'business')&&link.proof.excludedPersonalCents===totals(a,'personal'));}
  return Object.freeze({actionId:link.actionId,aliasEnvelopeId:link.aliasEnvelopeId,aliasRevisionId:link.aliasRevisionId,canonicalEnvelopeId:link.canonicalEnvelopeId,canonicalRevisionId:link.canonicalRevisionId,current,evidence:link.body.evidence,reason:link.body.reason,signedCents:link.proof.signedCents as string,ledgerEffectCents:'0' as const});
 });
 const ignored=new Set(observations.filter(row=>row.current).map(row=>row.aliasEnvelopeId));
 const checkedEnvelopeIds=new Set<string>(),invalidatedEnvelopeIds=new Set<string>();
 for(const envelope of base.matching){const match=envelope.activeMatch,review=match?.body.aliasReview;if(!match||!review)continue;checkedEnvelopeIds.add(envelope.envelopeId);require(BigInt(review.sequence)<=BigInt(aliasSequence as string));
  for(const id of review.linkIds){const link=links.get(id);require(link&&BigInt(link.sequence)<=BigInt(review.sequence)&&link.canonicalEnvelopeId===envelope.envelopeId&&link.canonicalRevisionId===match.revisionId&&!actions.some(action=>action.actionKind==='release'&&action.targetLinkId===id&&BigInt(action.sequence)<=BigInt(review.sequence)));
   if(!observations.some(row=>row.actionId===id&&row.current))invalidatedEnvelopeIds.add(envelope.envelopeId);
  }
 }
 const canonicalView={...view,envelopes:(raw.envelopes as Record<string,unknown>[]).filter(row=>!ignored.has(row.envelopeId as string))},coverage=reviewOwnerCustodyIntervalCoverage(canonicalView,businessId,request,{checkedEnvelopeIds,invalidatedEnvelopeIds},sourceWindow);
 const result=Object.freeze({...coverage,coverageScope:'retained_channel_evidence_with_explicit_aliases' as const,aliasSequence:aliasSequence as string,actions:Object.freeze(actions),duplicateObservations:Object.freeze(observations),aliasAffectedEnvelopeIds:Object.freeze([...invalidatedEnvelopeIds]),linkedObservationCount:ignored.size,retainedEnvelopeCount:base.matching.length,canonicalEnvelopeCount:coverage.envelopes.length,documentedAllocationCoverageVerified:coverage.documentedAllocationCoverageVerified&&observations.every(row=>row.current),unresolvedEnvelopeIds:Object.freeze([...new Set([...coverage.unresolvedEnvelopeIds,...observations.filter(row=>!row.current).map(row=>row.aliasEnvelopeId)])]),crossIdentityAliasReviewImplemented:true as const,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
 return {canonicalView,aliasReview:{checkedEnvelopeIds,invalidatedEnvelopeIds},coverage:result};
}
export function reviewOwnerCustodyIntervalAliases(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>){
 return prepareAliasReview(value,businessId,request).coverage;
}
// Both the timing form and its calculation use the same verified alias history.
// Keep the full wire5 source hash, including observations excluded from amounts.
export function prepareOwnerCustodyIntervalAliasGraph(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,sourceWindow?:'initial_cutover_source'){
 const prepared=prepareAliasReview(value,businessId,request,sourceWindow);
 const graph=prepareOwnerCustodyIntervalGraph(prepared.canonicalView,businessId,request,prepared.aliasReview,sourceWindow),unresolvedEnvelopeIds=Object.freeze([...new Set([...graph.unresolvedEnvelopeIds,...prepared.coverage.unresolvedEnvelopeIds])]);
 return Object.freeze({...graph,unresolvedEnvelopeIds,aliasSequence:prepared.coverage.aliasSequence,coverage:prepared.coverage});
}
export function reviewOwnerCustodyIntervalAliasGraph(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,decisions:unknown,sourceWindow?:'initial_cutover_source'){
 const prepared=prepareAliasReview(value,businessId,request,sourceWindow);
 require(decisions!==null&&typeof decisions==='object'&&!Array.isArray(decisions));
 const row=decisions as Record<string,unknown>;
 require(Object.keys(row).sort().join(',')==='aliasSequence,attestation,exceptions,sourceInventorySha256,timing'&&row.aliasSequence===prepared.coverage.aliasSequence&&row.sourceInventorySha256===prepared.coverage.sourceInventorySha256);
 const {aliasSequence,...graphDecisions}=row;
 const review=reviewOwnerCustodyIntervalGraph(prepared.canonicalView,businessId,request,graphDecisions,prepared.aliasReview,sourceWindow),coverage=prepared.coverage;
 const unresolvedEnvelopeIds=Object.freeze([...new Set([...review.unresolvedEnvelopeIds,...coverage.unresolvedEnvelopeIds])]);
 return Object.freeze({...review,aliasSequence:aliasSequence as string,coverage,unresolvedEnvelopeIds,currentMatchingReviewed:unresolvedEnvelopeIds.length===0,documentedAllocationCoverageVerified:coverage.documentedAllocationCoverageVerified,decisionCalculationVerified:review.suppliedArithmeticVerified&&unresolvedEnvelopeIds.length===0&&coverage.documentedAllocationCoverageVerified,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}
export async function readOwnerCustodyIntervalAliases(query:(sql:string,args:unknown[])=>Promise<unknown>,args:readonly unknown[],businessId:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const request=parseOwnerCustodyIntervalRequest(value);
 return reviewOwnerCustodyIntervalAliases(await query('SELECT crest_commands.read_fictional_owner_custody_interval_alias_inventory($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::date,$11::date) AS result',[...args,request.channelId,request.fromExclusiveOn,request.throughOn]),businessId,request);
}
