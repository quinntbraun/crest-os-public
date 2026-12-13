// Structural and arithmetic wire checks. Accept only after the server or browser
// has verified the actual PostgreSQL-jsonb digests; a hash string alone is not proof.
import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseOwnerCustodyCutoverBoundaryWire} from './owner-custody-cutover-boundary-contract.ts';
import {prepareOwnerCustodyIntervalAliasGraph,reviewOwnerCustodyIntervalAliasGraph} from './owner-custody-interval-aliases.ts';
import {reviewOwnerCustodyInitialInterval} from './owner-custody-interval-review.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INITIAL_INTERVAL_REQUIRED');}
export function parseOwnerCustodyInitialIntervalRequest(value:unknown){
 require(exact(value,['channelId','throughOn'])&&customerUuid(value.channelId)&&customerDate(value.throughOn));return Object.freeze({channelId:value.channelId,throughOn:value.throughOn});
}
function prepare(value:unknown,businessId:string,input:unknown){
 const request=parseOwnerCustodyInitialIntervalRequest(input);
 require(exact(value,['schemaVersion','purpose','businessId','channelId','throughOn','cutoverBoundary','intervalSource','sourceInventorySha256'])&&value.schemaVersion===6&&value.purpose==='owner.custody.initial.interval.inventory'&&value.businessId===businessId&&value.channelId===request.channelId&&value.throughOn===request.throughOn);
 const sourceInventorySha256=value.sourceInventorySha256;require(typeof sourceInventorySha256==='string'&&/^[a-f0-9]{64}$/.test(sourceInventorySha256));
 const cutover=parseOwnerCustodyCutoverBoundaryWire(value.cutoverBoundary,businessId,request.channelId);
 // Intraday cuts require a complete transaction roster; date-only evidence must
 // never silently decide which side of an intraday boundary a debit belongs to.
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:cutover.timeZone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(cutover.cutoverAt));
 require(['hour','minute','second'].every(type=>parts.find(part=>part.type===type)?.value==='00')&&!/\.(\d*[1-9]\d*)/.test(cutover.cutoverAt));
 // The explicit source-window mode permits coincident day-end controls only
 // inside this verified initial wrapper; normal saved reviews remain exclusive.
 require(cutover.cutoverOn<=request.throughOn);
 const interval={channelId:request.channelId,fromExclusiveOn:cutover.cutoverOn,throughOn:request.throughOn},raw=value.intervalSource;
 require(raw!==null&&typeof raw==='object'&&!Array.isArray(raw));const source=raw as Record<string,unknown>;require(typeof source.sourceInventorySha256==='string'&&/^[a-f0-9]{64}$/.test(source.sourceInventorySha256));
 const plan=prepareOwnerCustodyIntervalAliasGraph(raw,businessId,interval,'initial_cutover_source');
 require(plan.ownerId===cutover.ownerId&&plan.accountId===cutover.accountId&&plan.opening.id===cutover.cutoverId&&plan.opening.approvalId===cutover.approvalId&&plan.opening.eventId===cutover.eventId&&plan.opening.sourceSha256===cutover.openingSourceSha256&&plan.opening.planSha256===cutover.openingPlanSha256&&BigInt(plan.financeSequence)>=BigInt(cutover.openingCommitSequence));
 require(Array.isArray(source.movements)&&source.movements.every(row=>row!==null&&typeof row==='object'&&!Array.isArray(row)&&'financeSequence' in row&&'flow' in row&&'effectiveOn' in row&&(row.flow==='opening'?row.financeSequence===cutover.openingCommitSequence:BigInt(row.financeSequence as string)>BigInt(cutover.openingCommitSequence)&&String(row.effectiveOn)>=cutover.cutoverOn)));
 return {raw,request,interval,plan,cutover,sourceInventorySha256:sourceInventorySha256 as string};
}
export function prepareOwnerCustodyInitialIntervalWire(value:unknown,businessId:string,input:unknown){
 const {plan,cutover,sourceInventorySha256,request}=prepare(value,businessId,input);
 const change=plan.components.filter(row=>row.effectiveOn>=cutover.cutoverOn&&row.effectiveOn<=request.throughOn).reduce((sum,row)=>sum+BigInt(row.signedCents),0n);
 require(change===BigInt(plan.end.bookCents)-BigInt(cutover.boundary.bookCents));
 return Object.freeze({businessId,channelId:request.channelId,throughOn:request.throughOn,cutover,sourceInventorySha256,aliasSequence:plan.aliasSequence,components:plan.components,timingEvidenceRequired:plan.timingEvidenceRequired,coverage:plan.coverage,initialBookChangeVerified:true as const,sourceCompletenessVerified:false as const,closeAuthorized:false as const});
}
export function reviewOwnerCustodyInitialIntervalSourcesWire(value:unknown,businessId:string,input:unknown,decisions:unknown){
 const prepared=prepare(value,businessId,input),{plan,cutover}=prepared;
 require(exact(decisions,['aliasSequence','sourceInventorySha256','attestation','timing','exceptions'])&&decisions.sourceInventorySha256===prepared.sourceInventorySha256);
 const checked=reviewOwnerCustodyIntervalAliasGraph(prepared.raw,businessId,prepared.interval,{...decisions,sourceInventorySha256:plan.sourceInventorySha256},'initial_cutover_source');
 const controls=(row:{bookCents:string;remainingLotCents:string;controlBalanceCents:string})=>({bookCents:row.bookCents,remainingLotCents:row.remainingLotCents,controlBalanceCents:row.controlBalanceCents});
 const review=reviewOwnerCustodyInitialInterval({schemaVersion:2,businessId,ownerId:plan.ownerId,channelId:plan.channelId,accountId:plan.accountId,cutover:{kind:'approved_opening_before_activity',on:cutover.cutoverOn,openingId:cutover.cutoverId,openingCommitSequence:cutover.openingCommitSequence,sourceSha256:cutover.sourceSha256},throughOn:plan.throughOn,financeSequence:plan.financeSequence,evidenceSequence:plan.evidenceSequence,matchingSequence:plan.matchingSequence,sourceInventorySha256:prepared.sourceInventorySha256,opening:{kind:'approved_opening',id:plan.opening.id,sourceSha256:plan.opening.sourceSha256},start:controls(cutover.boundary),end:controls(plan.end),attestation:checked.attestation,movements:checked.movements,exceptions:checked.exceptions});
 return Object.freeze({...review,aliasSequence:plan.aliasSequence,coverage:plan.coverage,currentMatchingReviewed:checked.currentMatchingReviewed,decisionCalculationVerified:review.suppliedArithmeticVerified&&checked.currentMatchingReviewed&&plan.coverage.documentedAllocationCoverageVerified,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}
