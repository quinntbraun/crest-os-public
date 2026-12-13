import {
  statementCsv184History,
  statementCsv184SourceProfile,
} from '../../src/tooling/statement-csv184-identity.ts';
import { statementCsv184RecoveryCatalog } from '../../src/tooling/statement-csv184-catalog.ts';
import {
  settlementClose183History,
  settlementClose183SourceProfile,
} from '../../src/tooling/settlement-close183-identity.ts';
import { settlementClose183RecoveryCatalog } from '../../src/tooling/settlement-close183-catalog.ts';
import {
  physicalMoney182History,
  physicalMoney182SourceProfile,
} from '../../src/tooling/physical-money182-identity.ts';
import { physicalMoney182RecoveryCatalog } from '../../src/tooling/physical-money182-catalog.ts';
import {
  reviewedBooks181History,
  reviewedBooks181SourceProfile,
} from '../../src/tooling/reviewed-books181-identity.ts';
import { reviewedBooks181RecoveryCatalog } from '../../src/tooling/reviewed-books181-catalog.ts';
import {
  fieldService180History,
  fieldService180SourceProfile,
} from '../../src/tooling/field-service180-identity.ts';
import { fieldService180RecoveryCatalog } from '../../src/tooling/field-service180-catalog.ts';
import {
  checkedReports179History,
  checkedReports179SourceProfile,
} from '../../src/tooling/checked-reports179-identity.ts';
import { checkedReports179RecoveryCatalog } from '../../src/tooling/checked-reports179-catalog.ts';
import {
  operations178History,
  operations178SourceProfile,
} from '../../src/tooling/operations178-identity.ts';
import { operations178RecoveryCatalog } from '../../src/tooling/operations178-catalog.ts';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { unclassified173RoutineIdentitySql } from '../../scripts/unclassified173-predecessor.mjs';
import { postgresTool } from './recovery-drill.mjs';
import {
  ownerOperations177History,
  ownerOperations177SourceProfile,
} from '../../src/tooling/owner-operations177-identity.ts';
import { ownerOperations177RecoveryCatalog } from '../../src/tooling/owner-operations177-catalog.ts';
import {
  captureInstanceSources184,
  formatInstanceSourceExport184,
  captureCandidateInstanceSources184,
  formatCandidateInstanceSourceExport184,
  captureInstanceSources183,
  formatInstanceSourceExport183,
  captureCandidateInstanceSources183,
  formatCandidateInstanceSourceExport183,
  captureInstanceSources182,
  formatInstanceSourceExport182,
  captureCandidateInstanceSources182,
  formatCandidateInstanceSourceExport182,
  captureInstanceSources181,
  formatInstanceSourceExport181,
  captureCandidateInstanceSources181,
  formatCandidateInstanceSourceExport181,
  captureInstanceSources180,
  formatInstanceSourceExport180,
  captureCandidateInstanceSources180,
  formatCandidateInstanceSourceExport180,
  captureInstanceSources179,
  formatInstanceSourceExport179,
  captureCandidateInstanceSources179,
  formatCandidateInstanceSourceExport179,
  captureInstanceSources178,
  formatInstanceSourceExport178,
  captureCandidateInstanceSources178,
  formatCandidateInstanceSourceExport178,
  captureCandidateInstanceSources177,
  formatCandidateInstanceSourceExport177,
  captureInstanceSources177,
  formatInstanceSourceExport177,
  formatInstanceSourceExport176,
} from '../../src/tooling/operator-source-export.ts';

