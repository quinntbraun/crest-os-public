import { fieldSources } from '../bookkeeping/field-source-columns.ts';
import { fieldHistory } from '../operations/field-history.ts';
import { fieldParentColumns } from '../operations/field-history-parents.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';

type Descriptor = Readonly<{ source: string; columns: readonly string[]; filter?: string }>;
const operationColumns = 'business_id operation_id actor_id created_by origin import_row_id ';
const journal: readonly Descriptor[] = [
  {
    source: 'crest_private.operations',
    columns: (
      operationColumns +
      'command_type recovery_epoch state schema_version result_schema_version payload_hash result'
    ).split(' '),
    filter: "command_type LIKE 'field.%'",
  },
  {
    source: 'crest_private.audit_events',
    columns: (operationColumns + 'id entity_kind entity_id entity_version action delta').split(' '),
    filter: "(action LIKE 'field.%' OR entity_kind='field_records')",
  },
];
const parents: readonly Descriptor[] = Object.entries(fieldParentColumns).map(([source, names]) => ({
  source,
  columns: ['business_id', ...names.split(' ')],
}));

// This reader runs on the same leased repeatable-read transaction as the
// database fingerprint. Only the sealed descriptors above supply SQL names.
// Reproduce the export scalar encoding independently of the command roles.
function projection(name: string) {
  const key = '"' + name + '"';
  if (name.endsWith('_at'))
    return `to_char(${key} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS ${key}`;
  return key + '::text AS ' + key;
}
export async function verifyFieldService180(query: RecoveryBackupSnapshot['query'], business: string) {
  const replay = fieldHistory(business);
  // An upgraded database may have years of appointments predating this feature.
  // Avoid loading their parents at all when there are no referencing records.
  const linked = (
    await query(
      `SELECT
  EXISTS(SELECT FROM crest.quote_travel_decisions WHERE business_id=$1) AS travel,
  EXISTS(SELECT FROM crest.outreach_drafts WHERE business_id=$1) OR
  EXISTS(SELECT FROM crest.outreach_events WHERE business_id=$1) OR
  EXISTS(SELECT FROM crest.review_observations WHERE business_id=$1) AS contact`,
      [business],
    )
  ).rows[0];
  const needed = parents.filter((d) =>
    d.source === 'crest.quote_revisions' ? linked.travel : linked.contact,
  );
  const checks: readonly Descriptor[] = [...journal, ...needed, ...fieldSources];
  for (const { source, columns, filter } of checks) {
    const statement =
      'DECLARE crest_field_history NO SCROLL CURSOR FOR SELECT ' +
      columns.map(projection).join(',') +
      ' FROM ONLY ' +
      source +
      ' WHERE business_id=$1::uuid' +
      (filter ? ' AND ' + filter : '');
    await query(statement, [business]);
    try {
      for (;;) {
        const { rows } = await query('FETCH FORWARD 256 FROM crest_field_history');
        replay.batch(source, rows);
        if (rows.length < 256) break;
      }
    } finally {
      await query('CLOSE crest_field_history');
    }
  }
  replay.finish();
}
