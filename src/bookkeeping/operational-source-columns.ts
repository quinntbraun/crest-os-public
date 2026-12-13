import { ownerBusinessSourceInventory } from './owner-source-columns.ts';

export const backupRunSource = Object.freeze({
  source: 'crest.backup_runs',
  columns: Object.freeze([
    'business_id',
    'id',
    'point_id',
    'previous_result_id',
    'scope',
    'state',
    'started_at',
    'finished_at',
    'snapshot_at',
    'snapshot_id',
    'database_major',
    'source_schema_version',
    'migration_registry_sha256',
    'app_release_id',
    'application_image_digest',
    'worker_image_digest',
    'object_count',
    'verified_artifact_count',
    'manifest_key',
    'manifest_version_id',
    'manifest_byte_size',
    'manifest_sha256',
    'key_id',
    'retain_until',
    'verification_report_sha256',
    'error_code',
    'recorded_at',
    'recorded_by_role',
    'measured_lag_ms',
    'retained_daily',
    'retained_monthly',
    'retained_intraday',
    'drill_verified_at',
    'drill_report_sha256',
  ]),
});
export function extendOperationalDescriptor<
  T extends Readonly<{ source: string; columns: readonly string[] }>,
>(descriptor: T) {
  return descriptor.source === 'crest_private.export_job_snapshots'
    ? Object.freeze({ ...descriptor, columns: Object.freeze([...descriptor.columns, 'volume_parts']) })
    : descriptor;
}
export const operationalBusinessInventory = Object.freeze([
  ...ownerBusinessSourceInventory.map(extendOperationalDescriptor),
  backupRunSource,
]);
