import {ownerExternalEvidenceBusinessSourceInventory} from './owner-external-evidence-source-columns.ts';
export const ownerExternalMatchSourceAdditions=Object.freeze([
 Object.freeze({source:'crest.owner_external_match_actions',columns:Object.freeze(['id','business_id','action_kind','sequence','envelope_id','revision_id','target_match_id','body','operation_id','recovery_epoch','created_by','created_at'])}),
]);
export const ownerExternalMatchBusinessSourceInventory=Object.freeze([...ownerExternalEvidenceBusinessSourceInventory,...ownerExternalMatchSourceAdditions]);
