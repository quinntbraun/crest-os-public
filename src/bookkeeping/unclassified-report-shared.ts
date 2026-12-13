import {legacyTemplates,legacyPurposes} from './legacy-journal.ts';
import {reviewedBookTemplates,bookSourceTemplates,bookSourcePurposes} from './reviewed-book-journal.ts';
import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {ownerMoneyReportControls,ownerMoneyReportTemplates} from './owner-money-report-contract.ts';
export const unclassifiedReportTemplates=Object.freeze([...ownerMoneyReportTemplates.slice(0,-1),'P25','P32','P33','P34','P27']);
const incomingTemplates=Object.freeze([...unclassifiedReportTemplates.slice(0,-1)
 .flatMap(template=>template==='P15'?['P15','P16']:[template]),'P35','P27']);
const reviewedTemplates=Object.freeze([...incomingTemplates,...reviewedBookTemplates]);
export function unclassifiedTemplatesFor(suspense:unknown,coverage?:unknown){
 if(suspense && typeof suspense==='object' && Object.hasOwn(suspense,'unresolvedInflowCount')
   && coverage && typeof coverage==='object'&&'templates' in coverage&&Array.isArray(coverage.templates)
   && coverage.templates.includes('P36'))return reviewedTemplates;
 return suspense && typeof suspense==='object' && Object.hasOwn(suspense,'unresolvedInflowCount')
  ? incomingTemplates : unclassifiedReportTemplates;
}
export const unclassifiedReportControls=Object.freeze([...ownerMoneyReportControls,'unclassifiedSourcesTie','capitalRecognitionSourcesTie']);
const amount=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]{0,29})$/.test(value);
function check(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_REPORT_REVIEW_REQUIRED');}
export function parseUnclassifiedSuspense(input:unknown){
 const incoming=unclassifiedTemplatesFor(input)===incomingTemplates;
 const extra=incoming?['unresolvedInflowCount','unresolvedInflowCents']:[];
 check(exact(input,['unresolvedOutflowCount','unresolvedOutflowCents',...extra])&&amount(input.unresolvedOutflowCount)&&amount(input.unresolvedOutflowCents)
  &&(input.unresolvedOutflowCount==='0')===(input.unresolvedOutflowCents==='0')&&BigInt(input.unresolvedOutflowCount)<=BigInt(input.unresolvedOutflowCents));
 const out={unresolvedOutflowCount:input.unresolvedOutflowCount,unresolvedOutflowCents:input.unresolvedOutflowCents};
 if(!incoming)return Object.freeze(out);
 check(amount(input.unresolvedInflowCount)&&amount(input.unresolvedInflowCents)
  &&(input.unresolvedInflowCount==='0')===(input.unresolvedInflowCents==='0')&&BigInt(input.unresolvedInflowCount)<=BigInt(input.unresolvedInflowCents));
 return Object.freeze({...out,unresolvedInflowCount:input.unresolvedInflowCount,unresolvedInflowCents:input.unresolvedInflowCents});
}
export function projectUnclassifiedReport(input:unknown,version:number,priorVersion:number){
 check(input!==null&&typeof input==='object'&&!Array.isArray(input));
 const {coverage,controls,suspense,...body}=input as Record<string,unknown>;
 const templates=unclassifiedTemplatesFor(suspense,coverage);
 check(body.schemaVersion===version&&exact(coverage,['complete','openingBalancesIncluded','reconciliationVerified','templates'])
  &&Array.isArray(coverage.templates)&&coverage.templates.length===templates.length&&templates.every((template,index)=>coverage.templates instanceof Array&&coverage.templates[index]===template)
  &&exact(controls,unclassifiedReportControls)&&Object.values(controls).every(value=>value===true));
 const {unclassifiedSourcesTie,capitalRecognitionSourcesTie,...priorControls}=controls;check(unclassifiedSourcesTie===true&&capitalRecognitionSourcesTie===true);
 return {prior:{...body,schemaVersion:priorVersion,coverage:{...coverage,templates:ownerMoneyReportTemplates},controls:priorControls},templates,suspense:parseUnclassifiedSuspense(suspense)};
}
export const unclassifiedJournalSourceTemplates:Record<string,string[]>={
 book_adjustment:bookSourceTemplates,legacy_settlement:legacyTemplates,
 clearing_decision:['P16','P34','P35'],
 unclassified_inflow:['P35'],unclassified_inflow_return:['P35'],
 unclassified_outflow:['P33'],unclassified_owner_distribution:['P34'],unclassified_expense:['P34'],unclassified_capital:['P34'],
 unclassified_bank_return:['P34'],unclassified_payable_resolution:['P34'],unclassified_transfer_dispatch:['P34'],capital_recognition:['P25','P32'],
};
export const unclassifiedJournalSourcePurposes:Record<string,string[]>={
 book_adjustment:bookSourcePurposes,legacy_settlement:legacyPurposes,
 clearing_decision:['clearing_holding','clearing_target'],
 unclassified_inflow:['unclassified_inflow_clearing','unclassified_inflow_money'],
 unclassified_inflow_return:['unclassified_inflow_return_clearing','unclassified_inflow_return_money'],
 unclassified_outflow:['unclassified_outflow_clearing','unclassified_outflow_money'],
 unclassified_owner_distribution:['unclassified_distribution_clearing','unclassified_distribution_target'],
 unclassified_expense:['unclassified_expense_clearing','unclassified_expense_target'],unclassified_capital:['unclassified_capital_clearing','unclassified_capital_target'],
 unclassified_bank_return:['bank_error_return_clearing','bank_error_return_money'],unclassified_payable_resolution:['payable_resolution_clearing','payable_resolution_target'],
 unclassified_transfer_dispatch:['unclassified_transfer_clearing','unclassified_transfer_target'],capital_recognition:['capital_recognition_control','capital_recognition_expense'],
};
