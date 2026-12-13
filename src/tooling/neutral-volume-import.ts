import { volumeControls } from '../export/volume-controls.ts';
import 'server-only';
import type { VolumeManifest } from '../export/volume-manifest.ts';
import type { VolumeControls } from '../export/volume-controls.ts';
import type { BusinessStreamRow } from '../security/business-source-stream.ts';
import type { VolumeTable } from '../security/source-volume-records.ts';

type Write = (sql: string) => Promise<void>;
type Descriptor = Pick<VolumeTable, 'source' | 'columns' | 'primaryKey'>;
function check(value: unknown): asserts value {
  if (!value) throw Error('NEUTRAL_IMPORT_REQUIRED');
}
function id(value: string) {
  check(/^[a-z_][a-z0-9_]{0,62}$/.test(value));
  return '"' + value + '"';
}
// Text COPY framing preserves exact financial, JSON and identifier spelling.
// It also keeps customer input out of SQL, identifiers and psql commands.
function copyCell(value: string | null | undefined) {
  if (value === null) return '\\N';
  check(typeof value === 'string' && !value.includes('\0'));
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\t', '\\t')
    .replaceAll('\n', '\\n')
    .replaceAll('\r', '\\r');
}

// Generates a separate inspection schema only. It has no application logins,
// provider calls, production routes, encryption keys or write authority.
export async function neutralVolumeImport(manifest: VolumeManifest, write: Write) {
  const schema = id('crest_portable_' + manifest.generationId.replaceAll('-', ''));
  const table = (source: string) => schema + '.' + id(source.replace('.', '_'));
  const seen = new Set<string>();
  await write(`\\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL client_encoding='UTF8';
SET LOCAL standard_conforming_strings=on;
CREATE SCHEMA ${schema};
REVOKE ALL ON SCHEMA ${schema} FROM PUBLIC;
`);
  async function batch(
    descriptor: Descriptor,
    rows: readonly BusinessStreamRow[],
    first: boolean,
    last: boolean,
  ) {
    const { source, columns, primaryKey } = descriptor;
    const target = table(source);
    if (first) {
      check(!seen.has(source));
      seen.add(source);
      const fields = columns.map((column) => id(column) + ' text COLLATE "C"');
      const pk = primaryKey.map(id).join(',');
      await write(
        'CREATE TABLE ' +
          target +
          ' (' +
          fields.join(',') +
          ',PRIMARY KEY(' +
          pk +
          '));\nCOPY ' +
          target +
          ' FROM STDIN;\n',
      );
    }
    let part = '';
    for (const row of rows) {
      part += columns.map((key) => copyCell(row[key])).join('\t') + '\n';
      if (part.length >= 1048576) {
        await write(part);
        part = '';
      }
    }
    if (part) await write(part);
    if (last) await write('\\.\n');
  }
  async function finish(controls: VolumeControls) {
    volumeControls(controls, manifest.snapshotToken, manifest.sourceSchemaVersion);
    check(seen.size === manifest.sourceCount + 12);
    // EXISTS favors low startup cost. With a text primary key only, Postgres
    // can re-scan every line for every entry while looking for a first bad
    // group. Build these access paths once, after the bulk COPY.
    const lines = table('crest.journal_lines'),
      entries = table('crest.journal_entries');
    await write(`CREATE INDEX ON ${lines}(entry_id);\nCREATE INDEX ON ${lines}(account_id);\n`);
    for (const name of seen) await write('ANALYZE ' + table(name) + ';\n');
    const references = controls.foreignKeys;
    for (const [index, [from, local, to, remote]] of references.entries()) {
      check(seen.has(from) && seen.has(to));
      const populated = local.map((c) => 'a.' + id(c) + ' IS NOT NULL').join(' AND ');
      const match = local.map((c, i) => 'a.' + id(c) + '=b.' + id(remote[i]!)).join(' AND ');
      await write(`DO $ref$ BEGIN
 IF EXISTS(SELECT FROM ${table(from)} a WHERE ${populated}
   AND NOT EXISTS(SELECT FROM ${table(to)} b WHERE ${match}))
 THEN RAISE EXCEPTION 'PORTABLE_REFERENCE_${index + 1}_REQUIRED'; END IF;
END $ref$;
`);
    }
    // Decimal strings and account UUIDs have already passed the independent
    // volume control parser. Account descriptions never become SQL.
    const expected = controls.accounts.map(
      (a) =>
        `('${a.accountId}'::text,${a.lines}::numeric,${a.debitCents}::numeric,${a.creditCents}::numeric)`,
    );
    const chart = expected.length ? 'VALUES ' + expected.join(',') : 'SELECT NULL::text,0,0,0 WHERE false';
    await write(`DO $check$ BEGIN
 IF (SELECT count(*) FROM ${entries})<>${controls.entries}
 OR (SELECT count(*) FROM ${lines})<>${controls.lines}
 OR EXISTS(SELECT FROM ${entries} e LEFT JOIN ${lines} l ON l.entry_id=e.id
   GROUP BY e.id HAVING count(l.id)<2 OR sum(l.debit_cents::numeric)<>sum(l.credit_cents::numeric))
 OR EXISTS(WITH expected(account_id,n,d,c) AS (${chart}),
   actual AS (SELECT a.id AS account_id,count(l.id) AS n,coalesce(sum(l.debit_cents::numeric),0) AS d,
     coalesce(sum(l.credit_cents::numeric),0) AS c FROM ${table('crest.accounts')} a
     LEFT JOIN ${lines} l ON l.account_id=a.id GROUP BY a.id)
   SELECT FROM expected e FULL JOIN actual a ON a.account_id=e.account_id
    WHERE ROW(e.n,e.d,e.c) IS DISTINCT FROM ROW(a.n,a.d,a.c))
 THEN RAISE EXCEPTION 'NEUTRAL_TRIAL_BALANCE_REQUIRED'; END IF;
END $check$;
COMMIT;
`);
  }
  return Object.freeze({ batch, finish });
}