const releases = [
  {
    matches: statementCsv184History,
    version: statementCsv184SourceProfile,
    catalog: statementCsv184RecoveryCatalog,
    capture: statementCsv184SourceProfile.registered
      ? captureInstanceSources184
      : captureCandidateInstanceSources184,
    format: statementCsv184SourceProfile.registered
      ? formatInstanceSourceExport184
      : formatCandidateInstanceSourceExport184,
  },
  {
    matches: settlementClose183History,
    version: settlementClose183SourceProfile,
    catalog: settlementClose183RecoveryCatalog,
    capture: settlementClose183SourceProfile.registered
      ? captureInstanceSources183
      : captureCandidateInstanceSources183,
    format: settlementClose183SourceProfile.registered
      ? formatInstanceSourceExport183
      : formatCandidateInstanceSourceExport183,
  },
  {
    matches: physicalMoney182History,
    version: physicalMoney182SourceProfile,
    catalog: physicalMoney182RecoveryCatalog,
    capture: physicalMoney182SourceProfile.registered
      ? captureInstanceSources182
      : captureCandidateInstanceSources182,
    format: physicalMoney182SourceProfile.registered
      ? formatInstanceSourceExport182
      : formatCandidateInstanceSourceExport182,
  },
  {
    matches: reviewedBooks181History,
    version: reviewedBooks181SourceProfile,
    catalog: reviewedBooks181RecoveryCatalog,
    capture: reviewedBooks181SourceProfile.registered
      ? captureInstanceSources181
      : captureCandidateInstanceSources181,
    format: reviewedBooks181SourceProfile.registered
      ? formatInstanceSourceExport181
      : formatCandidateInstanceSourceExport181,
  },
  {
    matches: ownerOperations177History,
    version: ownerOperations177SourceProfile,
    catalog: ownerOperations177RecoveryCatalog,
    capture: ownerOperations177SourceProfile.registered
      ? captureInstanceSources177
      : captureCandidateInstanceSources177,
    format: ownerOperations177SourceProfile.registered
      ? formatInstanceSourceExport177
      : formatCandidateInstanceSourceExport177,
  },
  {
    matches: operations178History,
    version: operations178SourceProfile,
    catalog: operations178RecoveryCatalog,
    capture: operations178SourceProfile.registered
      ? captureInstanceSources178
      : captureCandidateInstanceSources178,
    format: operations178SourceProfile.registered
      ? formatInstanceSourceExport178
      : formatCandidateInstanceSourceExport178,
  },
  {
    matches: checkedReports179History,
    version: checkedReports179SourceProfile,
    catalog: checkedReports179RecoveryCatalog,
    capture: checkedReports179SourceProfile.registered
      ? captureInstanceSources179
      : captureCandidateInstanceSources179,
    format: checkedReports179SourceProfile.registered
      ? formatInstanceSourceExport179
      : formatCandidateInstanceSourceExport179,
  },
  {
    matches: fieldService180History,
    version: fieldService180SourceProfile,
    catalog: fieldService180RecoveryCatalog,
    capture: fieldService180SourceProfile.registered
      ? captureInstanceSources180
      : captureCandidateInstanceSources180,
    format: fieldService180SourceProfile.registered
      ? formatInstanceSourceExport180
      : formatCandidateInstanceSourceExport180,
  },
];

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

function assertMatchingPoint(before, after) {
  for (const key of ['recordCount', 'sources', 'references', 'routines', 'schema'])
    assert.deepEqual(after[key], before[key], key);
  for (const key of [
    'tables',
    'rowCount',
    'roles',
    'roleCreationOrder',
    'extensions',
    'fingerprint',
    'sequenceValuesTransactional',
  ])
    assert.deepEqual(after.database[key], before.database[key], key);
  for (const key of ['objects', 'stagingReservations', 'pendingCount', 'scope'])
    assert.deepEqual(after.originals[key], before.originals[key], key);
  for (const key of [
    'centTotals',
    'entries',
    'trialBalance',
    'journalDebitCents',
    'journalCreditCents',
    'journalBalanced',
    'ownerWorkspace167SourceConsistency',
  ])
    assert.deepEqual(after.financial[key], before.financial[key], key);
}

