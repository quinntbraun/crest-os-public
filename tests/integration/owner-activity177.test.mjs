import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyOwnerSource177 } from '../support/owner-source177.mjs';
import { verifyJobCosts, verifyLeadDecisions, verifyReferenceImports } from '../support/owner-review177.mjs';
import { createConfirmedBookingFixture } from '../support/confirmed-booking-fixture.mjs';
import { createFieldOperationFixture } from '../support/field-operation-fixture.mjs';
import { installProviderSchema } from '../support/provider-schema.mjs';
import { migrationSandbox } from '../support/migration-sandbox.mjs';
import { recoveryCluster } from '../support/recovery-drill.mjs';
import { assembleOwnerOperations177 } from '../../scripts/assemble-owner-operations177.mjs';
import { ownerActivityAvailable } from '../../src/reports/owner-activity-capability.ts';
import { activityFields, parseActivityReport, summaryRequest } from '../../src/reports/owner-activity.ts';
import { metrics } from '../../src/reports/owner-metrics.ts';

const query =
  'select crest_commands.read_owner_activity177(' +
  Array.from({ length: 15 }, (_, i) => '$' + (i + 1)).join(',') +
  ') as report';
const dates = summaryRequest('2026-01-01', '2099-12-31');
async function read(client, person, filter = dates) {
  const args = [...person.auth(), ...activityFields.map((key) => filter[key])];
  const { rows } = await client.query(query, args);
  return parseActivityReport(rows[0].report, person.business, filter);
}

