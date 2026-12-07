import {parseOwnerActualReturnTrialBalanceV15,parseOwnerActualReturnRecordedIncomeV6} from './owner-money-report-contract.ts';
import {projectUnclassifiedReport,unclassifiedReportTemplates} from './unclassified-report-shared.ts';

export function parseUnclassifiedTrialBalanceV16(input:unknown,businessId:string,throughOn:string|null){
 const projection=projectUnclassifiedReport(input,16,15),parsed=parseOwnerActualReturnTrialBalanceV15(projection.prior,businessId,throughOn);
 return {...parsed,schemaVersion:16 as const,coverage:{...parsed.coverage,templates:unclassifiedReportTemplates},
  controls:{...parsed.controls,unclassifiedSourcesTie:true as const,capitalRecognitionSourcesTie:true as const},suspense:projection.suspense};
}
export function parseUnclassifiedRecordedIncomeV7(input:unknown,businessId:string,fromOn:string,throughOn:string){
 const projection=projectUnclassifiedReport(input,7,6),parsed=parseOwnerActualReturnRecordedIncomeV6(projection.prior,businessId,fromOn,throughOn);
 return {...parsed,schemaVersion:7 as const,supportedTemplates:unclassifiedReportTemplates,
  unclassifiedSourcesTie:true as const,capitalRecognitionSourcesTie:true as const,suspense:projection.suspense};
}
