import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {ownerMoneyReportControls,ownerMoneyReportTemplates} from './owner-money-report-contract.ts';
export const unclassifiedReportTemplates=Object.freeze([...ownerMoneyReportTemplates.slice(0,-1),'P25','P32','P33','P34','P27']);
export const unclassifiedReportControls=Object.freeze([...ownerMoneyReportControls,'unclassifiedSourcesTie','capitalRecognitionSourcesTie']);
const amount=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]{0,29})$/.test(value);
function check(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_REPORT_REVIEW_REQUIRED');}
export function parseUnclassifiedSuspense(input:unknown){
 check(exact(input,['unresolvedOutflowCount','unresolvedOutflowCents'])&&amount(input.unresolvedOutflowCount)&&amount(input.unresolvedOutflowCents)
  &&(input.unresolvedOutflowCount==='0')===(input.unresolvedOutflowCents==='0')&&BigInt(input.unresolvedOutflowCount)<=BigInt(input.unresolvedOutflowCents));
 return Object.freeze({unresolvedOutflowCount:input.unresolvedOutflowCount,unresolvedOutflowCents:input.unresolvedOutflowCents});
}
export function projectUnclassifiedReport(input:unknown,version:number,priorVersion:number){
 check(input!==null&&typeof input==='object'&&!Array.isArray(input));
 const {coverage,controls,suspense,...body}=input as Record<string,unknown>;
 check(body.schemaVersion===version&&exact(coverage,['complete','openingBalancesIncluded','reconciliationVerified','templates'])
  &&Array.isArray(coverage.templates)&&coverage.templates.length===unclassifiedReportTemplates.length&&unclassifiedReportTemplates.every((template,index)=>coverage.templates instanceof Array&&coverage.templates[index]===template)
  &&exact(controls,unclassifiedReportControls)&&Object.values(controls).every(value=>value===true));
 const {unclassifiedSourcesTie,capitalRecognitionSourcesTie,...priorControls}=controls;check(unclassifiedSourcesTie===true&&capitalRecognitionSourcesTie===true);
 return {prior:{...body,schemaVersion:priorVersion,coverage:{...coverage,templates:ownerMoneyReportTemplates},controls:priorControls},suspense:parseUnclassifiedSuspense(suspense)};
}
export const unclassifiedJournalSourceTemplates:Record<string,string[]>={
 unclassified_outflow:['P33'],unclassified_owner_distribution:['P34'],unclassified_expense:['P34'],unclassified_capital:['P34'],
 unclassified_bank_return:['P34'],unclassified_payable_resolution:['P34'],unclassified_transfer_dispatch:['P34'],capital_recognition:['P25','P32'],
};
export const unclassifiedJournalSourcePurposes:Record<string,string[]>={
 unclassified_outflow:['unclassified_outflow_clearing','unclassified_outflow_money'],
 unclassified_owner_distribution:['unclassified_distribution_clearing','unclassified_distribution_target'],
 unclassified_expense:['unclassified_expense_clearing','unclassified_expense_target'],unclassified_capital:['unclassified_capital_clearing','unclassified_capital_target'],
 unclassified_bank_return:['bank_error_return_clearing','bank_error_return_money'],unclassified_payable_resolution:['payable_resolution_clearing','payable_resolution_target'],
 unclassified_transfer_dispatch:['unclassified_transfer_clearing','unclassified_transfer_target'],capital_recognition:['capital_recognition_control','capital_recognition_expense'],
};
