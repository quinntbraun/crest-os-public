import {ownerExternalMatchInstanceSourceInventory} from './owner-external-match-source-inventory.ts';

// Same instance sources; the nullable fee FK is retained and checked rather
// than treated as an excluded reference by the older236-source dictionary.
export const ownerMixedFeeInstanceSourceInventory=Object.freeze(ownerExternalMatchInstanceSourceInventory.map(source=>source.source==='crest.owner_funding_splits'?Object.freeze({...source,columns:Object.freeze([...source.columns,'money_account_fee_id'])}):source));
