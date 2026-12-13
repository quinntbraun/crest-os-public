import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { exerciseMinimalCleanClose168 } from '../support/period-close-clean168.mjs';
import { migrationSandbox } from '../support/migration-sandbox.mjs';
import { installProviderSchema } from '../support/provider-schema.mjs';
import { recoveryCluster } from '../support/recovery-drill.mjs';
import { assembleStatementCsv184 } from '../../scripts/assemble-statement-csv184.mjs';
import { statementCsv184SourceProfile as profile } from '../../src/tooling/statement-csv184-identity.ts';
import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import { provisionAudit } from '../support/recovery-publication-native.mjs';
import { roundTrip } from '../support/neutral-volume-roundtrip.mjs';
import { exerciseEarlierPayments } from '../support/earlier-payments183.mjs';
import { verifyRecoveryStatementFiles } from '../../src/tooling/recovery-reviewed-books181.ts';

async function mappedStatements(admin, { owner, bankChannel, month }) {
  const { business, epoch } = owner,
    au = owner.auth().slice(0, 8);
  const action = async (name, tail) => {
    const params = [...au, ...tail];
    return (
      await admin.query(
        'SELECT crest_commands.' + name + '(' + params.map((_, i) => '$' + (i + 1)).join(',') + ') AS result',
        params.map((v) => (Array.isArray(v) ? JSON.stringify(v) : v)),
      )
    ).rows[0].result;
  };
  const role = () => admin.query('SET LOCAL ROLE crest_finance_preview');
  const reset = () => admin.query('RESET ROLE');
  const economic = async () =>
    (
      await admin.query(
        'SELECT count(*)::text AS events,(SELECT count(*)::text FROM crest.journal_lines) AS lines FROM crest.financial_events',
      )
    ).rows;
  const before = await economic();
  const refuse = async (fn, code, message) => {
    await admin.query('SAVEPOINT rejected');
    await assert.rejects(fn, message ? { code, message } : { code });
    await admin.query('ROLLBACK TO rejected; RELEASE rejected');
  };
  await admin.query('BEGIN');
  try {
    await role();
    const cmd = {
      channelId: bankChannel,
      channelVersion: '1',
      startsOn: month,
      endsOn: month,
      openingCents: '5',
      closingCents: '255',
      fileSha256: 'a'.repeat(64),
      dateConvention: 'UTC, posted',
      completenessEvidence: 'Owner checked all pages',
    };
    const entry = (externalId, signedCents = '250', state = 'booked', repeatOf = null) => ({
      id: randomUUID(),
      statementOn: month,
      signedCents,
      externalId,
      state,
      repeatOf,
    });
    const input = {
      provider: 'synthetic',
      mapping: {
        version: 1,
        columns: 4,
        date: 1,
        order: 'iso',
        mode: 'signed',
        amount: 2,
        credit: null,
        external: 3,
        status: 4,
        booked: 'Paid',
        pending: 'Pending',
        reversed: 'Refund',
        metadata: 'Label',
      },
      entries: [
        entry('X1'),
        entry('X1', '250', 'booked', 2),
        entry('X2', '100', 'pending'),
        entry(null, '0', 'metadata'),
      ],
    };
    const inspect = async (data = input, d = cmd) =>
      action('review_statement_csv184', [d.channelId, d.fileSha256, data]);
    const saveMapped = async (csv, d = cmd, op = randomUUID(), statement = randomUUID()) =>
      action('stage_fictional_statement_import', [epoch, op, statement, ...Object.values(d), csv]);
    const retained = (id) => action('read_statement_csv184', [id]);
    const comparison = await inspect();
    assert.deepEqual(comparison.matches, []);
    const csv = { input, reviewSha256: comparison.reviewSha256, links: [] };
    const first = await saveMapped(csv);
    assert.equal(first.state, 'committed');
    assert.equal(first.receipt.rowCount, 1);
    const replay = await saveMapped(csv, cmd, first.receipt.operationId, first.receipt.statementId);
    assert.deepEqual(first, replay);
    assert.deepEqual((await retained(first.receipt.statementId)).csv, csv);
    await admin.query('set constraints all immediate; set constraints all deferred;');
    const copy = { ...input, entries: [entry('X1'), entry('X2', '100'), entry(null)] },
      later = { ...cmd, fileSha256: 'b'.repeat(64), closingCents: '605' };
    const check = await inspect(copy, later);
    assert.deepEqual(
      check.matches.map((v) => [v.record, v.kind]),
      [
        [2, 'same'],
        [4, 'check'],
      ],
    );
    const nextCsv = {
      input: copy,
      reviewSha256: check.reviewSha256,
      links: [
        { record: 2, statementId: first.receipt.statementId, id: input.entries[0].id },
        { record: 4, statementId: null, id: null },
      ],
    };
    const next = await saveMapped(nextCsv, later);
    assert.equal(next.state, 'committed');
    assert.deepEqual((await retained(next.receipt.statementId)).csv, nextCsv);
    await admin.query('set constraints all immediate; set constraints all deferred;');

    assert.equal((await inspect()).retainedStatementId, first.receipt.statementId);
    await refuse(() => saveMapped(csv), '23505', 'STATEMENT_IMPORT_FILE_ALREADY_RETAINED');
    const stale = { ...later, fileSha256: 'c'.repeat(64) };
    const draft = { ...copy, entries: [entry('X2', '100')] };
    const frozen = await inspect(draft, stale);
    assert.equal(frozen.matches[0].kind, 'same');
    const failed = { ...input, entries: [entry('X1', '256')] };
    const conflict = await inspect(failed, stale);
    assert.equal(conflict.matches[0].kind, 'conflict');
    await refuse(
      () =>
        saveMapped(
          {
            input: failed,
            reviewSha256: conflict.reviewSha256,
            links: [{ record: 2, id: null, statementId: null }],
          },
          stale,
        ),
      '40001',
      'STATEMENT_IMPORT_REVIEW_CHANGED',
    );
    await refuse(
      () => saveMapped({ ...nextCsv, links: nextCsv.links.slice(1) }, stale),
      '40001',
      'STATEMENT_IMPORT_REVIEW_CHANGED',
    );
    await refuse(
      () => inspect({ ...input, entries: [entry('T1'), entry('T1')] }),
      '22023',
      'STATEMENT_IMPORT_INPUT_REQUIRED',
    );
    await refuse(
      () => inspect({ ...input, entries: [entry('T1'), entry('T2', '250', 'booked', 2)] }),
      '22023',
      'STATEMENT_IMPORT_INPUT_REQUIRED',
    );
    await refuse(
      () => inspect({ ...input, entries: [entry(null, '-100', 'metadata')] }),
      '22023',
      'STATEMENT_IMPORT_INPUT_REQUIRED',
    );
    await refuse(
      () => inspect({ ...input, mapping: { ...input.mapping, status: 2 } }),
      '22023',
      'STATEMENT_IMPORT_INPUT_REQUIRED',
    );
    await refuse(
      () => inspect({ ...input, entries: [entry('XX', '9223372036854775808')] }),
      '22023',
      'STATEMENT_IMPORT_INPUT_REQUIRED',
    );
    await refuse(() => admin.query('SELECT * FROM crest.statement_csv_batches'), '42501');
    const diff = await saveMapped(
      { ...csv, input: { ...input, provider: 'changed' } },
      cmd,
      first.receipt.operationId,
      first.receipt.statementId,
    );
    assert.deepEqual(diff, { state: 'conflict', reason: 'operation' });
    const freshFile = { ...input, entries: [entry(null, '33')] };
    const tentative = await inspect(freshFile, stale);
    const earlier = { ...stale, fileSha256: 'd'.repeat(64), closingCents: '38' };
    const otherFile = { ...freshFile, entries: [entry('X33', '33')] };
    const prior = await inspect(otherFile, earlier);
    const third = await saveMapped(
      { input: otherFile, links: [], reviewSha256: prior.reviewSha256 },
      earlier,
    );
    assert.equal(third.state, 'committed');
    await refuse(
      () => saveMapped({ input: freshFile, links: [], reviewSha256: tentative.reviewSha256 }, stale),
      '40001',
      'STATEMENT_IMPORT_REVIEW_CHANGED',
    );
    const now = await inspect(freshFile, stale);
    assert.equal(now.matches[0].kind, 'check');
    const alias = { record: 2, id: otherFile.entries[0].id, statementId: third.receipt.statementId };
    const chosen = { input: freshFile, links: [alias], reviewSha256: now.reviewSha256 };
    const fourth = await saveMapped(chosen, { ...stale, closingCents: '38' });
    assert.deepEqual((await retained(fourth.receipt.statementId)).csv, chosen);
    const manual = await saveMapped([{ id: randomUUID(), statementOn: month, signedCents: '250' }], {
      ...cmd,
      fileSha256: 'e'.repeat(64),
    });
    assert.equal((await retained(manual.receipt.statementId)).csv, null);
    const unresolved = [randomUUID(), epoch, randomUUID()];
    const retire = (key) =>
      action('retire_statement_import184', [epoch, ...key, 'Confirmed source not staged']);
    const lookup = ([op, e, id]) => action('lookup_fictional_statement_import', [e, op, id]);
    assert.deepEqual(await lookup(unresolved), { state: 'absent' });
    assert.deepEqual(await retire(unresolved), { state: 'retired' });
    assert.deepEqual(await lookup(unresolved), { state: 'retired' });
    assert.deepEqual(await retire(unresolved), { state: 'retired' });
    assert.deepEqual(await saveMapped(csv, cmd, unresolved[0], unresolved[2]), {
      state: 'conflict',
      reason: 'operation',
    });
    assert.deepEqual(await retire([first.receipt.operationId, epoch, first.receipt.statementId]), first);
    await admin.query('SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED;');

    await reset();
    assert.deepEqual(await economic(), before);
    await admin.query('SET CONSTRAINTS ALL IMMEDIATE; SET LOCAL ROLE crest_backup_reader');
    const read = async (sql, args) => admin.query(sql, args);
    const expected = { mapped: 4, sourceRows: 9, statements: 5 };
    assert.deepEqual(await verifyRecoveryStatementFiles(read, business), expected);
    for (const change of ['change', 'drop']) {
      await assert.rejects(
        () =>
          verifyRecoveryStatementFiles(async (sql, args) => {
            const result = await read(sql, args);
            if (result.rows[0]?.entry_state) {
              if (change === 'drop') result.rows = [];
              else result.rows[0].external_id = 'Changed';
            }
            return result;
          }, business),
        /STATEMENT_(?:SOURCE_PROOF|IMPORT_INPUT)_REQUIRED/,
      );
    }
    await reset();
    await admin.query('COMMIT');
  } catch (error) {
    await admin.query('ROLLBACK');
    throw error;
  }
}

