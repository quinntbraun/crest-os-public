// Held retained count sources. Root145 and existing source profiles stay fixed.
export const periodCloseSourceAdditions=Object.freeze([
 Object.freeze({source:"crest.period_close_physical_counts",columns:Object.freeze(["id","business_id","period_id","account_id","revision","prior_revision","period_generation","source_sha256","as_of_on","time_zone","observed_at","kind","book_cents","counted_cents","difference_cents","source_state","review_state","evidence_reference","evidence_sha256","reason","operation_id","recovery_epoch","audit_event_id","recorded_by","recorded_at"])}),
 Object.freeze({source:"crest.period_close_cash_count_locations",columns:Object.freeze(["business_id","count_id","kind","sequence","item_id","location","amount_cents"])}),
 Object.freeze({source:"crest.period_close_check_count_items",columns:Object.freeze(["business_id","count_id","kind","sequence","item_id","source_namespace","external_id","payer","received_on","dated_on","amount_cents","evidence_reference","evidence_sha256"])}),
]);
