import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {requireFinanceAccount as check} from './finance-account-contract.ts';
import {parseFictionalTrialBalanceV11} from './supplier-payable-report-contract.ts';
const priorTemplates=[...Array.from({length:12},(_,index)=>'P'+String(index+1).padStart(2,'0')),'P14','P15'];
const templates=[...priorTemplates,'P27'];

export function projectOpeningReport(input:unknown,version:number,priorVersion:number){
 check(input!==null&&typeof input==='object'&&!Array.isArray(input));
 const {coverage,controls,...body}=input as Record<string,unknown>;
 check(body.schemaVersion===version&&exact(coverage,['complete','openingBalancesIncluded','reconciliationVerified','templates'])
  &&typeof coverage.openingBalancesIncluded==='boolean'&&Array.isArray(coverage.templates)
  &&coverage.templates.length===templates.length&&templates.every((template,index)=>(coverage.templates as unknown[])[index]===template)
  &&controls!==null&&typeof controls==='object'&&!Array.isArray(controls));
 const {openingSourcesTie,...priorControls}=controls as Record<string,unknown>;
 check(openingSourcesTie===true);
 return {report:{...body,schemaVersion:priorVersion,coverage:{...coverage,openingBalancesIncluded:false,templates:priorTemplates},controls:priorControls},
  openingBalancesIncluded:coverage.openingBalancesIncluded};
}
export function parseFictionalTrialBalanceV12(input:unknown,businessId:string,throughOn:string|null){
 // The prior parser validates every existing row, total and control. Restore the
 // explicitly checked opening coverage after that compatibility projection.
 const projected=projectOpeningReport(input,12,11);
 const report=parseFictionalTrialBalanceV11(projected.report,businessId,throughOn);
 return {...report,schemaVersion:12 as const,coverage:{...report.coverage,openingBalancesIncluded:projected.openingBalancesIncluded,templates},
  controls:{...report.controls,openingSourcesTie:true as const}};
}
