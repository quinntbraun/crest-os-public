import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolutionReference176SourceProfile} from '../src/tooling/resolution-reference176-identity.ts';

function replaceOnce(sql, previous, next) {
  assert.equal(sql.split(previous).length, 2, 'OWNER_EXPORT_PREDECESSOR_MOVED');
  return sql.replace(previous, () => next);
}

// Keep all retained formats readable. Only a v20 request can create a new
// v177 job. Reuse the verified lock, audit, path and original checks verbatim.
export async function ownerExportAdmission177(history) {
  const prior = await readFile(new URL('../supabase/migrations/20270531185600_unclassified_resolution_reference_recovery.sql',
    import.meta.url), 'utf8');
  assert.equal(createHash('sha256').update(prior).digest('hex'), resolutionReference176SourceProfile.migrationSha256);
  const start = prior.indexOf('RESET ROLE;', prior.indexOf('-- Held176 revision2:'));
  const end = prior.indexOf('-- Unregistered report handoff.', start);
  const last = prior.indexOf('REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;', end);
  assert(start > 0 && end > start && last > end);
  let protocol = prior.slice(start, end);
  const request = protocol.indexOf('CREATE FUNCTION crest_commands.request_current_source_export_v19_for_execution(');
  const reset = protocol.indexOf('RESET ROLE;', request);
  assert(request > 0 && reset > request);
  const command = protocol.slice(request, reset);
  assert.equal(command.match(/\b176\b/g)?.length, 3);
  protocol = replaceOnce(protocol, command, command.replace(/\b176\b/g, '177'));
  const versions = '173,175,176)';
  const json = "'173'::jsonb,'175'::jsonb,'176'::jsonb)";
  assert(protocol.split(versions).length > 4 && protocol.includes(json));
  protocol = protocol.replaceAll('request_current_source_export_v19_for_execution', 'request_current_source_export_v20_for_execution')
    .replaceAll(versions, '173,175,176,177)')
    .replaceAll(json, "'173'::jsonb,'175'::jsonb,'176'::jsonb,'177'::jsonb)");

  const marker = "DECLARE history jsonb;known jsonb:='";
  const literalStart = prior.indexOf(marker, end) + marker.length;
  const literalEnd = prior.indexOf("'::jsonb;", literalStart);
  const previous = prior.slice(literalStart, literalEnd);
  const roster = history.map(row => [row.version, row.name]);
  assert.deepEqual(JSON.parse(previous).at(-1), roster.slice(0, 176));
  let report = prior.slice(prior.indexOf('RESET ROLE;', end), prior.indexOf(';', last) + 1);
  report = replaceOnce(report, previous, JSON.stringify([roster]));
  report = replaceOnce(report, 'crest.financial-report-download.v1', 'crest.financial-report-download.v2');
  report = replaceOnce(report, 'ORDER BY version LIMIT 177) bounded_history','ORDER BY version LIMIT 178) bounded_history');
  report = replaceOnce(report, "'customer_funds','receivable_aging')",
    "'customer_funds','receivable_aging','operating_summary','general_ledger','analysis_workbook','reference_history')");
  report = replaceOnce(report, "(pdf|csv)$'", "(pdf|csv|xlsx)$'\n OR ((metadata->>'kind'='analysis_workbook') IS DISTINCT FROM (metadata->>'filename' LIKE '%.xlsx'))");
  return protocol + report + '\n';
}
