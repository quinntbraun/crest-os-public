// ACCOUNTING11: owner completeness evidence closes only the source-inventory
// question. It cannot waive mismatches or resolve any source-specific exception.
// Plans are process-local business-logic objects, never SQL write authority.
import 'server-only';
import {createHash} from 'node:crypto';
import {parsePeriodCloseSourceConfirmation} from './period-closing-contract.ts';
export {parsePeriodCloseSourceConfirmation} from './period-closing-contract.ts';
import {verifiedPeriodCloseSourceSnapshot} from './period-close-source-snapshot.ts';
import {preparePeriodCloseReview} from './period-close-review.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {periodClosingMaterial,periodClosingPlanSummary} from './period-closing-material.ts';

function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_PLAN_REQUIRED');}
type PlanEvidence=ReturnType<typeof periodClosingMaterial>['evidence'];
const plans=new WeakMap<object,Readonly<{evidence:PlanEvidence;material:Readonly<Record<string,unknown>>;planSha256:string;source:ReturnType<typeof verifiedPeriodCloseSourceSnapshot>}>>();
export function verifiedPeriodClosingPlan(value:unknown){require(value&&typeof value==='object'&&plans.has(value));return plans.get(value)!;}
export function preparePeriodClosingPlan(source:unknown,confirmation:unknown){
 const capture=verifiedPeriodCloseSourceSnapshot(source),approved=parsePeriodCloseSourceConfirmation(confirmation);require(approved.sourceSha256===capture.result.sourceSha256);
 const workspace=capture.result.workspace;require(workspace.state==='review');const prior=workspace.review;require('profile'in prior&&prior.profile==='crest.period-close-review.v1');
 // Reuse the existing strict report/control/exception policy. Only the missing
 // inventory check and inventory-completeness flag change after this explicit
 // source-bound declaration; every other blocker and disclosure stays intact.
 const checks=prior.basis.checks.map(check=>check.requirement==='source_inventory'?{requirement:check.requirement,state:'verified' as const,evidence:approved.evidence}:check);
 const review=preparePeriodCloseReview({period:prior.basis.period,trialBalance:{...capture.raw.trialBalance as Record<string,unknown>,observedAt:capture.observedAt},sourceSha256:capture.result.sourceSha256,checks,exceptionsComplete:true,exceptions:prior.basis.exceptions,disclosure:prior.basis.disclosure},capture.binding.businessId,capture.binding.periodId,capture.binding.generation,true,'actualReturn');
 const {evidence,material}=periodClosingMaterial(review,approved,prior.basis.sourceSha256);
 const planSha256=createHash('sha256').update(postgresJsonb(material)).digest('hex');
 const result=Object.freeze({forOwnerReview:()=>periodClosingPlanSummary(evidence,planSha256),toJSON():never{throw Error('PERIOD_CLOSING_PLAN_REQUIRED');}});
 plans.set(result,Object.freeze({evidence,material,planSha256,source:capture}));return result;
}
