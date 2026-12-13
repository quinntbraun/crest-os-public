import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { exerciseMinimalCleanClose168 } from '../support/period-close-clean168.mjs';
import { migrationSandbox } from '../support/migration-sandbox.mjs';
import { installProviderSchema } from '../support/provider-schema.mjs';
import { recoveryCluster } from '../support/recovery-drill.mjs';
import { assembleSettlementClose183 } from '../../scripts/assemble-settlement-close183.mjs';
import { settlementClose183SourceProfile as profile } from '../../src/tooling/settlement-close183-identity.ts';
import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import { provisionAudit } from '../support/recovery-publication-native.mjs';
import { roundTrip } from '../support/neutral-volume-roundtrip.mjs';
import { exerciseEarlierPayments } from '../support/earlier-payments183.mjs';
async function checkBeforeInstall(admin) {
  const row = (
    await admin.query(`SELECT count(*)::int AS n,
   to_regclass('crest.legacy_settlements') IS NULL AS absent,
   to_regprocedure('crest_commands.request_current_source_export_v26_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text)') IS NULL AS no_request
   FROM supabase_migrations.schema_migrations`)
  ).rows[0];
  assert.deepEqual(row, { n: 182, absent: true, no_request: true });
}
async function install(sandbox, admin, target) {
  await sandbox.apply(target, await sandbox.prefix(182));
  const edition = await assembleSettlementClose183(),
    { sql } = edition;
  await assert.rejects(
    sandbox.applyHeldSql(
      admin,
      "SET LOCAL search_path=pg_catalog; CREATE FUNCTION crest_private.unexpected_routine() RETURNS integer LANGUAGE sql AS 'SELECT 1';\n" +
        sql,
    ),
    { code: '42501', message: 'SETTLEMENT_CLOSE_ROUTINES_REQUIRED' },
  );
  await checkBeforeInstall(admin);
  await assert.rejects(sandbox.applyHeldSql(admin, sql + '\nSELECT 1/0;'), { code: '22012' });
  await checkBeforeInstall(admin);
  if (profile.registered) await sandbox.apply(target, await sandbox.prefix(183));
  else
    await sandbox.applyHeldSql(
      admin,
      sql +
        "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
        edition.migration.version +
        "','settlement_close');",
    );
  await assert.rejects(sandbox.applyHeldSql(admin, sql), {
    code: '42501',
    message: 'SETTLEMENT_CLOSE_PREDECESSOR_REQUIRED',
  });
  return edition;
}

test(
  'earlier payments, posted adjustments and withdrawals tie to opening, the current books and restored evidence',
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
