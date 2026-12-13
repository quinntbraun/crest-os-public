import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fieldService180SourceProfile } from '../src/tooling/field-service180-identity.ts';
import {
  reviewedBooks181Identity,
  reviewedBooks181History,
} from '../src/tooling/reviewed-books181-identity.ts';
import { unclassified173RoutineIdentitySql } from './unclassified173-predecessor.mjs';
import { reviseFunction } from './reviewed-function177.mjs';
import { reviewedBooks181 } from './reviewed-books181.mjs';
import { releaseExport181 } from './release-export181.mjs';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
export async function assembleReviewedBooks181() {
  const source = await read('tests/support/registered180-migration-checksums.json');
  assert.equal(sha256(source), fieldService180SourceProfile.migrationRegistrySha256);
  const registry = JSON.parse(source);
  const previous = registry.migrations.map(({ version, file }) => ({ version, name: file.slice(15, -4) }));
  const history = [...previous, reviewedBooks181Identity];
  assert(reviewedBooks181History(history));
  const guard = `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$${JSON.stringify(previous)}$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='REVIEWED_BOOKS_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO STRICT observed FROM (${unclassified173RoutineIdentitySql}) registered;
  IF observed.routine_count<>2232 OR observed.sha256<>'04cdd7fe6c6e5a8b71e6e88317ae35f54dda9087706f28f2b5a88bb50e7ef4c5'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='REVIEWED_BOOKS_ROUTINES_REQUIRED'; END IF;
END $required$;
`;
  const sql = [
    guard,
    reviseFunction('crest_commands.read_unclassified_outflow_runtime_history()', [
      ['ORDER BY version LIMIT 181', 'ORDER BY version LIMIT 182'],
    ]),
    reviseFunction('crest_commands.read_unclassified_report_history176()', [
      [JSON.stringify(previous), JSON.stringify(history)],
    ]),
    await reviewedBooks181(),
    await releaseExport181(history),
  ].join('\n');
  const { version, name } = reviewedBooks181Identity;
  const migration = { version, file: version + '_' + name + '.sql', sha256: sha256(sql) };
  registry.migrations.push(migration);
  const registryText = JSON.stringify(registry, null, 2) + '\n';
  return { sql, history, migration, registryText, registrySha256: sha256(registryText) };
}

export async function stageReviewedBooks181(sandbox, client) {
  const candidate = await assembleReviewedBooks181();
  await sandbox.applyHeldSql(
    client,
    candidate.sql +
      "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
      reviewedBooks181Identity.version +
      "','" +
      reviewedBooks181Identity.name +
      "');",
  );
  return candidate;
}
