import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { checkedReports179SourceProfile } from '../src/tooling/checked-reports179-identity.ts';
import { fieldSources } from '../src/bookkeeping/field-source-columns.ts';
import { reviseFunction } from './reviewed-function177.mjs';

const base = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
const roster = (source) => JSON.stringify([source.map(({ version, name }) => [version, name])]);

// A new versioned request binds the field edition to the exact release.
export async function releaseExport180(history) {
  assert.equal(history.length, 180);
  const before = await readFile(
    new URL('../supabase/migrations/20270603185600_checked_reports.sql', import.meta.url),
    'utf8',
  );
  assert.equal(
    createHash('sha256').update(before).digest('hex'),
    checkedReports179SourceProfile.migrationSha256,
  );
  const command = 'crest_commands.request_current_source_export_v22_for_execution';
  const start = before.indexOf('CREATE FUNCTION ' + command + '(');
  const stop = before.indexOf('RESET ROLE;', start);
  assert(start > 0 && stop > start);
  let request = before.slice(start, stop);
  assert.equal(request.match(/\b179\b/g)?.length, 3);
  assert.equal(request.split(command).length, 4);
  request = request.replaceAll('_v22_for_execution', '_v23_for_execution').replace(/\b179\b/g, '180');
  const originals = '136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180';
  const current = '134,135,' + originals;
  const constraints = `RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_jobs
  DROP CONSTRAINT export_jobs_profile_schema_check,
  ADD CONSTRAINT export_jobs_profile_schema_check CHECK(
   (profile='crest.business-source-journal-bundle.v1' AND source_schema_version=43) OR
   (profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(${current})));
ALTER TABLE crest_private.export_job_snapshots
  DROP CONSTRAINT export_job_snapshots_source_schema_version_check,
  DROP CONSTRAINT export_job_snapshots_request_text_check,
  DROP CONSTRAINT export_job_snapshots_total_bytes_check,
  DROP CONSTRAINT export_job_snapshots_volume_index,
  ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,${current})),
  ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(
    octet_length(request_text) BETWEEN 1 AND CASE WHEN source_schema_version IN(${originals}) THEN 33554432 ELSE 1048576 END),
  ADD CONSTRAINT export_job_snapshots_total_bytes_check CHECK(
    total_bytes BETWEEN 2 AND CASE WHEN source_schema_version IN(178,179,180) THEN 8589934592 ELSE 67108864 END),
  ADD CONSTRAINT export_job_snapshots_volume_index CHECK(
    CASE WHEN source_schema_version IN(178,179,180)
       THEN volume_parts IS NOT NULL AND jsonb_typeof(volume_parts)='array' AND jsonb_array_length(volume_parts)=file_count
       ELSE volume_parts IS NULL END);
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_command_owner;
${request}
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
RESET ROLE;
`;
  const versions = ['177,178,179)', '177,178,179,180)'];
  const logical = ["'178'::jsonb,'179'::jsonb)", "'178'::jsonb,'179'::jsonb,'180'::jsonb)"];
  const volume = ['j.source_schema_version IN(178,179)', 'j.source_schema_version IN(178,179,180)'];
  const kinds = [
    "'supplier_document','condition_photo')",
    "'supplier_document','condition_photo','service_photo')",
  ];
  const edits = [
    ['crest_private.source_export_receipt(uuid,uuid,uuid)', [logical]],
    ['crest_private.source_export_request_reference_valid(jsonb)', [logical]],
    [
      'crest_private.source_export_snapshot_plan(text,crest_private.export_jobs)',
      [
        [...versions, 3],
        [...volume, 2],
        [
          "AND crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true",
          `AND (crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true OR
    (j.source_schema_version<180 AND EXISTS(SELECT FROM jsonb_array_elements(p->'originals'->'files') WHERE value->>'kind'='service_photo')))`,
        ],
      ],
    ],
    ['crest_private.guard_source_export_snapshot()', [volume]],
    ['crest_private.source_export_part_source(text,crest_private.export_jobs)', [volume]],
    [
      'crest_commands.record_source_export_snapshot(' + base + ',uuid,text)',
      [['j.source_schema_version NOT IN(178,179)', 'j.source_schema_version NOT IN(178,179,180)']],
    ],
    ['crest_private.native_export_storage_permit(text,text,text,jsonb)', [versions]],
    [
      'crest_private.source_export_original_index_valid(jsonb)',
      [
        kinds,
        [
          "f->>'kind'='condition_photo' AND extension='pdf'",
          "f->>'kind' IN('condition_photo','service_photo') AND extension='pdf'",
        ],
        [
          "f->>'kind'<>'condition_photo' AND f->'attachmentId'",
          "f->>'kind' NOT IN('condition_photo','service_photo') AND f->'attachmentId'",
        ],
      ],
    ],
    [
      'crest_private.current_source_export_original(uuid,text,uuid)',
      [
        [
          " ELSIF kind='supplier_document' THEN",
          ` ELSIF kind='service_photo' THEN
  SELECT a.dispatch_id,o.detected_type,o.byte_size,o.sha256,
   'originals/'||business::text||'/'||a.dispatch_id::text,o.verified_at
  INTO source_object_id,source_media_type,source_byte_size,source_sha256,source_object_key,source_recorded_at
  FROM crest.service_photo_originals o JOIN crest.service_photo_attempts a
  ON (a.business_id,a.id,a.expected_sha256,a.byte_size,a.declared_type)=(o.business_id,o.photo_id,o.sha256,o.byte_size,o.detected_type)
  WHERE o.business_id=business AND o.photo_id=attachment;
 ELSIF kind='supplier_document' THEN`,
        ],
        [
          "'domain',kind,'key',original_key",
          "'domain',CASE WHEN kind='service_photo' THEN 'condition_photo' ELSE kind END,'key',original_key",
        ],
      ],
    ],
    [
      'crest_commands.read_source_export_original(' + base + ',uuid,uuid,text,uuid)',
      [
        [...versions, 2],
        kinds,
        [
          "IF NOT FOUND OR original_index->>'profile'",
          "IF NOT FOUND OR (requested_kind='service_photo' AND context->'header'->>'sourceSchemaVersion' IS DISTINCT FROM '180') OR original_index->>'profile'",
        ],
      ],
    ],
    [
      'crest_commands.record_financial_report_download_access(' + base + ',uuid,jsonb)',
      [
        [roster(history.slice(0, 179)), roster(history)],
        ['ORDER BY version LIMIT 180) bounded_history', 'ORDER BY version LIMIT 181) bounded_history'],
      ],
    ],
  ];
  return (
    constraints + edits.map(([name, changes]) => reviseFunction(name, changes)).join('\n') + fieldDictionary()
  );
}

