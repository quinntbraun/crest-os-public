import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { assembleReviewedBooks181 } from '../../scripts/assemble-reviewed-books181.mjs';
import { reviewedBooks181SourceProfile as profile } from '../../src/tooling/reviewed-books181-identity.ts';
import { verifyRecoveryLedger178 } from '../../src/tooling/recovery-ledger178.ts';
import { verifyRecoveryBooks181 } from '../../src/tooling/recovery-reviewed-books181.ts';
import { reviewedBooksAvailable } from '../../src/bookkeeping/reviewed-book-capability.ts';
import { exerciseUnclassifiedInflowReturn } from './unclassified-inflow-return.test.mjs';
import { exerciseReviewedBooks } from '../support/reviewed-books181.mjs';
import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import { fieldRecords } from '../support/field-export180.mjs';
import { provisionAudit } from '../support/recovery-publication-native.mjs';
import { roundTrip } from '../support/neutral-volume-roundtrip.mjs';
async function checkBeforeInstall(admin) {
  const row = (
    await admin.query(`SELECT count(*)::int AS n,
   to_regclass('crest.book_adjustments') IS NULL AS absent,
   to_regprocedure('crest_commands.request_current_source_export_v24_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text)') IS NULL AS no_request
   FROM supabase_migrations.schema_migrations`)
  ).rows[0];
  assert.deepEqual(row, { n: 180, absent: true, no_request: true });
}
async function install(sandbox, admin, target) {
  await sandbox.apply(target, await sandbox.prefix(180));
  const edition = await assembleReviewedBooks181(),
    { sql } = edition;
  await assert.rejects(
    sandbox.applyHeldSql(
      admin,
      "SET LOCAL search_path=pg_catalog; CREATE FUNCTION crest_private.unexpected_routine() RETURNS integer LANGUAGE sql AS 'SELECT 1';\n" +
        sql,
    ),
    { code: '42501', message: 'REVIEWED_BOOKS_ROUTINES_REQUIRED' },
  );
  await checkBeforeInstall(admin);
  await assert.rejects(sandbox.applyHeldSql(admin, sql + '\nSELECT 1/0;'), { code: '22012' });
  await checkBeforeInstall(admin);
  if (profile.registered) await sandbox.apply(target, await sandbox.prefix(181));
  else
    await sandbox.applyHeldSql(
      admin,
      sql +
        "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
        edition.migration.version +
        "','reviewed_books');",
    );
  await assert.rejects(sandbox.applyHeldSql(admin, sql), {
    code: '42501',
    message: 'REVIEWED_BOOKS_PREDECESSOR_REQUIRED',
  });
  return edition;
}

async function rights({ admin, web, finance, query }) {
  assert(await reviewedBooksAvailable(query));
  await assert.rejects(web.query('SELECT * FROM crest.book_adjustments'), { code: '42501' });
  await assert.rejects(finance.query('DELETE FROM crest.book_adjustments'), { code: '42501' });
  await admin.query('BEGIN');
  try {
    await admin.query(
      'GRANT EXECUTE ON FUNCTION crest_private.book_receipt181(crest.book_adjustments) TO crest_web; SET LOCAL ROLE crest_finance_preview',
    );
    assert.equal(
      await reviewedBooksAvailable(async (sql, values) => (await admin.query(sql, values)).rows[0].result),
      false,
    );
  } finally {
    await admin.query('ROLLBACK');
  }
}

async function concurrency({ admin, sandbox, target, finance }, books) {
  const { command, attempt, preview, make } = books;
  const input = make();
  const payload = { input, attempt: attempt(), reviewSha256: (await preview(input)).sha256 };
  const other = await sandbox.connect(target);
  let waiting;
  try {
    await other.query("SET ROLE crest_finance_preview; SET statement_timeout='15s'; BEGIN");
    await finance.query('BEGIN');
    const posted = await command('post', payload);
    assert.equal(posted.state, 'posted');
    const useOther = async (sql, args) => (await other.query(sql, args)).rows[0].result;
    waiting = command('post', payload, useOther).then(
      (value) => ({ value }),
      (error) => ({ error }),
    );
    let blocked = false;
    for (let i = 0; i < 100 && !blocked; i++) {
      blocked = (
        await admin.query("SELECT wait_event_type='Lock' AS waiting FROM pg_stat_activity WHERE pid=$1", [
          other.processID,
        ])
      ).rows[0]?.waiting;
      if (!blocked) await delay(10);
    }
    assert.equal(blocked, true);
    await finance.query('ROLLBACK');
    const next = await waiting;
    if (next.error) throw next.error;
    assert.equal(next.value.state, 'posted');
    assert.notEqual(next.value.eventId, posted.eventId);
    await other.query('SET CONSTRAINTS ALL IMMEDIATE');
  } finally {
    await finance.query('ROLLBACK');
    await waiting;
    await other.query('ROLLBACK');
    await other.end();
  }
  assert.equal((await command('recover', { attempt: payload.attempt })).state, 'absent');
}

async function replay({ admin }, books) {
  const query = admin.query.bind(admin);
  await admin.query('BEGIN');
  try {
    await verifyRecoveryLedger178(query, true);
    assert.deepEqual(await verifyRecoveryBooks181(query, books.business), {
      posted: 36,
      retired: 1,
      moves: 18,
      journalLines: 85,
    });
    // A damaged snapshot must stop recovery even when all debits still equal credits.
    await admin.query('SET LOCAL session_replication_role=replica');
    await admin.query(
      "UPDATE crest.book_adjustments SET request=jsonb_set(request,'{input,reason}',to_jsonb('other reason'::text)) WHERE id=$1",
      [books.x.id],
    );
    await assert.rejects(verifyRecoveryBooks181(query, books.business));
  } finally {
    await admin.query('ROLLBACK');
  }
}

test(
  'reviewed books enforce exact source capacity and preserve every posting through recovery',
  { timeout: 720000 },
  async () => {
    let history;
    await exerciseUnclassifiedInflowReturn({
      currentInstallation: async (...args) => {
        const edition = await install(...args);
        history = edition.history;
        return edition;
      },
      afterDeposit: async (context) => {
        await rights(context);
        const books = await exerciseReviewedBooks(context);
        await concurrency(context, books);
        await replay(context, books);
        const photos = await fieldRecords(context);
        const { audit } = await provisionAudit({ client: context.admin, business: books.business });
        await audit.failure(
          { pointId: randomUUID(), startedAt: new Date(Date.now() - 1000).toISOString() },
          'VAULT_FAILED',
          AbortSignal.timeout(30000),
        );
        if (profile.registered) await roundTrip(context, history);
        const proof = await verifyOwnerRecovery177({
          ...context,
          business: books.business,
          photos,
          restore: true,
        });
        assert.equal(proof.clearing.decisions, 20);
        return true;
      },
    });
  },
);
