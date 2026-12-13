import 'server-only';
import type {ProductionCapability} from './production-capabilities.ts';

export type ProductionReleaseScope='scheduling'|'complete';

// Owner-approved first live scope. This policy is part of the application build,
// never an environment, browser or private-profile feature override.
export const schedulingReleaseCapabilities=Object.freeze([
 'customers','vehicles','associations','leads','leadFollowUps','leadMatchReview','leadConversions','operationResolution',
 'contactImports','catalog','quotes','quoteReview','quoteCommercial','appointmentHolds','quoteAmendments','quoteAmendmentAcceptance',
 'scheduling','recordJobHistory','customerProfiles','businessExports'
] as const satisfies readonly ProductionCapability[]);

export function productionReleaseScope(release:unknown):ProductionReleaseScope|null{
 if(!release||typeof release!=='object'||Array.isArray(release))return null;
 const value=Object.hasOwn(release,'productionScope')?(release as Record<string,unknown>).productionScope:'scheduling';
 return value==='scheduling'||value==='complete'?value:null;
}

export function productionScopeAllows(scope:ProductionReleaseScope,capability:ProductionCapability){
 return scope==='complete'||schedulingReleaseCapabilities.some(allowed=>allowed===capability);
}