export async function verifyOwnerRecovery177({
  sandbox,
  admin,
  target,
  business,
  restore = false,
  photos = null,
}) {
  assert.equal(process.env.CREST_ENV, 'test');
  const url = new URL(target);
  assert.equal(url.hostname, '127.0.0.1');
  assert.match(url.pathname, /^\/crest_migrate_[a-f0-9]{16}$/);
  const migrations = (
    await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')
  ).rows;
  const edition = releases.find((item) => item.matches(migrations));
  assert(edition);
  const { version, catalog: expected, capture, format } = edition;
  const observed = JSON.parse(
    await readFile(
      new URL(
        '../../planning/CURRENT' + expected.sourceSchemaVersion + '_ROUTINE_SQL_IDENTITY.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  assert.equal(observed.migrationSha256, version.migrationSha256);
  assert.equal(observed.migrationRegistrySha256, version.migrationRegistrySha256);
  assert.equal(observed.routineCount, expected.routineCount);
  await admin.query('BEGIN READ ONLY');
  try {
    await admin.query('SET LOCAL search_path=pg_catalog');
    assert.deepEqual((await admin.query(unclassified173RoutineIdentitySql)).rows, [
      { routine_count: observed.routineCount, sha256: observed.routineSqlSha256 },
    ]);
  } finally {
    await admin.query('ROLLBACK');
  }
  const login = 'backup177_' + randomBytes(8).toString('hex'),
    password = randomBytes(32).toString('hex');
  await admin.query(
    `CREATE ROLE "${login}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`,
  );
  await admin.query(`GRANT crest_backup_reader TO "${login}" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE`);
  let dump;
  async function observe(database, createDump) {
    const connection = new URL(database);
    connection.username = login;
    connection.password = password;
    const reader = await sandbox.connect(connection.toString());
    await reader.query('SET ROLE crest_backup_reader');
    const captured = await capture(
      {
        client: reader,
        leaseBusinessId: business,
        migrations,
        async captureArtifact(snapshot, signal) {
          assert.equal(snapshot.databaseRole, 'crest_backup_reader');
          signal.throwIfAborted();
          if (createDump)
            dump = await postgresTool('pg_dump', connection.toString(), [
              '--role=crest_backup_reader',
              '--format=custom',
              '--no-tablespaces',
              '--snapshot',
              snapshot.id,
            ]);
        },
      },
      AbortSignal.timeout(180000),
    );
    assert.throws(() => JSON.stringify(captured));
    assert.throws(() => formatInstanceSourceExport176(captured));
    const data = captured.forManagedProviderRecoveryTools(),
      files = format(captured);
    const manifest = JSON.parse(files['instance_manifest.json']);
    assert.equal(manifest.sourceSchemaVersion, expected.sourceSchemaVersion);
    assert.equal(manifest.catalogRegistered, version.registered);
    assert.equal(manifest.migrationRegistrySha256, version.migrationRegistrySha256);
    assert.equal(manifest.sourceCount, expected.sourceCount);
    assert.equal(manifest.completeBackup, false);
    if (photos) {
      const objects = data.originals.objects.filter(
        (item) => item.sourceTable === 'crest.service_photo_originals',
      );
      assert.deepEqual(objects.map((x) => x.variant).sort(), ['original', 'preview']);
      for (const item of objects) {
        assert.equal(item.businessId, business);
        assert.equal(item.domain, 'condition_photo');
        assert.equal(item.sourceIdentity, photos.archived.photoId);
        assert(item.key.endsWith('/' + photos.archived.dispatchId));
      }
      const pending = data.originals.stagingReservations.filter(
        (item) => item.attachmentId === photos.pending.photoId,
      );
      assert.equal(pending.length, 1);
      assert.equal(pending[0].publication, 'pending');
      assert.equal(pending[0].bytesVerified, false);
    }
    assert.equal(manifest.declaredForeignKeys.allIncludedAndVerified, true);
    assert.equal(manifest.declaredForeignKeys.total, data.references.length);
    for (const entry of manifest.files) {
      assert.equal(entry.byteSize, files[entry.name].byteLength);
      assert.equal(entry.sha256, digest(files[entry.name]));
    }
    assert.equal(data.routines.routineCount, expected.routineCount);
    assert.equal(data.routines.sha256, expected.routineSha256);
    assert.equal(data.schema.objectCount, expected.schemaObjectCount);
    assert.equal(data.schema.sha256, expected.schemaSha256);
    assert.equal(data.financial.journalBalanced, true);
    assert.equal(data.financial.journalDebitCents, data.financial.journalCreditCents);
    const proof = data.financial.ownerWorkspace167SourceConsistency.proofs.find(
      (row) => row.businessId === business,
    );
    assert(proof.clearing && proof.ownerReviews && proof.closing && proof.eventClosure);
    return data;
  }
  const before = await observe(target, restore);
  if (restore) {
    assert(dump?.length > 0);
    const destination = await sandbox.database();
    await postgresTool(
      'pg_restore',
      destination,
      ['--clean', '--if-exists', '--exit-on-error', '--single-transaction'],
      dump,
    );
    const after = await observe(destination, false);
    assertMatchingPoint(before, after);
    const check = await sandbox.connect(destination);
    try {
      const events = (
        await check.query('SELECT business_id,id FROM crest.financial_events ORDER BY business_id,id')
      ).rows;
      assert(events.length > 0);
      for (const event of events)
        await check.query('SELECT crest_private.verify_finance_event_posting($1,$2)', [
          event.business_id,
          event.id,
        ]);
      await check.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const businesses = (
        await check.query(
          'SELECT b.id,b.timezone,max(e.effective_on)::text AS through_on,count(*)::text AS events FROM crest.financial_events e JOIN crest.businesses b ON b.id=e.business_id GROUP BY b.id',
        )
      ).rows;
      await check.query('SET LOCAL ROLE crest_finance_account_owner');
      for (const b of businesses) {
        await check.query("SELECT set_config('crest.business_id',$1,true)", [b.id]);
        const { report } = (
          await check.query('SELECT crest_private.unclassified_report_context176($1,$2,$3) AS report', [
            b.id,
            b.through_on,
            b.timezone,
          ])
        ).rows[0];
        assert.equal(report.postedEventCount, b.events);
        assert.equal(report.schemaVersion, 16);
        assert.equal(report.controls.unclassifiedSourcesTie, true);
        assert.equal(report.controls.capitalRecognitionSourcesTie, true);
        assert(Object.values(report.controls).every((flag) => flag === true));
      }
      await check.query('ROLLBACK');
    } finally {
      await check.end();
    }
  }
  return before.financial.ownerWorkspace167SourceConsistency.proofs.find(
    (row) => row.businessId === business,
  );
}
