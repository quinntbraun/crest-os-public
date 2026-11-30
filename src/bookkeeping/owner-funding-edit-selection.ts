import {customerUuid} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseOwnerFundingEdit} from './owner-funding-edit-contract.ts';
import type {OwnerFundingDirection} from './owner-funding-edit-contract.ts';
type Origin=Readonly<{id:string;sourceKind:string;availableCents:string;slices:readonly Readonly<{offsetCents:string;cents:string}>[]}>;
// One reviewed source only. Converted payables restore their original capital;
// direct payables create one evidenced contribution, never a duplicate restored lot.
export function prepareOwnerFundingEdit(input:{direction:OwnerFundingDirection;root:Origin;cents:string;actualOn:string;recoveryEpoch:string;operationId:string;correctionId:string;resultId:string;payableMappingId:string|null;contributionMappingId:string|null;evidence:{reference:string;sha256:string};reason:string}){
 const {root,cents,direction}=input;
 if(!customerUuid(root.id)||!isFinanceCents(cents)||cents==='0'||!isFinanceCents(root.availableCents)||BigInt(cents)>BigInt(root.availableCents))throw Error('OWNER_FUNDING_EDIT_SELECTION_REQUIRED');
 let remaining=BigInt(cents);const ranges:{offsetCents:string;cents:string}[]=[];
 for(const slice of root.slices){if(!remaining)break;const count=BigInt(slice.cents)<remaining?BigInt(slice.cents):remaining;if(count<=0n||ranges.length>=256)throw Error('OWNER_FUNDING_EDIT_SELECTION_REQUIRED');ranges.push({offsetCents:slice.offsetCents,cents:count.toString()});remaining-=count;}
 if(remaining)throw Error('OWNER_FUNDING_EDIT_SELECTION_REQUIRED');
 const common={actualOn:input.actualOn,evidence:input.evidence,reason:input.reason,confirmed:true},reference={operationId:input.operationId,recoveryEpoch:input.recoveryEpoch,correctionId:input.correctionId};
 if(direction==='contribution_to_obligation')return parseOwnerFundingEdit({direction,save:{...common,reference:{...reference,obligationId:input.resultId},payableMappingId:input.payableMappingId,selectedSlices:ranges.map(slice=>({contributionLotId:root.id,...slice}))}});
 const restoring=root.sourceKind==='funding_correction';
 return parseOwnerFundingEdit({direction,save:{...common,reference:{...reference,contributionId:restoring?null:input.resultId},contributionMappingId:restoring?null:input.contributionMappingId,selectedSlices:ranges.map(slice=>({obligationId:root.id,...slice}))}});
}
