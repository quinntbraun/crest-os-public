import {customerUuid,customerDate,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parsePeriodCloseOwnerWorkspace} from '../bookkeeping/period-close-owner-workspace-contract.ts';
import {parsePeriodCloseSourceConfirmation} from '../bookkeeping/period-closing-contract.ts';
import {preparePeriodCloseReviewPolicy} from '../bookkeeping/period-close-review-policy.ts';
import {periodClosingMaterial,periodClosingPlanSummary} from '../bookkeeping/period-closing-material.ts';
import {postgresJsonb} from '../bookkeeping/postgres-jsonb.ts';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_REVIEW_REQUIRED');}
async function sha(content:string){const bytes=new TextEncoder().encode(content);try{return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');}finally{bytes.fill(0);}}
async function reviewWithHashes(...args:Parameters<typeof preparePeriodCloseReviewPolicy>){
 const {core,reportContent}=preparePeriodCloseReviewPolicy(...args);
 const review=Object.freeze({...core,reportSha256:await sha(JSON.stringify(reportContent)),lockAuthorized:false as const,lockPerformed:false as const,completeBooks:false as const});
 return Object.freeze({...review,reviewSha256:await sha(JSON.stringify({...review,basis:{...core.basis,report:reportContent}}))});
}
export async function parsePeriodClosingBrowserReview(input:unknown,businessId:string,requestedOn:string,periodId:string,generation:string,confirmation:unknown=null){
 require(customerUuid(businessId)&&customerUuid(periodId)&&customerDate(requestedOn)&&customerVersion(generation,true));
 const value=structuredClone(input),approved=confirmation===null?null:parsePeriodCloseSourceConfirmation(confirmation);
 if(exact(value,['state','reason'])&&value.state==='conflict'){require(value.reason==='source'||value.reason==='generation');return Object.freeze({state:'conflict' as const,reason:value.reason});}
 require(exact(value,['state','profile','businessId','periodId','expectedGeneration','sourceSha256','workspace','plan','lockAuthorized','lockPerformed'])&&value.state==='review'&&value.profile==='crest.period-closing-review.v1'&&value.businessId===businessId&&value.periodId===periodId&&value.expectedGeneration===generation&&typeof value.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(value.sourceSha256)&&value.lockAuthorized===false&&value.lockPerformed===false);
 const workspace=parsePeriodCloseOwnerWorkspace(value.workspace,businessId,requestedOn,true,'actualReturn',true,true,{taxClassifications:true,ownerPersonalBoundaries:true,ownerMatching:true,ownerBalances:true,custodyReviews:true,orderedCustodyReviews:true,ownership:true,suspense:true,costDuplicates:true,duplicateReviews:true,cancelledCosts:true,documentDuplicates:true,documentReviews:true});
 require(workspace.state==='review'&&!workspace.periodInProgress&&workspace.period.state==='open'&&workspace.period.id===periodId&&workspace.period.generation===generation);
 require(value.workspace&&typeof value.workspace==='object'&&'review'in value.workspace);const prior=value.workspace.review;
 require(exact(prior,['profile','basis','kind','state','blockers','reportSha256','lockAuthorized','lockPerformed','completeBooks','reviewSha256']));
 const b=prior.basis;require(exact(b,['schemaVersion','businessId','period','sourceSha256','report','checks','exceptionsComplete','exceptions','disclosure'])&&b.report&&typeof b.report==='object'&&'refundDue'in b.report);
 const report=b.report as Record<string,unknown>;require(exact(report.refundDue,['count','totalCents','rows','truncated']));
 const refundDue={count:report.refundDue.count,totalCents:report.refundDue.totalCents,rows:report.refundDue.rows},trialBalance={...report,refundDue};
 const original=await reviewWithHashes({period:b.period,trialBalance,sourceSha256:b.sourceSha256,checks:b.checks,exceptionsComplete:false,exceptions:b.exceptions,disclosure:b.disclosure},businessId,periodId,generation,true,'actualReturn');
 require(postgresJsonb(original)===postgresJsonb(prior));
 let plan:ReturnType<typeof periodClosingPlanSummary>|null=null,closingReview=original;
 if(approved){
  require(approved.sourceSha256===value.sourceSha256);
  const checks=original.basis.checks.map(check=>check.requirement==='source_inventory'?{requirement:check.requirement,state:'verified' as const,evidence:approved.evidence}:check);
  const reviewed=await reviewWithHashes({period:b.period,trialBalance,sourceSha256:value.sourceSha256,checks,exceptionsComplete:true,exceptions:b.exceptions,disclosure:b.disclosure},businessId,periodId,generation,true,'actualReturn');
  closingReview=reviewed;
  const {evidence,material}=periodClosingMaterial(reviewed,approved,original.basis.sourceSha256);plan=periodClosingPlanSummary(evidence,await sha(postgresJsonb(material)));
  require(postgresJsonb(value.plan)===postgresJsonb(plan));
 }else require(value.plan===null);
 return Object.freeze({state:'review' as const,businessId,periodId,expectedGeneration:generation,sourceSha256:value.sourceSha256,workspace,review:closingReview,plan,lockAuthorized:false as const,lockPerformed:false as const});
}
