// Retained, fixed-column sources. Candidate coverage does not register a release.
import {openingFundsSourceColumns} from './opening-funds-source-columns.ts';
const columns={
 origins:['id','business_id','source_namespace','external_id','operation_id','recorded_by','recorded_at'],
 items:['id','business_id','origin_id','source_kind','asset_id','owner_id','channel_id','cost_item_id','operation_id','recorded_by','recorded_at'],
 revisions:['id','business_id','worksheet_revision_id','revision','prior_revision','operation_id','audit_event_id','recorded_by','recorded_at','evidence','evidence_sha256'],
 item_revisions:['id','business_id','schedule_revision_id','item_id','origin_id','source_kind','sequence','account_id','account_version','amount_cents','evidence','detail','operation_id','recorded_by','recorded_at'],
 operations:openingFundsSourceColumns.operations,
 audits:openingFundsSourceColumns.audits,
} as const;
for(const fields of Object.values(columns))Object.freeze(fields);
export const openingBalanceDetailsSourceColumns=Object.freeze(columns);
export const openingBalanceDetailsSourceCoverage=Object.freeze([
 {table:'crest.opening_balance_details_origins',scope:'business',required:columns.origins,excluded:[],partialEvidenceGroup:null},
 {table:'crest.opening_balance_details_items',scope:'business',required:columns.items,excluded:[],partialEvidenceGroup:null},
 {table:'crest.opening_balance_details_schedule_revisions',scope:'business',required:columns.revisions,excluded:[],partialEvidenceGroup:null},
 {table:'crest.opening_balance_details_item_revisions',scope:'business',required:columns.item_revisions,excluded:[],partialEvidenceGroup:null},
]);
