import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {feeReportTemplates,parseFeeRecordedIncomeV4,parseFeeTrialBalanceV13} from './fee-report-contract.ts';

export const ownerMoneyReportTemplates=Object.freeze([...feeReportTemplates.slice(0,-1),'P21','P31','P27']);
export const ownerMoneyReportControls=Object.freeze(['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie']);
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_MONEY_REPORT_REVIEW_REQUIRED');}
function project(input:unknown,version:number,previous:number){
 require(input!==null&&typeof input==='object'&&!Array.isArray(input));
 const {coverage,controls,...body}=input as Record<string,unknown>;
 require(body.schemaVersion===version&&exact(coverage,['complete','openingBalancesIncluded','reconciliationVerified','templates'])&&Array.isArray(coverage.templates)&&coverage.templates.length===ownerMoneyReportTemplates.length&&ownerMoneyReportTemplates.every((template,i)=>coverage.templates instanceof Array&&coverage.templates[i]===template));
 require(exact(controls,ownerMoneyReportControls)&&Object.values(controls).every(value=>value===true));
 const {ownerSourcesTie,...previousControls}=controls;
 require(ownerSourcesTie===true);
 return {...body,schemaVersion:previous,coverage:{...coverage,templates:feeReportTemplates},controls:previousControls};
}
export function parseOwnerMoneyTrialBalanceV14(input:unknown,businessId:string,throughOn:string|null){
 const parsed=parseFeeTrialBalanceV13(project(input,14,13),businessId,throughOn);
 return {...parsed,schemaVersion:14 as const,coverage:{...parsed.coverage,templates:ownerMoneyReportTemplates},controls:{...parsed.controls,ownerSourcesTie:true as const}};
}
export function parseOwnerMoneyRecordedIncomeV5(input:unknown,businessId:string,fromOn:string,throughOn:string){
 const parsed=parseFeeRecordedIncomeV4(project(input,5,4),businessId,fromOn,throughOn);
 return {...parsed,schemaVersion:5 as const,ownerSourcesTie:true as const,supportedTemplates:ownerMoneyReportTemplates};
}
// Separate actual-receipt versions. Older readers still reject these versions.
export function parseOwnerActualReturnTrialBalanceV15(input:unknown,businessId:string,throughOn:string|null){
 const parsed=parseFeeTrialBalanceV13(project(input,15,13),businessId,throughOn);
 return {...parsed,schemaVersion:15 as const,coverage:{...parsed.coverage,templates:ownerMoneyReportTemplates},controls:{...parsed.controls,ownerSourcesTie:true as const}};
}
export function parseOwnerActualReturnRecordedIncomeV6(input:unknown,businessId:string,fromOn:string,throughOn:string){
 const parsed=parseFeeRecordedIncomeV4(project(input,6,4),businessId,fromOn,throughOn);
 return {...parsed,schemaVersion:6 as const,ownerSourcesTie:true as const,supportedTemplates:ownerMoneyReportTemplates};
}