async function checkBeforeInstall(admin) {
  const row = (
    await admin.query(`SELECT count(*)::int AS n,
   to_regclass('crest.statement_csv_entries') IS NULL AS absent,
   to_regprocedure('crest_commands.request_current_source_export_v27_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text)') IS NULL AS no_request
   FROM supabase_migrations.schema_migrations`)
  ).rows[0];
  assert.deepEqual(row, { n: 183, absent: true, no_request: true });
}
async function install(sandbox, admin, target) {
  await sandbox.apply(target, await sandbox.prefix(183));
  const edition = await assembleStatementCsv184(),
    { sql } = edition;
  await assert.rejects(
    sandbox.applyHeldSql(
      admin,
      "SET LOCAL search_path=pg_catalog; CREATE FUNCTION crest_private.unexpected_routine() RETURNS integer LANGUAGE sql AS 'SELECT 1';\n" +
        sql,
    ),
    { code: '42501', message: 'STATEMENT_CSV_ROUTINES_REQUIRED' },
  );
  await checkBeforeInstall(admin);
  await assert.rejects(sandbox.applyHeldSql(admin, sql + '\nSELECT 1/0;'), { code: '22012' });
  await checkBeforeInstall(admin);
  if (profile.registered) await sandbox.apply(target, await sandbox.prefix(184));
  else
    await sandbox.applyHeldSql(
      admin,
      sql +
        "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
        edition.migration.version +
        "','statement_csv');",
    );
  await assert.rejects(sandbox.applyHeldSql(admin, sql), {
    code: '42501',
    message: 'STATEMENT_CSV_PREDECESSOR_REQUIRED',
  });
  return edition;
}

