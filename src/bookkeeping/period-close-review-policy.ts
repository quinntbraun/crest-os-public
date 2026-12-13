// ACCOUNTING10.2/11 review policy. This prepares an immutable review, never a
// period lock. The eventual command must recompute every source under the finance
// fence; no caller-supplied check, fingerprint or ready flag authorizes a write.
import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseFictionalTrialBalanceV12} from './opening-posted-report-contract.ts';
import {parseFeeTrialBalanceV13} from './fee-report-contract.ts';
import {parseUnclassifiedTrialBalanceV16} from './unclassified-report-contract.ts';
import {parseOwnerActualReturnTrialBalanceV15,parseOwnerMoneyTrialBalanceV14} from './owner-money-report-contract.ts';
import {balanceControlRequirements} from './period-close-balance-contract.ts';

export const periodCloseRequirements=['openings','receivables','customer_funds','money_movements','supplier_payables',...balanceControlRequirements,'reconciliations','outstanding_items','source_inventory'] as const;
export const periodCloseExceptionKinds=['pending_draft','unbilled_work','suspense','duplicate_candidate','tax_classification','opening','reconciliation','other'] as const;
type Requirement=typeof periodCloseRequirements[number];
type ExceptionKind=typeof periodCloseExceptionKinds[number];
type Evidence=Readonly<{reference:string;sha256:string}>;
type Check=Readonly<{requirement:Requirement;state:'verified'|'needs_review'|'unavailable';evidence:Evidence|null}>;
type Exception=Readonly<{id:string;kind:ExceptionKind;description:string;evidence:Evidence}>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_REVIEW_REQUIRED');}
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function evidence(value:unknown):Evidence{
 require(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&[...value.reference].length<=200&&sha(value.sha256));
 return Object.freeze({reference:value.reference,sha256:value.sha256});
}
function monthEnd(date:string){const year=Number(date.slice(0,4)),month=Number(date.slice(5,7)),leap=year%4===0&&(year%100!==0||year%400===0);return date.slice(0,8)+String([31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1]);}
function freeze<T>(value:T):T{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;}

