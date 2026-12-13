// Sealed source descriptors for SQL projection, accounting handoff and recovery.
// This is the column order of each relation, including retained predecessors.
function source(table: string, columns: string) {
  return Object.freeze({ source: 'crest.' + table, columns: Object.freeze(columns.split(' ')) });
}
export const fieldSources = Object.freeze([
  source(
    'quote_travel_decisions',
    'business_id family_id revision_id revision previous_revision content_version content_hash destination origin_text estimate_source departure_assumption one_way_seconds round_trip_seconds one_way_hundredths round_trip_hundredths reviewed_long_drive treatment stable_line_key line_description line_gross_cents amount_cents reason recorded_at operation_id created_by',
  ),
  source(
    'outreach_drafts',
    'business_id id job_id customer_id customer_version sequence purpose trigger_kind appointment_id job_event_id leg_id request_id profile_revision template recipient message_body suppression eta_at reason recorded_at operation_id created_by',
  ),
  source(
    'outreach_events',
    'business_id id job_id draft_id primary_message_id sequence action reason recorded_at operation_id created_by',
  ),
  source(
    'review_observations',
    'business_id id job_id request_id revision received rating reason recorded_at operation_id created_by',
  ),
  source(
    'owner_preferences',
    'business_id revision previous_revision business_version legal_name timezone preferences reason effective_at operation_id created_by',
  ),
  source(
    'service_photo_attempts',
    'business_id id dispatch_id declared_type byte_size expected_sha256 captured_at reserved_at recovery_epoch operation_id created_by',
  ),
  source(
    'service_photo_originals',
    'business_id photo_id detected_type byte_size sha256 validation_version width height display_width display_height bit_depth preview_sha256 preview_byte_size preview_width preview_height verified_at operation_id created_by',
  ),
  source(
    'service_photo_revisions',
    'business_id id photo_id revision previous_revision state action category caption lead_id family_id job_id job_vehicle_id vehicle_id job_wide reason recorded_at operation_id created_by',
  ),
]);
