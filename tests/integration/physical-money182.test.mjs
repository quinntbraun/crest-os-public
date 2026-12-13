import { physicalJourney, expectedPhysical } from '../support/physical-money182.mjs';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { assemblePhysicalMoney182 } from '../../scripts/assemble-physical-money182.mjs';
import { physicalMoney182SourceProfile as profile } from '../../src/tooling/physical-money182-identity.ts';
import { exerciseUnclassifiedInflowReturn } from './unclassified-inflow-return.test.mjs';
import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import { fieldRecords } from '../support/field-export180.mjs';
import { provisionAudit } from '../support/recovery-publication-native.mjs';
import { roundTrip } from '../support/neutral-volume-roundtrip.mjs';
async function checkBeforeInstall(admin) {
  const row = (
    await admin.query(`SELECT count(*)::int AS n,
   to_regclass('crest.deposit_check_items') IS NULL AS absent,
   to_regprocedure('crest_commands.request_current_source_export_v25_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text)') IS NULL AS no_request
   FROM supabase_migrations.schema_migrations`)
  ).rows[0];
  assert.deepEqual(row, { n: 181, absent: true, no_request: true });
}
async function install(sandbox, admin, target) {
  await sandbox.apply(target, await sandbox.prefix(181));
  const edition = await assemblePhysicalMoney182(),
    { sql } = edition;
  await assert.rejects(
    sandbox.applyHeldSql(
      admin,
      "SET LOCAL search_path=pg_catalog; CREATE FUNCTION crest_private.unexpected_routine() RETURNS integer LANGUAGE sql AS 'SELECT 1';\n" +
        sql,
    ),
    { code: '42501', message: 'PHYSICAL_MONEY_ROUTINES_REQUIRED' },
  );
  await checkBeforeInstall(admin);
  await assert.rejects(sandbox.applyHeldSql(admin, sql + '\nSELECT 1/0;'), { code: '22012' });
  await checkBeforeInstall(admin);
  if (profile.registered) await sandbox.apply(target, await sandbox.prefix(182));
  else
    await sandbox.applyHeldSql(
      admin,
      sql +
        "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
        edition.migration.version +
        "','physical_money');",
    );
  await assert.rejects(sandbox.applyHeldSql(admin, sql), {
    code: '42501',
    message: 'PHYSICAL_MONEY_PREDECESSOR_REQUIRED',
  });
  return edition;
}

test(
  'cash payments, check custody, partial deposits and failures survive recovery and source export',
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
        const business = await physicalJourney(context);
        const photos = await fieldRecords(context);
        const { audit } = await provisionAudit({ client: context.admin, business });
        await audit.failure(
          { pointId: randomUUID(), startedAt: new Date(Date.now() - 1000).toISOString() },
          'VAULT_FAILED',
          AbortSignal.timeout(30000),
        );
        if (profile.registered) await roundTrip(context, history);
        const proof = await verifyOwnerRecovery177({
          ...context,
          business,
          photos,
          restore: true,
        });
        assert.deepEqual(proof.physical, expectedPhysical);
        return true;
      },
    });
  },
);
