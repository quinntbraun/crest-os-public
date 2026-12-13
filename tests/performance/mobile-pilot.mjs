import assert from 'node:assert/strict';
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { capacityBrowserOptions, measureWorkspace, assertLabBudget } from '../support/mobile-capacity.mjs';
import { concurrentReads, measureResources } from '../support/capacity-load.mjs';
import {
  assertMobileEdition,
  verifyExpenseRegister,
  verifyIndexedMoneyAtCapacity,
} from '../support/mobile-reads178.mjs';

// Retain only aggregate timings, plans without bound values, and evidence from
// fictional records in the repository's ignored test directory.
export async function verifyPlans(f) {
  const { client, business } = f;
  const { job, operator } = (
    await client.query(
      'SELECT id AS job,operator_actor_id AS operator FROM crest.jobs WHERE business_id=$1 LIMIT 1',
      [business],
    )
  ).rows[0];
  const plan = async (sql, args) => {
    const value = (await client.query('EXPLAIN (ANALYZE,FORMAT JSON,TIMING OFF) ' + sql, args)).rows[0][
      'QUERY PLAN'
    ][0];
    const scans = [];
    const inspect = (node) => {
      if (node['Relation Name'])
        scans.push({
          relation: node['Relation Name'],
          index: node['Index Name'],
          action: node['Node Type'],
          examined: node['Actual Loops'] * (node['Actual Rows'] + (node['Rows Removed by Filter'] ?? 0)),
        });
      node.Plans?.forEach(inspect);
    };
    inspect(value.Plan);
    return { scans, planningMs: value['Planning Time'], elapsedMs: value['Execution Time'] };
  };
  await client.query('BEGIN READ ONLY;SET LOCAL ROLE crest_booking_integrity_owner');
  try {
    const scope = await plan(
      "SELECT 1 FROM crest.current_scope_allocation_parts WHERE business_id=$1 AND job_id=$2 AND allocation_state='assigned' LIMIT 1",
      [business, job],
    );
    const prior = await plan(
      `SELECT r.appointment_id,a.travel_after_seconds FROM crest.schedule_reservations r
       JOIN crest.appointments a ON a.business_id=r.business_id AND a.id=r.appointment_id
       WHERE r.business_id=$1 AND r.operator_actor_id=$2 AND r.job_id<>$3 AND upper(r.blocked_interval)<=now()
       ORDER BY upper(r.blocked_interval) DESC,r.appointment_id LIMIT 1`,
      [business, operator, job],
    );
    return { scope, prior };
  } finally {
    await client.query('ROLLBACK');
  }
}

export async function exercisePilot(f, container, options = {}) {
  const root = '.local/capacity';
  await mkdir(root, { recursive: true });
  const name = options.f8 ? 'f8' : options.growth ? 'growth' : 'pilot';
  const record = async (status) =>
    appendFile(root + '/' + name + '.log', new Date().toISOString() + ' ' + status + '\n');
  const edition = await assertMobileEdition(f);
  const evidence = {
    sourceSchemaVersion: edition.sourceSchemaVersion,
    migrationRegistrySha256: edition.migrationRegistrySha256,
  };
  evidence.plans = await verifyPlans(f);
  assert(evidence.plans.scope.scans.some((scan) => scan.index === 'allocation_plan_job_lookup'));
  assert(evidence.plans.prior.scans.some((scan) => scan.index === 'reservation_operator_prior'));
  await verifyExpenseRegister(f);
  evidence.identity = await verifyIndexedMoneyAtCapacity(f);
  assert(evidence.identity.records >= 50000);
  await record('Posted expenses and duplicate controls verified ' + JSON.stringify(evidence.identity));
  let concurrent;
  const qualified = await measureResources(f, async () => {
    let report;
    try {
      report = await measureWorkspace(f, {
        async onRound(i, rows, errors) {
          if (i === 3)
            concurrent = concurrentReads(f, container, edition.sourceSchemaVersion).then(
              (value) => ({ value }),
              (error) => ({ error }),
            );
          await record(
            'Round ' +
              i +
              ' max ms ' +
              Math.max(...rows.map((r) => r.verifiedMs)) +
              ' browser errors ' +
              errors.length,
          );
        },
      });
    } catch (error) {
      await concurrent;
      throw error;
    }
    const loaded = await concurrent;
    if (loaded.error) throw loaded.error;
    evidence.load = loaded.value;
    await record('Concurrent load finished');
    return report;
  });
  const report = { ...evidence, ...qualified };
  await writeFile(root + '/' + name + '.json', JSON.stringify(report, null, 2) + '\n');
  const { resources, overall, cold, warm, saves, errors } = report;
  console.log(name, JSON.stringify({ resources, overall, cold, warm, saves, errors }));
  const { customers, jobs, lines, attachments } = resources.dataset;
  assert(
    customers >= (options.growth ? 10000 : 1000) &&
      jobs >= (options.growth ? 50000 : 5000) &&
      lines >= (options.f8 ? 1000000 : 100000) &&
      attachments >= 10000,
  );
  assertLabBudget(report, options.baseline);
  return report;
}

export async function buildPilot() {
  const { recoveryCluster } = await import('../support/recovery-drill.mjs');
  const { sourceExportBrowserFixture } = await import('../support/source-export-browser-fixture.mjs');
  const { seedCapacityBookings } = await import('../support/capacity-bookings.mjs');
  const { seedCapacityLedger } = await import('../support/capacity-ledger.mjs');
  const cluster = await recoveryCluster();
  let f;
  try {
    process.env.CREST_TEST_DATABASE_URL = cluster.testDatabaseUrl;
    f = await sourceExportBrowserFixture(capacityBrowserOptions);
    const anchor = Math.floor(Date.now() / 86400000) * 86400000 + 7 * 86400000 + 12 * 3600000;
    await assertMobileEdition(f);
    const progress = (n) => {
      if (n % 1000 === 0) console.log(new Date().toISOString(), n);
    };
    await seedCapacityBookings(f, { customers: 1000, anchor, onBatch: progress });
    await seedCapacityLedger(f, { lines: 100000, attachments: 10000, onBatch: progress });
    const baseline = await exercisePilot(f, cluster.containerName);
    if (process.env.CREST_TEST_GROWTH === '1' || process.env.CREST_TEST_F8 === '1') {
      await seedCapacityBookings(f, { customers: 10000, anchor, onBatch: progress });
      await exercisePilot(f, cluster.containerName, { growth: true, baseline });
      if (process.env.CREST_TEST_F8 === '1') {
        await seedCapacityLedger(f, { lines: 1000000, attachments: 10000, onBatch: progress, growth: true });
        await exercisePilot(f, cluster.containerName, { growth: true, f8: true, baseline });
      }
    }
  } finally {
    try {
      if (f) await f.close();
    } finally {
      await cluster.close();
    }
  }
}
