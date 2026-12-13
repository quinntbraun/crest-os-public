import { test } from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import { assembleOperationalContinuity178 } from '../../scripts/assemble-operational-continuity178.mjs';
import { exerciseUnclassifiedInflowReturn } from './unclassified-inflow-return.test.mjs';
import { clearingJourney } from '../support/clearing-journey177.mjs';
import { exerciseIdentifiedCustomer } from '../support/identified-customer177.mjs';
import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import { provisionAudit } from '../support/recovery-publication-native.mjs';
import {roundTrip} from '../support/neutral-volume-roundtrip.mjs';

test(
  'operational continuity preserves actual clearing, audit and funding history in neutral and native restores',
  { timeout: 720000 },
  async () => {
    let history;
    await exerciseUnclassifiedInflowReturn({
      currentInstallation: async (sandbox, admin, target) => {
        await sandbox.apply(target, await sandbox.prefix(177));
        const edition = await assembleOperationalContinuity178();
        const { sql } = edition;
        const previous = async () => {
          const {
            rows: [row],
          } = await admin.query(`SELECT
             count(*)::integer AS history,
             to_regclass('crest.backup_runs') IS NULL AS audit_unchanged,
             to_regrole('crest_backup_audit_writer') IS NULL AS role_unchanged,
             to_regclass('crest.allocation_plan_job_lookup') IS NULL AS reads_unchanged
             FROM supabase_migrations.schema_migrations`);
          assert.deepEqual(row, {
            history: 177,
            audit_unchanged: true,
            role_unchanged: true,
            reads_unchanged: true,
          });
        };
        await assert.rejects(
          sandbox.applyHeldSql(
            admin,
            "SET LOCAL search_path=pg_catalog; CREATE FUNCTION crest_private.unexpected_routine() RETURNS integer LANGUAGE sql AS 'SELECT 1';\n" +
              sql,
          ),
          { code: '42501', message: 'OPERATIONAL_CONTINUITY_ROUTINES_REQUIRED' },
        );
        await previous();
        await assert.rejects(sandbox.applyHeldSql(admin, sql + '\nSELECT 1/0;'), { code: '22012' });
        await previous();
        await sandbox.apply(target,await sandbox.prefix(178));
        await assert.rejects(sandbox.applyHeldSql(admin, sql), {
          code: '42501',
          message: 'OPERATIONAL_CONTINUITY_PREDECESSOR_REQUIRED',
        });
        history = edition.history;
        return edition;
      },
      afterDeposit: async (context) => {
        await clearingJourney(context);
        await exerciseIdentifiedCustomer(context);
        const business = context.owner.business;
        const { audit } = await provisionAudit({ client: context.admin, business });
        await audit.failure(
          { pointId: randomUUID(), startedAt: new Date(Date.now() - 1000).toISOString() },
          'VAULT_FAILED',
          AbortSignal.timeout(30000),
        );
        await roundTrip(context, history);
        const recovered = await verifyOwnerRecovery177({ ...context, business, restore: true });
        assert.equal(recovered.clearing.decisions, 20);
        assert.equal(recovered.clearing.returns, 2);
        return true;
      },
    });
  },
);
