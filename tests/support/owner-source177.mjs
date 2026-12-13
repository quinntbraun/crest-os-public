import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createOwnerOperations177BusinessSourceCollector } from '../../src/security/business-foundation-collector.ts';
import { captureHeldOwnerCandidateSource } from '../../src/bookkeeping/held-owner-source.ts';
import { captureOwnerOperations177BusinessExportComponents } from '../../src/security/unclassified-business-export-components.ts';
import { readCurrentBusinessCsv } from '../../src/security/current-business-source-csv.ts';
import { verifyClearingSource } from '../../src/bookkeeping/clearing-source-integrity.ts';
import { verifyOwnerReviews } from '../../src/reports/owner-review-history.ts';
import { ownerOperations177SourceProfile as profile } from '../../src/tooling/owner-operations177-identity.ts';

export async function verifyOwnerSource177({ sandbox, admin, target, business, exerciseNeutral = false }) {
  const url = new URL(target);
  assert.equal(url.hostname, '127.0.0.1');
  assert.match(url.pathname, /^\/crest_migrate_[a-f0-9]{16}$/);
  const login = 'export177_' + randomBytes(8).toString('hex'),
    password = randomBytes(32).toString('hex');
  await admin.query(
    'CREATE ROLE "' +
      login +
      '" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \'' +
      password +
      "'",
  );
  await admin.query('GRANT crest_export TO "' + login + '" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  url.username = login;
  url.password = password;
  const config = {
    environment: 'test',
    businessId: business,
    appReleaseId: 'a'.repeat(40),
    migrationIdentity: (
      await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')
    ).rows,
    connectionString: url.toString(),
  };
  const collect = createOwnerOperations177BusinessSourceCollector(config, profile.registered);
  const reader = await sandbox.connect(target);
  let expected;
  try {
    await reader.query('SET ROLE crest_export');
    await assert.rejects(reader.query('SELECT id FROM crest.clearing_decisions'), { code: '42501' });
    await assert.rejects(reader.query('SELECT id FROM crest.unclassified_inflow_returns'), { code: '42501' });
    await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const run = async (sql, args) => (await reader.query(sql, args)).rows;
    expected = (
      await captureHeldOwnerCandidateSource('ownerOperations', business, run, () => {})
    ).forRecoveryTools();
    const checking = structuredClone(expected);
    const rows = (table) => checking.sources.find((s) => s.source === table).rows;
    const damage = (name, column, verify) => {
      const row = rows(name)[0];
      if (!row) return;
      const prior = row[column];
      row[column] = 'corrupted';
      assert.throws(() => verify(checking));
      row[column] = prior;
    };
    damage('crest.clearing_decisions', 'cents', verifyClearingSource);
    damage('crest.unclassified_inflow_returns', 'ranges', verifyClearingSource);
    damage('crest.owner_contribution_movements', 'cents', verifyClearingSource);
    damage('crest.allocation_unapplications', 'fund_application_id', verifyClearingSource);
    damage('crest.customer_fund_applications', 'first_cent', verifyClearingSource);
    const decision = rows('crest.clearing_decisions')[0];
    if (decision) {
      const line = rows('crest.journal_lines').find((l) => l.clearing_decision_id === decision.id);
      const prior = line.credit_cents;
      line.credit_cents = String(BigInt(prior) + 1n);
      assert.throws(() => verifyClearingSource(checking));
      line.credit_cents = prior;
    }
    const review = rows('crest_private.operations').find((o) => o.command_type.startsWith('owner.'));
    if (review) {
      const prior = review.payload_hash;
      review.payload_hash = '0'.repeat(64);
      assert.throws(() => verifyOwnerReviews(checking));
      review.payload_hash = prior;
    }
    await reader.query('ROLLBACK');
  } finally {
    await reader.end();
  }
  const active = collect(AbortSignal.timeout(120000));
  await assert.rejects(collect(AbortSignal.timeout(120000)));
  let envelope;
  try {
    envelope = await active;
  } catch (error) {
    const diagnostic = await sandbox.connect(target);
    try {
      await diagnostic.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      await diagnostic.query('SET LOCAL ROLE crest_export');
      await captureOwnerOperations177BusinessExportComponents(
        business,
        config.appReleaseId,
        async (sql, args) => (await diagnostic.query(sql, args)).rows,
        () => {},
        profile.registered,
      );
    } finally {
      await diagnostic.end();
    }
    throw error;
  }
  assert.throws(() => JSON.stringify(envelope));
  const data = envelope.forUnclassifiedBusinessServer(),
    manifest = JSON.parse(data.manifest);
  assert.equal(manifest.businessSourceCount, 232);
  assert.equal(manifest.sourceSchemaVersion, 177);
  assert.equal(manifest.normalRuntimeAdmission, profile.registered);
  assert.equal(manifest.financialHistoryVerified, true);
  const escapes = JSON.parse(Buffer.from(data.files['source_escape_map.json']).toString());
  for (const file of manifest.files) {
    assert.equal(file.sha256, createHash('sha256').update(data.files[file.name]).digest('hex'));
    assert.equal(file.bytes, data.files[file.name].byteLength);
  }
  for (const source of expected.sources) {
    const name = source.source.replace('.', '_') + '.csv';
    const actual = readCurrentBusinessCsv(
      Buffer.from(data.files[name]).toString(),
      source.columns,
      escapes[name],
    );
    assert.deepEqual(actual, source.rows);
  }
  assert(Buffer.from(data.files['business_records.xlsx']).subarray(0, 2).equals(Buffer.from('PK')));
  if (exerciseNeutral) {
    const neutral = await sandbox.connect(await sandbox.database());
    try {
      await neutral.query(Buffer.from(data.files['neutral_reimport.txt']).toString());
      for (const source of expected.sources) {
        const table = source.source.replace('.', '_');
        assert.match(table, /^[a-z_0-9]+$/);
        const result = await neutral.query(
          'SELECT * FROM crest_owner_source."' +
            table +
            '" ORDER BY ' +
            source.primaryKey.map((key) => '"' + key + '" COLLATE "C"').join(','),
        );
        assert.deepEqual(result.rows, source.rows);
      }
    } finally {
      await neutral.end();
    }
  }
  return data.proof;
}
