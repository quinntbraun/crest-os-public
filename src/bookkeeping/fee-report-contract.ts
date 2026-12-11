import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseFictionalTrialBalanceV12} from './opening-posted-report-contract.ts';
import {parseRecordedIncomeStatementV3} from './recorded-income-statement.ts';
const priorTemplates=[...Array.from({length:12},(_,i)=>'P'+String(i+1).padStart(2,'0')),'P14','P15','P27'];
export const feeReportTemplates=Object.freeze([...priorTemplates.slice(0,-1),'P17','P18','P19','P20','P27']);
function require(value:unknown):asserts value{if(!value)throw Error('FEE_REPORT_REVIEW_REQUIRED');}
function project(input:unknown,version:number,priorVersion:number){
 require(input!==null&&typeof input==='object'&&!Array.isArray(input));const {coverage,controls,...body}=input as Record<string,unknown>;
 require(body.schemaVersion===version&&exact(coverage,['complete','openingBalancesIncluded','reconciliationVerified','templates'])&&Array.isArray(coverage.templates)&&coverage.templates.length===feeReportTemplates.length&&feeReportTemplates.every((template,i)=>coverage.templates instanceof Array&&coverage.templates[i]===template)&&controls!==null&&typeof controls==='object'&&!Array.isArray(controls));
 const {feeSourcesTie,...priorControls}=controls as Record<string,unknown>;require(feeSourcesTie===true);
 return{...body,schemaVersion:priorVersion,coverage:{...coverage,templates:priorTemplates},controls:priorControls};
}
export function parseFeeTrialBalanceV13(input:unknown,businessId:string,throughOn:string|null){
 const parsed=parseFictionalTrialBalanceV12(project(input,13,12),businessId,throughOn);
 return{...parsed,schemaVersion:13 as const,coverage:{...parsed.coverage,templates:feeReportTemplates},controls:{...parsed.controls,feeSourcesTie:true as const}};
}
export function parseFeeRecordedIncomeV4(input:unknown,businessId:string,fromOn:string,throughOn:string){
 const parsed=parseRecordedIncomeStatementV3(project(input,4,3),businessId,fromOn,throughOn);
 return{...parsed,schemaVersion:4 as const,feeSourcesTie:true as const,supportedTemplates:feeReportTemplates};
}
