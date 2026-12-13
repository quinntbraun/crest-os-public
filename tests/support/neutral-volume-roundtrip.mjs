import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createOperationalSourceCollector } from '../../src/security/operational-source-collector.ts';
import { verifyPortableVolumes } from '../../src/tooling/verify-portable-volumes.ts';
import { fileDigest } from '../../src/export/portability-zip.ts';
import { postgresTool } from './recovery-drill.mjs';

export async function roundTrip(context, history) {
  const {
    admin,
    sandbox,
    target,
    owner: { business },
  } = context;
  const url = new URL(target);
  const user = 'volume_export_' + randomBytes(6).toString('hex'),
    password = randomBytes(32).toString('hex');
  await admin.query(
    'CREATE ROLE ' +
      user +
      " LOGIN NOINHERIT PASSWORD '" +
      password +
      "'; GRANT crest_export TO " +
      user +
      ' WITH INHERIT FALSE, SET TRUE',
  );
  url.username = user;
  url.password = password;
  const reader = createOperationalSourceCollector({
    environment: 'test',
    businessId: business,
    appReleaseId: 'b'.repeat(40),
    connectionString: url.toString(),
    migrationIdentity: history,
  });
  const signal = AbortSignal.timeout(120000),
    records = await mkdtemp(join(tmpdir(), 'crest-volume-roundtrip-'));
  let capture;
  try {
    capture = await reader.capture(randomUUID(), signal);
    await writeFile(join(records, 'source_manifest.json'), capture.manifest);
    for (const volume of capture.volumes) {
      const data = await capture.spool.load(volume, signal);
      await writeFile(join(records, volume.fileName), data);
      data.fill(0);
    }
    const manifestSha256 = fileDigest(capture.manifest);
    const chunks = [];
    let trial;
    const result = await verifyPortableVolumes(
      {
        records,
        manifestSha256,
        sql: async (text) => {
          if (text.startsWith('DO $check$')) trial = text.slice(0, text.indexOf('COMMIT;'));
          chunks.push(Buffer.from(text));
        },
      },
      signal,
    );
    assert.equal(result.sourceSchemaVersion, history.length);
    assert.equal(
      result.tables,
      history.length === 184 ? 246 : history.length === 183
        ? 244
        : history.length === 182
          ? 243
          : history.length === 181
            ? 242
            : history.length === 180
              ? 241
              : 233,
    );
    assert.equal(result.supplementalTables, 12);
    assert(result.declaredReferences > 1000 && BigInt(result.balancedLines) > 0n);
    if (history.length >= 180) {
      const { exerciseAccountantPackage } = await import('./handoff-evidence180.mjs');
      await exerciseAccountantPackage(admin, records, manifestSha256);
    }
    const neutral = await sandbox.database();
    await postgresTool('psql', neutral, ['-X', '-q', '-v', 'ON_ERROR_STOP=on'], Buffer.concat(chunks));
    const saved = await sandbox.connect(neutral);
    const schema = 'crest_portable_' + capture.generationId.replaceAll('-', '');
    assert.match(schema, /^crest_portable_[a-f0-9]{32}$/);
    // The settlement fixture starts from a posted opening, with no field work or suspense.
    const settlementOnly = (history.length === 183 || history.length === 184) && context.settlementOnly === true;
    for (const name of settlementOnly
      ? [
          'crest.opening_cutovers',
          'crest.legacy_settlements',
          ...(history.length === 184 ? ['crest.statement_csv_batches','crest.statement_csv_entries','crest.statement_imports','crest.statement_import_rows'] : []),
          'crest.financial_events',
          'crest.journal_lines',
          'crest.funding_origins',
          'crest.funding_partitions',
          'crest.customer_fund_lots',
          'crest.fund_lot_range_consumptions',
          'crest.receivable_items',
          'crest.receipt_embedded_fees',
          'crest.fee_components',
          'crest.money_movements',
          'crest.backup_runs',
        ]
      : [
          'crest.clearing_decisions',
          'crest.financial_events',
          'crest.journal_lines',
          'crest.backup_runs',
          'crest.customer_fund_lots',
          ...(history.length >= 181 ? ['crest.book_adjustments'] : []),
          ...(history.length >= 182 ? ['crest.deposit_check_items'] : []),
          ...(history.length >= 180
            ? [
                'crest.service_photo_attempts',
                'crest.service_photo_originals',
                'crest.service_photo_revisions',
                'crest.outreach_drafts',
                'crest.outreach_events',
                'crest.owner_preferences',
                'crest.quote_travel_decisions',
                'crest.review_observations',
              ]
            : []),
        ]) {
      const expected = (await admin.query('SELECT count(*) FROM ' + name)).rows[0].count;
      const actual = (await saved.query('SELECT count(*) FROM ' + schema + '.' + name.replace('.', '_')))
        .rows[0].count;
      assert.equal(actual, expected);
      assert(BigInt(actual) > 0n);
    }
    // The entry-by-entry test must not require 500,000 full scans at F8.
    const indexes = await saved.query(
      "SELECT indexdef FROM pg_indexes WHERE schemaname=$1 AND tablename='crest_journal_lines'",
      [schema],
    );
    for (const column of ['entry_id', 'account_id']) {
      assert(
        indexes.rows.some((row) => row.indexdef.endsWith('(' + column + ')')),
        column,
      );
    }
    assert.match(trial, /NEUTRAL_TRIAL_BALANCE_REQUIRED/);
    await saved.query('BEGIN');
    try {
      const lines = schema + '.crest_journal_lines';
      const update = await saved.query(
        'UPDATE ' +
          lines +
          ' SET debit_cents=(debit_cents::numeric+1)::text WHERE id=(SELECT id FROM ' +
          lines +
          ' LIMIT 1)',
      );
      assert.equal(update.rowCount, 1);
      await assert.rejects(saved.query(trial), /NEUTRAL_TRIAL_BALANCE_REQUIRED/);
    } finally {
      await saved.query('ROLLBACK');
    }
    await saved.end();
    await assert.rejects(verifyPortableVolumes({ records, manifestSha256: '0'.repeat(64) }, signal));
    await writeFile(join(records, capture.volumes[0].fileName), Buffer.from('tampered'));
    await assert.rejects(verifyPortableVolumes({ records, manifestSha256 }, signal));
  } finally {
    await capture?.dispose();
    await rm(records, { recursive: true, force: true });
  }
}
