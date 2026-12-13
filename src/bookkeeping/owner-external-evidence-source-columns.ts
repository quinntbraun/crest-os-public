import {ownerActualReturnBusinessSourceInventory} from './owner-actual-return-source-columns.ts';
const descriptor=(source:string,columns:readonly string[])=>Object.freeze({source,columns:Object.freeze([...columns])});
export const ownerExternalEvidenceSourceAdditions=Object.freeze([
 descriptor('crest.owner_external_envelopes',['id','business_id','channel_id','id_namespace','external_id','operation_id','created_by','created_at']),
 descriptor('crest.owner_external_evidence_revisions',['id','business_id','envelope_id','sequence','previous_revision_id','channel_version_id','content','operation_id','created_by','created_at']),
]);
export const ownerExternalEvidenceBusinessSourceInventory=Object.freeze([...ownerActualReturnBusinessSourceInventory,...ownerExternalEvidenceSourceAdditions]);
