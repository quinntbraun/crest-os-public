import {createHash} from 'node:crypto';
import {preparePeriodCloseReviewPolicy} from './period-close-review-policy.ts';
export {periodCloseRequirements,periodCloseExceptionKinds} from './period-close-review-policy.ts';
// Capture time is visible but excluded from economic evidence hashes.
export function preparePeriodCloseReview(...args:Parameters<typeof preparePeriodCloseReviewPolicy>){
 const {core,reportContent}=preparePeriodCloseReviewPolicy(...args);
 const review=Object.freeze({...core,reportSha256:createHash('sha256').update(JSON.stringify(reportContent)).digest('hex'),lockAuthorized:false as const,lockPerformed:false as const,completeBooks:false as const});
 return Object.freeze({...review,reviewSha256:createHash('sha256').update(JSON.stringify({...review,basis:{...core.basis,report:reportContent}})).digest('hex')});
}
