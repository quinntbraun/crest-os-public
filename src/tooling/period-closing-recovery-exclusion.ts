import 'server-only';
import {verifiedRecoveryRuntimeFenceCoverage} from './recovery-runtime-fence.ts';
import {verifiedPeriodClosing168TargetFence} from './recovery-restored-fence.ts';
import {periodClosingExclusionIdentityMatches} from './period-closing-exclusion-identity.ts';

type Exclusion=Readonly<{sourceCoverage:unknown;targetFence:unknown;incidentId:string;pointId:string}>;
const exclusions=new WeakMap<object,Exclusion>();
export function verifiedPeriodClosing168RecoveryExclusion(value:unknown){const result=value&&typeof value==='object'?exclusions.get(value):undefined;if(!result)throw Error('PERIOD_CLOSING_RECOVERY_EXCLUSION_REQUIRED');return result;}
// Joins observed source and target controls; it does not lease their state or
// authorize startup. Fresh live rechecks and provider/key custody remain required.
export function bindPeriodClosing168RecoveryExclusion(input:Readonly<{sourceCoverage:unknown;targetFence:unknown}>){
 try{
  const sourceCoverage=input.sourceCoverage,targetFence=input.targetFence,source=verifiedRecoveryRuntimeFenceCoverage(sourceCoverage),target=verifiedPeriodClosing168TargetFence(targetFence);
  if(!periodClosingExclusionIdentityMatches(source.receipt,target))throw Error('IDENTITY_REQUIRED');
  const evidence=Object.freeze({profile:'crest.held-period-closing168-recovery-exclusion.v1' as const,sourceAndTargetIdentitiesBound:true as const,knownSourceRuntimeClosureObserved:true as const,targetWriteFenceAcknowledged:true as const,liveStateLeaseHeld:false as const,allRuntimeCredentialsFenced:false as const,providerSessionsRevoked:false as const,keyAndConfigurationCustodyVerified:false as const,independentCustodyVerified:false as const,normalRecoveryAdmitted:false as const,applicationStarted:false as const,reopenAuthorized:false as const});
  const result=Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw Error('PERIOD_CLOSING_RECOVERY_EXCLUSION_PRIVATE');}});
  exclusions.set(result,Object.freeze({sourceCoverage,targetFence,incidentId:source.receipt.incidentId,pointId:source.receipt.pointId}));return result;
 }catch{throw Error('PERIOD_CLOSING_RECOVERY_EXCLUSION_REQUIRED');}
}
