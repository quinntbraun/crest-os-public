import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { migrationSandbox } from '../support/migration-sandbox.mjs';
import { recoveryCluster } from '../support/recovery-drill.mjs';
import { installProviderSchema } from '../support/provider-schema.mjs';
import { volumeIdentity, rejectedFixtureStatement } from '../support/capacity-bookings.mjs';
import { exerciseMinimalCleanClose168 } from '../support/period-close-clean168.mjs';
import { confirmedPeriodSources } from '../support/confirmed-period-sources183.mjs';
import { periodCloseBatch } from '../../src/bookkeeping/period-close-batch.ts';
import { readPeriodCloseOwnerWorkspace } from '../../src/bookkeeping/period-close-owner-workspace.ts';
import { parsePeriodCloseSourceSnapshot } from '../../src/bookkeeping/period-close-source-snapshot.ts';

async function purchaseHistory(admin, { bankChannel, expenseMapping, owner, month }) {
  const { business, actor } = owner;
  const identity = () => volumeIdentity({ business, actor, client: admin });
  let principal = await identity(),
    issued = Date.now();
  try {
    // One fixture statement drives fifty independently verified purchase commands.
    // The five-second sandbox default is for single operations.
    await admin.query("SET statement_timeout='150s'");
    await admin.query(await readFile(new URL('../fixtures/capacity-expenses.sql', import.meta.url), 'utf8'));
    for (let start = 1; start <= 10003; start += 50) {
      if (Date.now() - issued >= 300000) {
        principal.destroy();
        principal = await identity();
        issued = Date.now();
      }
      const end = Math.min(start + 49, 10003);
      const issue = async () =>
        (
          await admin.query(
            'SELECT pg_temp.capacity_expenses($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) AS n',
            [...principal.auth(), bankChannel, expenseMapping, month, start, end, {}, 0],
          )
        ).rows[0].n;
      let n;
      try {
        n = await issue();
      } catch (error) {
        if (!rejectedFixtureStatement(error)) throw error;
        const {
          rows: [{ actual }],
        } = await admin.query('SELECT count(*)::int actual FROM crest.posted_expenses WHERE business_id=$1', [
          business,
        ]);
        assert.equal(actual, start - 1);
        console.log('Rejected fixture statement rolled back', start, end, error.code);
        principal.destroy();
        principal = await identity();
        issued = Date.now();
        n = await issue();
      }
      assert.equal(n, end - start + 1);
    }
    await admin.query(
      'ANALYZE crest.financial_events;ANALYZE crest.posted_expenses;ANALYZE crest.journal_entries;ANALYZE crest.journal_lines;ANALYZE crest.expense_revisions',
    );
  } finally {
    principal.destroy();
    await admin.query("SET statement_timeout='5s'");
  }
}

test(
  'approved opening and over ten thousand real purchases preserve all month-end evidence',
  { timeout: 3600000 },
  async () => {
    const cluster = await recoveryCluster();
    let sandbox;
    try {
      sandbox = await migrationSandbox(cluster.testDatabaseUrl);
      const target = await sandbox.database(),
        admin = await sandbox.connect(target);
      await sandbox.apply(target, await sandbox.prefix(0), true);
      await installProviderSchema(admin, target);
      await sandbox.apply(target, await sandbox.prefix(183));
      const web = await sandbox.connect(target),
        finance = await sandbox.connect(target);
      await web.query('SET ROLE crest_web');
      await finance.query('SET ROLE crest_finance_preview');
      const [{ month }] = (
        await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")
      ).rows;
      const setup = await exerciseMinimalCleanClose168({
        sandbox,
        target,
        admin,
        web,
        finance,
        month,
        bankActivity: true,
        afterOpening: (details) => details,
      });
      await purchaseHistory(admin, setup);
      const { owner, period } = setup;
      const { actor, business } = owner;
      const principal = await volumeIdentity({ client: admin, business, actor });
      try {
        const args = principal.auth().slice(0, 8);
        await admin.query("BEGIN;SET LOCAL statement_timeout='150s'");
        await admin.query('SET LOCAL ROLE crest_finance_preview');
        const read = async (sql, values) => (await admin.query(sql, values)).rows[0].result;
        const started = Date.now();
        const view = await readPeriodCloseOwnerWorkspace(
          periodCloseBatch(read),
          args,
          business,
          month,
          true,
          true,
          'actualReturn',
          true,
          true,
          true,
          {
            taxClassifications: true,
            ownerPersonalBoundaries: true,
            ownerMatching: true,
            ownerBalances: true,
            custodyReviews: true,
            orderedCustodyReviews: true,
            ownership: true,
            suspense: true,
            costDuplicates: true,
            duplicateReviews: true,
            cancelledCosts: true,
            documentDuplicates: true,
            documentReviews: true,
          },
        );
        assert.equal(view.state, 'review');
        const previewMs = Date.now() - started;
        const source = await read(
          'SELECT crest_commands.read_fictional_period_close_sources_v168($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) AS result',
          [...args, period.id, period.generation],
        );
        const binding = {
          businessId: business,
          periodId: period.id,
          generation: '0',
          startsOn: period.startsOn,
          throughOn: period.throughOn,
          timeZone: period.timeZone,
          state: 'open',
        };
        assert.equal((await parsePeriodCloseSourceSnapshot(source, binding)).workspace.state, 'review');
        await admin.query('RESET ROLE');
        const proof = await confirmedPeriodSources({ admin, business, source });
        assert.deepEqual(proof, { costs: 10003, events: '10004', changedCentRefused: true });
        console.log(JSON.stringify({ previewMs, totalMs: Date.now() - started, ...proof }));
      } finally {
        principal.destroy();
        await admin.query('ROLLBACK');
      }
    } finally {
      await sandbox?.close();
      await cluster.close();
    }
  },
);
