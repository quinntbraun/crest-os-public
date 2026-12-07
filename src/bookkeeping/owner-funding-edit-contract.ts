import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseOwnerFundingCorrectionInput,parseOwnerFundingCorrectionReference,parseOwnerFundingCorrectionResult} from './owner-funding-correction-contract.ts';
import {parseOwnerFundingRestorationInput,parseOwnerFundingRestorationReference,parseOwnerFundingRestorationResult} from './owner-funding-restoration-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_FUNDING_EDIT_REVIEW_REQUIRED');}
export type OwnerFundingDirection='contribution_to_obligation'|'obligation_to_contribution';
export function parseOwnerFundingEdit(value:unknown){
 require(exact(value,['direction','save']));
 if(value.direction==='contribution_to_obligation')return Object.freeze({direction:value.direction,save:parseOwnerFundingCorrectionInput(value.save)});
 require(value.direction==='obligation_to_contribution');return Object.freeze({direction:value.direction,save:parseOwnerFundingRestorationInput(value.save)});
}
export function parseOwnerFundingEditReference(value:unknown){
 require(exact(value,['direction','reference']));
 if(value.direction==='contribution_to_obligation')return Object.freeze({direction:value.direction,reference:parseOwnerFundingCorrectionReference(value.reference)});
 require(value.direction==='obligation_to_contribution');return Object.freeze({direction:value.direction,reference:parseOwnerFundingRestorationReference(value.reference)});
}
export function parseOwnerFundingEditResult(value:unknown,businessId:string,input:ReturnType<typeof parseOwnerFundingEditReference>){
 return input.direction==='contribution_to_obligation'?parseOwnerFundingCorrectionResult(value,businessId,input.reference):parseOwnerFundingRestorationResult(value,businessId,input.reference);
}
export function ownerFundingEditMatchesInput(result:ReturnType<typeof parseOwnerFundingEditResult>,input:ReturnType<typeof parseOwnerFundingEdit>){
 if(result.state!=='committed')return result.state==='conflict';
 const r=result.receipt,s=input.save;
 return r.kind===input.direction&&r.actualOn===s.actualOn&&r.reason===s.reason&&JSON.stringify(r.evidence)===JSON.stringify(s.evidence)&&JSON.stringify(r.selectedSlices)===JSON.stringify(s.selectedSlices)
  &&(input.direction==='contribution_to_obligation'?r.kind==='contribution_to_obligation'&&r.payableMappingId===input.save.payableMappingId:r.kind==='obligation_to_contribution'&&r.contributionMappingId===input.save.contributionMappingId);
}