function fieldDictionary() {
  const names = fieldSources
    .map(({ source, columns }) => {
      assert(/^crest\.[a-z_]+$/.test(source) && columns.every((c) => /^[a-z_0-9]+$/.test(c)));
      return "'" + source + "'";
    })
    .join(',');
  const entries = fieldSources
    .map(({ source, columns }) => "('" + source + "',ARRAY['" + columns.join("','") + "'],'business_id')")
    .join(',\n');
  const token = ["'crest.business.rows/operations-v29'", "'crest.business.rows/field-v30'"];
  return (
    reviseFunction('crest_private.business_source_dictionary_unclassified()', [
      ['UNION ALL SELECT * FROM(VALUES', 'UNION ALL SELECT * FROM(VALUES\n' + entries + ','],
    ]) +
    reviseFunction(
      'crest_commands.business_source_page_unclassified(uuid,text,text,pg_catalog._text,integer)',
      [token, ['d.source_name=ANY(ARRAY[', 'd.source_name=ANY(ARRAY[' + names + ',']],
    ) +
    reviseFunction('crest_commands.open_business_source_rows(uuid,text,text)', [token]) +
    reviseFunction('crest_commands.business_volume_controls(uuid,text)', [token]) +
    `RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $field_export$
DECLARE d record; relation regclass; found_count integer:=0;
BEGIN
 IF (SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>241
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_EXPORT_SCOPE_REQUIRED'; END IF;
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified() WHERE source_name IN (${names})
 LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole
    AND relrowsecurity AND relforcerowsecurity)
    OR d.fields IS DISTINCT FROM (SELECT array_agg(attname::text ORDER BY attnum) FROM pg_attribute
       WHERE attrelid=relation AND attnum>0 AND NOT attisdropped)
    OR has_table_privilege('crest_web',relation,'SELECT,INSERT,UPDATE,DELETE')
    OR has_any_column_privilege('crest_web',relation,'SELECT,INSERT,UPDATE')
    OR has_any_column_privilege('crest_backup_reader',relation,'INSERT,UPDATE')
    OR has_any_column_privilege('crest_business_source_owner',relation,'INSERT,UPDATE')
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_EXPORT_SCHEMA_REQUIRED',DETAIL=d.source_name; END IF;
  found_count:=found_count+1;
 END LOOP;
 IF found_count<>8 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_EXPORT_SCOPE_REQUIRED'; END IF;
END $field_export$;
RESET ROLE;
`
  );
}