export function preparePeriodCloseReviewPolicy(input:unknown,businessId:string,periodId:string,expectedGeneration:string,feeReports=false,ownerMoneyReports:boolean|'actualReturn'=false){
 require(customerUuid(businessId)&&customerUuid(periodId)&&customerVersion(expectedGeneration,true));
 require(exact(input,['period','trialBalance','sourceSha256','checks','exceptionsComplete','exceptions','disclosure'])&&sha(input.sourceSha256)&&typeof input.exceptionsComplete==='boolean');
 const p=input.period;
 require(exact(p,['id','businessId','startsOn','throughOn','timeZone','openingBoundary','state','generation'])&&p.id===periodId&&p.businessId===businessId&&customerDate(p.startsOn)&&customerDate(p.throughOn)&&p.startsOn<=p.throughOn&&p.startsOn.slice(0,7)===p.throughOn.slice(0,7)&&p.throughOn===monthEnd(p.startsOn)&&typeof p.openingBoundary==='boolean'&&(p.openingBoundary||p.startsOn.endsWith('-01'))&&typeof p.timeZone==='string'&&p.timeZone.length<=128&&(p.state==='open'||p.state==='locked')&&p.generation===expectedGeneration&&customerVersion(p.generation,true));
 require((BigInt(p.generation)%2n===1n)===(p.state==='locked'));
 try{new Intl.DateTimeFormat('en-US',{timeZone:p.timeZone});}catch{throw Error('PERIOD_CLOSE_REVIEW_REQUIRED');}
 const period=Object.freeze({id:periodId,businessId,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone,openingBoundary:p.openingBoundary,state:p.state,generation:expectedGeneration});
 // A balanced header is insufficient: the established opening-aware report
 // parser independently checks every row, exact total and supported control.
 const classified=ownerMoneyReports==='actualReturn'&&!!input.trialBalance&&typeof input.trialBalance==='object'
   &&'schemaVersion' in input.trialBalance&&input.trialBalance.schemaVersion===16;
 const report=freeze(structuredClone((classified?parseUnclassifiedTrialBalanceV16:ownerMoneyReports==='actualReturn'?parseOwnerActualReturnTrialBalanceV15:ownerMoneyReports?parseOwnerMoneyTrialBalanceV14:feeReports?parseFeeTrialBalanceV13:parseFictionalTrialBalanceV12)(input.trialBalance,businessId,period.throughOn)));require(report.timeZone===period.timeZone);
 const observed=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:period.timeZone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(report.observedAt)).map(part=>[part.type,part.value]));
 require(period.throughOn<[observed.year!.padStart(4,'0'),observed.month,observed.day].join('-'));
 require(Array.isArray(input.checks)&&input.checks.length<=periodCloseRequirements.length);
 const checks=new Map<Requirement,Check>();
 for(const row of input.checks){
  require(exact(row,['requirement','state','evidence'])&&periodCloseRequirements.some(key=>key===row.requirement)&&['verified','needs_review','unavailable'].includes(row.state as string));
  const key=row.requirement as Requirement;require(!checks.has(key));const proof=row.evidence===null?null:evidence(row.evidence);require(row.state!=='verified'||proof!==null);
  checks.set(key,Object.freeze({requirement:key,state:row.state as Check['state'],evidence:proof}));
 }
 const orderedChecks=Object.freeze(periodCloseRequirements.map(requirement=>checks.get(requirement)??Object.freeze({requirement,state:'unavailable' as const,evidence:null})));
 require(Array.isArray(input.exceptions)&&input.exceptions.length<=10000);
 const ids=new Set<string>(),exceptions:Exception[]=input.exceptions.map(row=>{
  require(exact(row,['id','kind','description','evidence'])&&customerUuid(row.id)&&!ids.has(row.id)&&periodCloseExceptionKinds.some(kind=>kind===row.kind)&&financeAccountReviewReason(row.description));ids.add(row.id);
  return Object.freeze({id:row.id,kind:row.kind as ExceptionKind,description:row.description,evidence:evidence(row.evidence)});
 }).sort((a,b)=>a.id.localeCompare(b.id));
 let disclosure:Readonly<{exceptionIds:readonly string[];reason:string;evidence:Evidence}>|null=null;
 if(input.disclosure!==null){
  const d=input.disclosure;require(exact(d,['exceptionIds','reason','evidence'])&&Array.isArray(d.exceptionIds)&&d.exceptionIds.length>0&&d.exceptionIds.length<=10000&&d.exceptionIds.every(customerUuid)&&new Set(d.exceptionIds).size===d.exceptionIds.length&&d.exceptionIds.every(id=>ids.has(id))&&financeAccountReviewReason(d.reason));
  disclosure=Object.freeze({exceptionIds:Object.freeze([...d.exceptionIds].sort()),reason:d.reason,evidence:evidence(d.evidence)});
 }
 const blockers:{code:string;requirement?:Requirement;exceptionId?:string}[]=[];
 if(period.state==='locked')blockers.push({code:'period_locked'});
 if(!report.coverage.openingBalancesIncluded)blockers.push({code:'opening_not_recorded'});
 if(report.coverageStart===null||report.coverageStart>period.startsOn)blockers.push({code:'opening_coverage_gap'});
 if(!input.exceptionsComplete)blockers.push({code:'exception_inventory_incomplete'});
 for(const check of orderedChecks)if(check.state!=='verified')blockers.push({code:check.state==='unavailable'?'control_unavailable':'control_needs_review',requirement:check.requirement});
 for(const exception of exceptions){
  // Section11 expressly permits disclosed pending drafts and unbilled work.
  // Other unresolved categories cannot acquire lock eligibility from a note;
  // their source-specific resolution/qualified policy still needs implementation.
  if(exception.kind!=='pending_draft'&&exception.kind!=='unbilled_work')blockers.push({code:'exception_resolution_required',exceptionId:exception.id});
  else if(!disclosure?.exceptionIds.includes(exception.id))blockers.push({code:'exception_disclosure_required',exceptionId:exception.id});
 }
 const basis=Object.freeze({schemaVersion:1 as const,businessId,period,sourceSha256:input.sourceSha256,report,checks:orderedChecks,exceptionsComplete:input.exceptionsComplete,exceptions:Object.freeze(exceptions),disclosure});
 const reportContent=Object.fromEntries(Object.entries(report).filter(([key])=>key!=='observedAt'));
 return Object.freeze({core:Object.freeze({profile:'crest.period-close-review.v1' as const,basis,kind:exceptions.length?'qualified' as const:'clean' as const,state:blockers.length?'needs_review' as const:'review_ready' as const,blockers:Object.freeze(blockers.map(row=>Object.freeze(row)))}),reportContent});
}
