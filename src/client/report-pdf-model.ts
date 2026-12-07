import {customerDate} from '../customer/customer-contract';
// Keep report date validation independent of the lazily loaded PDF renderer.
export function reportPeriod(fromOn:string,throughOn:string){
 if(!customerDate(fromOn)||!customerDate(throughOn)||fromOn>throughOn)throw Error('REPORT_PDF_REVIEW_REQUIRED');
 return fromOn===throughOn?fromOn:fromOn+' to '+throughOn;
}
