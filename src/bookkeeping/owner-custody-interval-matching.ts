import {customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseOwnerCustodyIntervalBoundaries,parseOwnerCustodyIntervalRequest} from './owner-custody-interval-boundaries.ts';
import {parseOwnerExternalEvidenceSnapshot} from './owner-external-evidence-workspace-contract.ts';
import {parseOwnerExternalMatchReference,parseOwnerExternalMatchResult} from './owner-external-match-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INTERVAL_MATCHING_REQUIRED');}
const aggregate=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]{0,79})$/.test(value);
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export function parseOwnerCustodyIntervalMatching(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,sourceWindow?:'initial_cutover_source'){
 require(value!==null&&typeof value==='object'&&!Array.isArray(value)&&'schemaVersion' in value&&value.schemaVersion===3);
 // Version3 deliberately retains version2 boundary fields. Only this explicit
 // version is normalized; earlier/future matching protocols remain refused.
 const base=parseOwnerCustodyIntervalBoundaries({...value,schemaVersion:2},businessId,request,sourceWindow),input=value as Record<string,unknown>;
 require(Array.isArray(input.envelopes)&&input.envelopes.length<=1000);const ids=new Set<string>();
 const matching=input.envelopes.map(row=>{
  require(exact(row,['envelopeId','snapshot','activeMatch','revisionMatchState','correctionAffectedMatch','affectedCents','claims','matchingState'])&&customerUuid(row.envelopeId)&&!ids.has(row.envelopeId)&&typeof row.correctionAffectedMatch==='boolean'&&aggregate(row.affectedCents)&&Array.isArray(row.claims)&&row.claims.length<=1000);ids.add(row.envelopeId);
  const snapshot=parseOwnerExternalEvidenceSnapshot(row.snapshot,businessId);require(snapshot.reference.envelopeId===row.envelopeId&&snapshot.receipt.channelId===base.channelId);
  let active=null;
  if(row.activeMatch!==null){
   require(row.activeMatch!==null&&typeof row.activeMatch==='object'&&!Array.isArray(row.activeMatch));const raw=row.activeMatch as Record<string,unknown>;
   const reference=parseOwnerExternalMatchReference({kind:raw.actionKind,operationId:raw.operationId,recoveryEpoch:raw.recoveryEpoch,actionId:raw.actionId}),result=parseOwnerExternalMatchResult({state:'committed',receipt:raw},businessId,reference);
   require(result.state==='committed'&&result.receipt.actionKind==='match'&&result.receipt.envelopeId===row.envelopeId&&BigInt(result.receipt.sequence)<=BigInt(base.matchingSequence)&&BigInt(result.receipt.body.expectedFinanceSequence)<=BigInt(base.financeSequence));active=result.receipt;
  }
  require(row.claims.length===(active?.body.slices.length??0));let affected=0n;
  const claims=row.claims.map((claim,index)=>{
   const original=active?.body.slices[index];
   require(original&&exact(claim,['componentKind','componentId','componentOffsetCents','cents','currentSourceSha256','affectedCents','affectedRanges'])&&claim.componentKind===original.componentKind&&claim.componentId===original.componentId&&claim.componentOffsetCents===original.componentOffsetCents&&claim.cents===original.cents&&hash(claim.currentSourceSha256)&&aggregate(claim.affectedCents)&&Array.isArray(claim.affectedRanges)&&claim.affectedRanges.length<=1000);
   const start=BigInt(original.componentOffsetCents),stop=start+BigInt(original.cents);let previous=start,total=0n;
   const ranges=claim.affectedRanges.map(part=>{require(exact(part,['offsetCents','cents'])&&customerVersion(part.offsetCents,true)&&customerVersion(part.cents));const from=BigInt(part.offsetCents),to=from+BigInt(part.cents);require(from>=previous&&to<=stop&&claim.componentKind==='custody_movement');previous=to;total+=BigInt(part.cents);return Object.freeze({offsetCents:part.offsetCents,cents:part.cents});});
   require(total.toString()===claim.affectedCents);affected+=total;
   return Object.freeze({componentKind:original.componentKind,componentId:original.componentId,componentOffsetCents:original.componentOffsetCents,cents:original.cents,currentSourceSha256:claim.currentSourceSha256,affectedCents:claim.affectedCents,affectedRanges:Object.freeze(ranges)});
  });
  require(affected.toString()===row.affectedCents&&row.correctionAffectedMatch===(affected>0n));
  const revisionState=active===null?'unmatched' as const:active.revisionId===snapshot.reference.revisionId?'active' as const:'stale' as const;
  const state=active===null?'unmatched' as const:affected>0n?'source_changed' as const:revisionState;
  require(row.revisionMatchState===revisionState&&row.matchingState===state);
  return Object.freeze({envelopeId:row.envelopeId,snapshot,activeMatch:active,revisionMatchState:revisionState,matchingState:state,correctionAffectedMatch:affected>0n,affectedCents:affected.toString(),claims:Object.freeze(claims),reviewNeeded:state!=='active'||snapshot.reviewNeeded});
 });
 return Object.freeze({...base,matching:Object.freeze(matching),unresolvedRetainedEnvelopeCount:matching.filter(row=>row.reviewNeeded).length,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}
export async function readOwnerCustodyIntervalMatching(query:(sql:string,args:unknown[])=>Promise<unknown>,args:readonly unknown[],businessId:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const request=parseOwnerCustodyIntervalRequest(value);
 const result=await query('SELECT crest_commands.read_fictional_owner_custody_interval_matching_inventory($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::date,$11::date) AS result',[...args,request.channelId,request.fromExclusiveOn,request.throughOn]);
 return parseOwnerCustodyIntervalMatching(result,businessId,request);
}
