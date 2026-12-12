import {ownerExternalMatchBusinessSourceInventory} from './owner-external-match-source-columns.ts';
import {ownerActualReturnBusinessSourceInventory} from './owner-actual-return-source-columns.ts';

// Explicit held vocabulary19. Preserve the new typed source on every funding
// row, including null on legacy expense rows; never project it away as v18.
export function ownerMixedFeeSourceInventory(inventory:readonly Readonly<{source:string;columns:readonly string[]}>[],enabled=false){
 if(!enabled)return inventory;
 if(inventory.filter(row=>row.source==='crest.owner_funding_splits').length!==1)throw Error('OWNER_MIXED_FEE_DICTIONARY_REQUIRED');
 if(inventory.find(row=>row.source==='crest.owner_funding_splits')!.columns.includes('money_account_fee_id'))throw Error('OWNER_MIXED_FEE_DICTIONARY_REQUIRED');
 return Object.freeze(inventory.map(row=>row.source==='crest.owner_funding_splits'?Object.freeze({...row,columns:Object.freeze([...row.columns,'money_account_fee_id'])}):row));
}
export const ownerMixedFeeBusinessSourceInventory=ownerMixedFeeSourceInventory(ownerExternalMatchBusinessSourceInventory,true);
export const ownerMixedFeeFinancialSourceInventory=ownerMixedFeeSourceInventory(ownerActualReturnBusinessSourceInventory,true);
