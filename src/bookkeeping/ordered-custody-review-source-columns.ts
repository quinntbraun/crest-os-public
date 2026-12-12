import {ownerCustodyInitialReviewBusinessSourceInventory} from './owner-custody-initial-review-source-columns.ts';
const descriptor=(source:string,columns:readonly string[])=>Object.freeze({source,columns:Object.freeze([...columns])});
export const ownerEvidenceOrderSources=Object.freeze([
 descriptor('crest.owner_external_evidence_order_heads',['business_id','baseline_id','baseline_count','baseline_sha256','last_ordinal','last_sha256']),
 descriptor('crest.owner_external_evidence_order_entries',['business_id','revision_id','ordinal','previous_sha256','revision_sha256','entry_sha256']),
]);
export const orderedCustodyReviewBusinessSourceInventory=Object.freeze([
 ...ownerCustodyInitialReviewBusinessSourceInventory.map(source=>source.source==='crest.owner_custody_interval_reviews'||source.source==='crest.owner_custody_initial_reviews'?descriptor(source.source,[...source.columns,'evidence_order_binding']):source),
 ...ownerEvidenceOrderSources,
]);
