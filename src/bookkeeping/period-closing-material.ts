import {parsePeriodCloseSourceConfirmation} from './period-closing-contract.ts';
import type {preparePeriodCloseReview} from './period-close-review.ts';
// Shared evidence formatting. Only the server's verified snapshot/plan wrappers
// confer process-local capabilities; this formatter grants no write authority.
export function periodClosingMaterial(review:ReturnType<typeof preparePeriodCloseReview>,confirmation:unknown,typedWorkspaceSourceSha256:string){
 const approved=parsePeriodCloseSourceConfirmation(confirmation),basis=review.basis;
 if(approved.sourceSha256!==basis.sourceSha256||!/^[a-f0-9]{64}$/.test(typedWorkspaceSourceSha256))throw Error('PERIOD_CLOSING_PLAN_REQUIRED');
 const evidence=Object.freeze({profile:'crest.period-closing-plan.v1' as const,businessId:basis.businessId,periodId:basis.period.id,expectedGeneration:basis.period.generation,sourceSnapshotSha256:basis.sourceSha256,typedWorkspaceSourceSha256,confirmation:approved,review,kind:review.kind,state:review.state==='review_ready'?'ready' as const:'blocked' as const,lockAuthorized:false as const,lockPerformed:false as const,completeBooks:false as const});
 const report=Object.fromEntries(Object.entries(basis.report).filter(([key])=>key!=='observedAt'));
 const material=Object.freeze({...evidence,review:Object.freeze({...review,basis:Object.freeze({...basis,report:Object.freeze(report)})})});
 return Object.freeze({evidence,material});
}
export function periodClosingPlanSummary(evidence:ReturnType<typeof periodClosingMaterial>['evidence'],planSha256:string){
 return Object.freeze({profile:evidence.profile,businessId:evidence.businessId,periodId:evidence.periodId,expectedGeneration:evidence.expectedGeneration,sourceSnapshotSha256:evidence.sourceSnapshotSha256,planSha256,kind:evidence.kind,state:evidence.state,blockers:evidence.review.blockers,ownerDeclaredSourceCompleteness:true as const,externalCoverageIndependentlyVerified:false as const,lockAuthorized:false as const,lockPerformed:false as const,completeBooks:false as const});
}
