import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { assembleCheckedReports179 } from '../../scripts/assemble-checked-reports179.mjs';
import { checkedReports179SourceProfile as profile } from '../../src/tooling/checked-reports179-identity.ts';
import { ownerActivityAvailable } from '../../src/reports/owner-activity-capability.ts';
import { clearingAvailable } from '../../src/bookkeeping/clearing-capability.ts';
import { exerciseUnclassifiedInflowReturn } from './unclassified-inflow-return.test.mjs';
import { clearingJourney } from '../support/clearing-journey177.mjs';
import { exerciseIdentifiedCustomer } from '../support/identified-customer177.mjs';
import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import { provisionAudit } from '../support/recovery-publication-native.mjs';
import { roundTrip } from '../support/neutral-volume-roundtrip.mjs';

async function checkBeforeInstall(admin) {
  const row = (
    await admin.query(`SELECT count(*)::int AS n,
   to_regprocedure('crest_private.verify_report_expenses179(uuid,date)') IS NULL AS absent,
   to_regprocedure('crest_commands.request_current_source_export_v22_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text)') IS NULL AS no_request
   FROM supabase_migrations.schema_migrations`)
  ).rows[0];
  assert.deepEqual(row, { n: 178, absent: true, no_request: true });
}
async function install(sandbox, admin, target) {
  await sandbox.apply(target, await sandbox.prefix(178));
  const edition = await assembleCheckedReports179(),
    { sql } = edition;
  await assert.rejects(
    sandbox.applyHeldSql(
      admin,
      "SET LOCAL search_path=pg_catalog; CREATE FUNCTION crest_private.unexpected_routine() RETURNS integer LANGUAGE sql AS 'SELECT 1';\n" +
        sql,
    ),
    { code: '42501', message: 'CHECKED_REPORT_ROUTINES_REQUIRED' },
  );
  await checkBeforeInstall(admin);
  await assert.rejects(sandbox.applyHeldSql(admin, sql + '\nSELECT 1/0;'), { code: '22012' });
  await checkBeforeInstall(admin);
  if (profile.registered) await sandbox.apply(target, await sandbox.prefix(179));
  else
    await sandbox.applyHeldSql(
      admin,
      sql +
        "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
        edition.migration.version +
        "','checked_reports');",
    );
  await assert.rejects(sandbox.applyHeldSql(admin, sql), {
    code: '42501',
    message: 'CHECKED_REPORT_PREDECESSOR_REQUIRED',
  });
  return edition;
}

async function corruptExpense({ admin, owner }) {
  // Keep entries balanced while changing evidence. Both posting
  // validators must independently reject the same posted source.
  const { business } = owner;
  const {
    rows: [expense],
  } = await admin.query(
    "SELECT event.id FROM crest.financial_events event WHERE event.business_id=$1 AND event.template='P12' LIMIT 1",
    [business],
  );
  assert(expense);
  for (const edit of [
    "UPDATE crest_private.audit_events SET reason=reason||' altered' WHERE business_id=$1 AND entity_kind='posted_expenses' AND action='post'",
    "UPDATE crest.journal_lines SET debit_cents=CASE WHEN debit_cents>0 THEN debit_cents+1 ELSE 0 END,credit_cents=CASE WHEN credit_cents>0 THEN credit_cents+1 ELSE 0 END WHERE business_id=$1 AND purpose IN ('expense_money','expense_cost') AND entry_id IN (SELECT j.id FROM crest.journal_entries j JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id) WHERE e.business_id=$1 AND e.template='P12')",
    "UPDATE crest.expense_revisions SET payload=jsonb_set(payload,'{amountCents}','\"399\"') WHERE business_id=$1",
  ]) {
    await admin.query('BEGIN;SET LOCAL session_replication_role=replica');
    try {
      assert((await admin.query(edit, [business])).rowCount > 0);
      await admin.query(
        'SET LOCAL session_replication_role=origin; SET LOCAL ROLE crest_finance_integrity_owner',
      );
      await admin.query("SELECT set_config('crest.business_id',$1,true)", [business]);
      await admin.query('SAVEPOINT verify_single');
      await assert.rejects(
        admin.query('SELECT crest_private.verify_finance_event_posting($1,$2)', [business, expense.id]),
        { code: '23514' },
      );
      await admin.query('ROLLBACK TO SAVEPOINT verify_single');
      await assert.rejects(
        admin.query('SELECT crest_private.verify_report_expenses179($1,current_date)', [business]),
        { code: '23514', message: 'PAID_EXPENSE_SOURCE_REQUIRED' },
      );
    } finally {
      await admin.query('ROLLBACK');
    }
  }
}
async function revokedHandoff({ admin, finance, owner, call }) {
  const args = owner.auth(),
    pid = (await finance.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  const read = () => call('read_fictional_trial_balance_v16', [...args, null]);
  assert((await read()).controls.ledgerBalanced);
  let pending;
  await admin.query('BEGIN; LOCK TABLE crest.journal_lines IN ACCESS EXCLUSIVE MODE');
  try {
    pending = read().then(
      () => ({ returned: true }),
      (error) => ({ code: error.code, message: error.message }),
    );
    const deadline = Date.now() + 5000;
    while (
      !(await admin.query('SELECT pg_backend_pid()=ANY(pg_blocking_pids($1)) AS waiting', [pid])).rows[0]
        .waiting
    ) {
      assert(Date.now() < deadline, 'report did not enter the read phase');
      await wait(10);
    }
    // Revocation can acquire the session while the heavy query is running.
    assert.equal(
      (
        await admin.query('SELECT id FROM crest_private.app_sessions WHERE id=$1 FOR UPDATE NOWAIT', [
          args[1],
        ])
      ).rowCount,
      1,
    );
    assert.equal((await admin.query('DELETE FROM auth.sessions WHERE id=$1', [args[5]])).rowCount, 1);
    await admin.query('COMMIT');
  } catch (error) {
    await admin.query('ROLLBACK');
    await pending;
    throw error;
  }
  assert.deepEqual(await pending, { code: '42501', message: 'CREST_TENANT_READ_DENIED' });
  await assert.rejects(read(), { code: '42501', message: 'CREST_TENANT_READ_DENIED' });
}

test(
  'checked reports preserve authorization, mixed postings, complete export and native recovery',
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
        const {
          admin,
          query,
          owner: { business },
        } = context;
        assert(await ownerActivityAvailable(query));
        assert(await clearingAvailable(query));
        await clearingJourney(context);
        await exerciseIdentifiedCustomer(context);
        await corruptExpense(context);
        const { audit } = await provisionAudit({ client: admin, business });
        await audit.failure(
          { pointId: randomUUID(), startedAt: new Date(Date.now() - 1000).toISOString() },
          'VAULT_FAILED',
          AbortSignal.timeout(30000),
        );
        await roundTrip(context, history);
        const recovered = await verifyOwnerRecovery177({ ...context, business, restore: true });
        assert.equal(recovered.clearing.decisions, 20);
        assert.equal(recovered.clearing.returns, 2);
        await revokedHandoff(context);
        return true;
      },
    });
  },
);