test(
  'owner activity follows real completion, cancellation and trip commands on the current schema',
  { timeout: 360000 },
  async () => {
    const cluster = await recoveryCluster();
    try {
      const sandbox = await migrationSandbox(cluster.testDatabaseUrl);
      try {
        const db = await sandbox.database();
        const admin = await sandbox.connect(db);
        await sandbox.apply(db, await sandbox.prefix(0), true);
        await installProviderSchema(admin, db);
        await sandbox.apply(db, await sandbox.prefix(176));
        const finance = await sandbox.connect(db);
        const web = await sandbox.connect(db);
        await finance.query('SET ROLE crest_finance_preview');
        await web.query('SET ROLE crest_web');
        const available = () =>
          ownerActivityAvailable(async (text, args) => (await finance.query(text, args)).rows[0].result);
        assert.equal(await available(), false);
        const bootstrap = (
          await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")
        ).rows[0].id;
        const accepted = createConfirmedBookingFixture({ client: admin, web, bootstrap });
        const { plan } = createFieldOperationFixture({ client: admin, web, accepted });

        // Reproduce the drift in the registered 176 predecessor. The operation
        // may only succeed after reviewing that exact column and routine set.
        const cancellation = await plan('operations.job.cancel_unfulfilled');
        await assert.rejects(web.query(cancellation.sql, cancellation.args), {
          code: '42501',
          message: 'CREST_UNFULFILLED_SCHEMA_REVIEW_REQUIRED',
        });
        const {sql}=await assembleOwnerOperations177();
        const previous=async()=>{
          const {rows:[state]}=await admin.query(`SELECT count(*)::int AS versions,
            to_regclass('crest.clearing_decisions') IS NULL AS unchanged,
            to_regprocedure('crest_private.applied_funds177(uuid,uuid,uuid)') IS NULL AS untouched
            FROM supabase_migrations.schema_migrations`);
          assert.deepEqual(state,{versions:176,unchanged:true,untouched:true});
        };
        await assert.rejects(sandbox.applyHeldSql(admin,
          "SET LOCAL search_path=pg_catalog; CREATE FUNCTION crest_private.unexpected_routine() RETURNS integer LANGUAGE sql AS 'SELECT 1';\n"+sql),
          {code:'42501',message:'OWNER_OPERATIONS_ROUTINES_REQUIRED'});
        await previous();
        await assert.rejects(sandbox.applyHeldSql(admin,sql+'\nSELECT 1/0;'),{code:'22012'});
        await previous();
        await sandbox.apply(db,await sandbox.prefix(177));
        await assert.rejects(sandbox.applyHeldSql(admin,sql),{code:'42501',message:'OWNER_OPERATIONS_PREDECESSOR_REQUIRED'});
        assert.equal(await available(), true);
        const before = await read(finance, cancellation.p);
        assert.equal(before.totals.unresolvedJobs, '1');
        const first = (await web.query(cancellation.sql, cancellation.args)).rows[0].value;
        assert.equal(first.state, 'committed');
        assert.deepEqual((await web.query(cancellation.sql, cancellation.args)).rows[0].value, first);
        await assert.rejects(
          read(finance, cancellation.p, { ...dates, snapshot: before.snapshot, metric: 'scheduledJobs' }),
          /OWNER_ACTIVITY_CHANGED/,
        );
        const after = await read(finance, cancellation.p);
        assert.equal(after.totals.cancelledJobs, '1');
        assert.equal(after.totals.completedJobs, undefined);
        assert.equal(after.totals.contractedCents, undefined);
        await assert.rejects(read(web, cancellation.p), { code: '42501' });
        const second = await accepted();
        const reviewContext = {
          web,
          finance,
          admin,
          person: second,
          readReport: () => read(finance, second),
        };
        await verifyReferenceImports(reviewContext);
        await verifyLeadDecisions(reviewContext);
        const retained = await verifyOwnerSource177({
          admin,
          sandbox,
          target: db,
          business: second.business,
        });
        assert(retained.reviews.batches > 0 && retained.reviews.accepted > 0);
        await assert.rejects(
          read(finance, { ...second, auth: () => [...second.auth().slice(0, 7), cancellation.p.business] }),
        );
        for (const kind of [
          'operations.job.complete',
          'operations.mileage.record',
          'operations.job.interrupt',
        ]) {
          const { p, sql, args } = await plan(kind);
          assert.equal((await web.query(sql, args)).rows[0].value.state, 'committed');
          const all = await read(finance, p);
          assert.equal(all.totals.createdCustomers, '1');
          assert.equal(all.totals.scheduledJobs, '1');
          if (kind === 'operations.job.complete') {
            assert.equal(all.totals.completedJobs, '1');
            assert.equal(all.totals.unbilledCents, '25000');
            assert.equal(all.totals.pendingBilling, '1');
            assert.equal(all.totals.cohortMicros, all.totals.activeMicros);
            assert.equal(all.totals.repeatCustomers, undefined);
            assert.equal(all.totals.newCustomers, '1');
          } else if (kind === 'operations.mileage.record') {
            assert.equal(all.totals.trips, '1');
            assert.equal(all.totals.actualDistance, '105000');
            assert.equal(all.totals.travelMicros, '1200530865');
            assert.equal(all.totals.missingMileage, undefined);
          } else {
            assert.equal(all.totals.cancelledJobs, '1');
          }
          for (const metric of Object.keys(all.totals)) {
            const request = { ...dates, snapshot: all.snapshot, metric };
            const page = await read(finance, p, request);
            assert(page.rows.length);
            for (const dimension of metrics[metric][2]) {
              const groupPage = await read(finance, p, { ...request, dimension });
              const group = groupPage.rows[0].key;
              const detail = await read(finance, p, { ...request, dimension, group });
              assert.equal(detail.totalRows, groupPage.rows[0].count);
            }
          }
          if (kind === 'operations.job.complete') {
            const completed = await read(finance, p, {
              ...dates,
              snapshot: all.snapshot,
              metric: 'completedJobs',
            });
            await verifyJobCosts({
              finance,
              person: p,
              jobId: completed.rows[0].id,
              other: second,
              readReport: () => read(finance, p),
            });
            const split = await verifyOwnerSource177({ admin, sandbox, target: db, business: p.business });
            assert(split.reviews.reviews > 0);
            const recovered = await verifyOwnerRecovery177({
              admin,
              sandbox,
              target: db,
              business: p.business,
            });
            assert.deepEqual(recovered.ownerReviews, split.reviews);
          }
        }
        // Unknown future history must close both admission and the SQL command.
        await admin.query(
          "INSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('20991231235959','unexpected_version')",
        );
        assert.equal(await available(), false);
        await assert.rejects(read(finance, second), { code: '42501' });
      } finally {
        await sandbox.close();
      }
    } finally {
      await cluster.close();
    }
  },
);
