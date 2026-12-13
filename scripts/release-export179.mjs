import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { operations178SourceProfile } from '../src/tooling/operations178-identity.ts';
import { reviseFunction } from './reviewed-function177.mjs';

const base = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
const roster = (source) => JSON.stringify([source.map(({ version, name }) => [version, name])]);

// Protocol and table layout are unchanged. Admit both retained 178 jobs and
// new 179 jobs. Only the new versioned command binds a new 179 request.
export async function releaseExport179(history) {
  assert.equal(history.length, 179);
  const before = await readFile(
    new URL('../supabase/migrations/20270602185600_operational_continuity.sql', import.meta.url),
    'utf8',
  );
  assert.equal(createHash('sha256').update(before).digest('hex'), operations178SourceProfile.migrationSha256);
  const command = 'crest_commands.request_current_source_export_v21_for_execution';
  const start = before.indexOf('CREATE FUNCTION ' + command + '(');
  const stop = before.indexOf('RESET ROLE;', start);
  assert(start > 0 && stop > start);
  let request = before.slice(start, stop);
  assert.equal(request.match(/\b178\b/g)?.length, 3);
  assert.equal(request.split(command).length, 4);
  request = request.replaceAll('_v21_for_execution', '_v22_for_execution').replace(/\b178\b/g, '179');
  const originals = '136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179';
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
    total_bytes BETWEEN 2 AND CASE WHEN source_schema_version IN(178,179) THEN 8589934592 ELSE 67108864 END),
  ADD CONSTRAINT export_job_snapshots_volume_index CHECK(
    CASE WHEN source_schema_version IN(178,179)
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
  const versions = ['177,178)', '177,178,179)'];
  const logical = ["'177'::jsonb,'178'::jsonb)", "'177'::jsonb,'178'::jsonb,'179'::jsonb)"];
  const volume = ['j.source_schema_version=178', 'j.source_schema_version IN(178,179)'];
  const edits = [
    ['crest_private.source_export_receipt(uuid,uuid,uuid)', [logical]],
    ['crest_private.source_export_request_reference_valid(jsonb)', [logical]],
    [
      'crest_private.source_export_snapshot_plan(text,crest_private.export_jobs)',
      [
        [...versions, 3],
        [...volume, 2],
      ],
    ],
    ['crest_private.guard_source_export_snapshot()', [volume]],
    ['crest_private.source_export_part_source(text,crest_private.export_jobs)', [volume]],
    [
      'crest_commands.record_source_export_snapshot(' + base + ',uuid,text)',
      [['j.source_schema_version<>178', 'j.source_schema_version NOT IN(178,179)']],
    ],
    ['crest_private.native_export_storage_permit(text,text,text,jsonb)', [versions]],
    ['crest_commands.read_source_export_original(' + base + ',uuid,uuid,text,uuid)', [[...versions, 2]]],
    [
      'crest_commands.record_financial_report_download_access(' + base + ',uuid,jsonb)',
      [
        [roster(history.slice(0, 178)), roster(history)],
        ['ORDER BY version LIMIT 179) bounded_history', 'ORDER BY version LIMIT 180) bounded_history'],
      ],
    ],
  ];
  return constraints + edits.map(([name, changes]) => reviseFunction(name, changes)).join('\n');
}