test(
  'mapped bank activity retains canonical references, limits and nonposting evidence through independent recovery',
  { timeout: 720000 },
  async () => {
    const cluster = await recoveryCluster();
    let sandbox;
    try {
      sandbox = await migrationSandbox(cluster.testDatabaseUrl);
      const target = await sandbox.database(),
        admin = await sandbox.connect(target);
      await sandbox.apply(target, await sandbox.prefix(0), true);
      await installProviderSchema(admin, target);
      const { history } = await install(sandbox, admin, target);
      const web = await sandbox.connect(target),
        finance = await sandbox.connect(target);
      await web.query('SET ROLE crest_web');
      await finance.query('SET ROLE crest_finance_preview');
      const [{ month }] = (
        await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")
      ).rows;
      const opening = await exerciseMinimalCleanClose168({
        sandbox,
        target,
        admin,
        web,
        finance,
        month,
        bankActivity: true,
        afterOpening: (details) => details,
      });
      const { owner } = opening,
        { business } = owner;
      const expected = await exerciseEarlierPayments(admin, opening);
      await mappedStatements(admin, { ...opening, month });
      const { audit } = await provisionAudit({ client: admin, business });
      await audit.failure(
        { pointId: randomUUID(), startedAt: new Date(Date.now() - 1000).toISOString() },
        'VAULT_FAILED',
        AbortSignal.timeout(30000),
      );
      const context = { sandbox, target, admin, owner, web, finance };
      if (profile.registered) await roundTrip({ ...context, settlementOnly: true }, history);
      const proof = await verifyOwnerRecovery177({ ...context, business, restore: true });
      assert.deepEqual(proof.settlements, expected);
    } finally {
      await sandbox?.close();
      await cluster.close();
    }
  },
);
