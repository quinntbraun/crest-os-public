import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge.ts';

export class UnclassifiedCorrectionTaxError extends Error{
 readonly field='correction-purchase-tax';
 constructor(){super('Enter the purchase tax explicitly reviewed within this correction, including zero when none. It must fit the correction and original recorded tax.');this.name='UnclassifiedCorrectionTaxError';}
}
// This is an explicit reviewed allocation, never a computed tax proration.
// The existing database separately bounds cumulative tax and pretax reversals.
export function reviewedUnclassifiedCorrectionTax(originalTaxCents:string,cents:string,reviewedTaxCents:string){
 if(!isFinanceCents(originalTaxCents)||!isFinanceCents(cents)||cents==='0'||!isFinanceCents(reviewedTaxCents)||BigInt(reviewedTaxCents)>BigInt(cents)||BigInt(reviewedTaxCents)>BigInt(originalTaxCents))throw new UnclassifiedCorrectionTaxError();
 return Object.freeze({purchaseTaxCents:reviewedTaxCents,purchaseTaxTreatment:reviewedTaxCents==='0'?'none' as const:'verified_nonrecoverable' as const});
}
