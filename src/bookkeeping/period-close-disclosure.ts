import type {closeWorkDisclosureForReview} from './period-close-work-disclosure-contract.ts';
import type {parseCloseCostReviewRegister} from './period-close-cost-review-contract.ts';

// The combined evidence binds the complete closing source fingerprint, which
// already contains both registers. This avoids a second independent hash format.
export function mergePeriodCloseDisclosures(work:ReturnType<typeof closeWorkDisclosureForReview>,costs:ReturnType<typeof parseCloseCostReviewRegister>|null,sourceSha256:string){
 if(!costs)return work;
 if(!/^[a-f0-9]{64}$/.test(sourceSha256))throw Error('PERIOD_CLOSE_DISCLOSURE_REQUIRED');
 const ids=[...(work?.exceptionIds??[]),...costs.rows.filter(row=>row.disclosureApproved).map(row=>row.itemOperationId)];
 if(new Set(ids).size!==ids.length)throw Error('PERIOD_CLOSE_DISCLOSURE_REQUIRED');if(ids.length===0)return null;
 return Object.freeze({exceptionIds:Object.freeze(ids.sort()),reason:'Explicit owner billing and cost disclosures retained in the review registers.',evidence:Object.freeze({reference:'Retained billing and cost review decisions',sha256:sourceSha256})});
}
