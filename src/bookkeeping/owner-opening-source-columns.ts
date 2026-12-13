import {ownerReturnBusinessSourceInventory} from './owner-return-source-columns.ts';
export const ownerOpeningSourceExtensions=Object.freeze([
 Object.freeze({source:'crest.owner_obligations',columns:Object.freeze(['source_opening_component_id'])}),
 Object.freeze({source:'crest.journal_lines',columns:Object.freeze(['owner_opening_obligation_id'])}),
]);
export const ownerOpeningBusinessSourceInventory=Object.freeze(ownerReturnBusinessSourceInventory.map(row=>{const extension=ownerOpeningSourceExtensions.find(item=>item.source===row.source);return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;}));
