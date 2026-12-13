import { fieldRecords } from '../support/field-export180.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { assembleFieldService180 } from '../../scripts/assemble-field-service180.mjs';
import { fieldService180SourceProfile as profile } from '../../src/tooling/field-service180-identity.ts';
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
   to_regprocedure('crest_private.owner_charges180(uuid,text,uuid)') IS NULL AS absent,
   to_regprocedure('crest_commands.request_current_source_export_v23_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text)') IS NULL AS no_request
   FROM supabase_migrations.schema_migrations`)
  ).rows[0];
  assert.deepEqual(row, { n: 179, absent: true, no_request: true });
}
async function install(sandbox, admin, target) {
  await sandbox.apply(target, await sandbox.prefix(179));
  const edition = await assembleFieldService180(),
    { sql } = edition;
  await assert.rejects(
    sandbox.applyHeldSql(
      admin,
      "SET LOCAL search_path=pg_catalog; CREATE FUNCTION crest_private.unexpected_routine() RETURNS integer LANGUAGE sql AS 'SELECT 1';\n" +
        sql,
    ),
    { code: '42501', message: 'FIELD_SERVICE_ROUTINES_REQUIRED' },
  );
  await checkBeforeInstall(admin);
  await assert.rejects(sandbox.applyHeldSql(admin, sql + '\nSELECT 1/0;'), { code: '22012' });
  await checkBeforeInstall(admin);
  if (profile.registered) await sandbox.apply(target, await sandbox.prefix(180));
  else
    await sandbox.applyHeldSql(
      admin,
      sql +
        "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
        edition.migration.version +
        "','field_service');",
    );
  await assert.rejects(sandbox.applyHeldSql(admin, sql), {
    code: '42501',
    message: 'FIELD_SERVICE_PREDECESSOR_REQUIRED',
  });
  return edition;
}

async function rights({ admin, web, query }) {
  assert(await ownerActivityAvailable(query));
  assert(await clearingAvailable(query));
  await assert.rejects(web.query('SELECT * FROM crest.service_photo_attempts'), { code: '42501' });
  await assert.rejects(web.query('SELECT crest_private.owner_charges180(NULL,NULL,NULL)'), { code: '42501' });
  await admin.query('BEGIN');
  try {
    await admin.query(
      'GRANT EXECUTE ON FUNCTION crest_private.owner_charge_events180(uuid,uuid,date) TO crest_web; SET LOCAL ROLE crest_finance_preview',
    );
    assert.equal(
      await ownerActivityAvailable(async (sql, values) => (await admin.query(sql, values)).rows[0].result),
      false,
    );
  } finally {
    await admin.query('ROLLBACK');
  }
}
test(
  'field service retains photo attribution, security, mixed postings, portable tables and native recovery',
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
          owner: { business },
        } = context;
        await rights(context);
        await clearingJourney(context);
        await exerciseIdentifiedCustomer(context);
        const photos = await fieldRecords(context);
        const { audit } = await provisionAudit({ client: admin, business });
        await audit.failure(
          { pointId: randomUUID(), startedAt: new Date(Date.now() - 1000).toISOString() },
          'VAULT_FAILED',
          AbortSignal.timeout(30000),
        );
        await roundTrip(context, history);
        const recovered = await verifyOwnerRecovery177({ ...context, business, restore: true, photos });
        assert.equal(recovered.clearing.decisions, 20);
        assert.equal(recovered.clearing.returns, 2);
        assert(photos.archived.photoId !== photos.pending.photoId);
        return true;
      },
    });
  },
);
