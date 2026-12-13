import {selectOwnerRepaymentSources} from './owner-repayment-selection.ts';
// Both settlements consume exact available original ranges; only the funding identity differs.
export function selectOwnerCapitalReturnSources(...args:Parameters<typeof selectOwnerRepaymentSources>){
 const selected=selectOwnerRepaymentSources(...args);
 return Object.freeze({custodySlices:selected.custodySlices,contributionSlices:Object.freeze(selected.obligationSlices.map(slice=>Object.freeze({contributionLotId:slice.obligationId,offsetCents:slice.offsetCents,cents:slice.cents})))});
}
