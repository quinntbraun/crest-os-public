import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { getHeapStatistics } from 'node:v8';
import pg from 'pg';
import { chromium } from '@playwright/test';
import { volumeCounts, isVolumeEdition } from '../../src/export/volume-edition.ts';
import { businessSourceStream } from '../../src/security/business-source-stream.ts';
import { directoryReturnSignIn } from './record-directory-return.mjs';

function disposable(f) {
  assert.equal(process.env.CREST_ENV, 'test');
  const p = f.client.connectionParameters;
  assert.equal(p.host, '127.0.0.1');
  assert.match(p.database, /^crest_migrate_[a-f0-9]{16}$/);
  return p;
}

// Measure the same independent read roles while the UI is writing. Discard
// synthetic bytes after hashing. This is load, never a restore receipt.
async function exportRead(f, schema) {
  assert(isVolumeEdition(schema), 'Measure the full installed export inventory');
  const { host, port, user, password, database } = disposable(f);
  const source = new pg.Client({
    host,
    port,
    user,
    password,
    database,
    application_name: 'synthetic_capacity_export',
  });
  const hash = createHash('sha256'),
    t = Date.now();
  let records = 0,
    tables = 0,
    bytes = 0;
  await source.connect();
  try {
    await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;SET LOCAL ROLE crest_export');
    const read = async (sql, args) => (await source.query(sql, args)).rows;
    for await (const { rows, complete } of businessSourceStream(
      f.business,
      read,
      AbortSignal.timeout(3600000),
      schema,
    )) {
      for (const row of rows) {
        const value = JSON.stringify(row);
        hash.update(value);
        bytes += Buffer.byteLength(value);
        records++;
      }
      if (complete) tables++;
    }
    await source.query('COMMIT');
    assert.equal(tables, volumeCounts[schema]);
    return { records, tables, bytes, sha256: hash.digest('hex'), elapsedMs: Date.now() - t };
  } finally {
    await source.end();
  }
}

async function backupRead(f, container) {
  const { database } = disposable(f);
  assert.match(container, /^crest-recovery-[a-f0-9]{16}$/);
  const t = Date.now(),
    hash = createHash('sha256');
  let bytes = 0,
    header = Buffer.alloc(0),
    diagnostic = '';
  const child = spawn(
    'docker',
    [
      'exec',
      container,
      'pg_dump',
      '--username=supabase_admin',
      '--format=custom',
      '--no-password',
      '--role=crest_backup_reader',
      '--lock-wait-timeout=5s',
      '--dbname=' + database,
    ],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stdout.on('data', (chunk) => {
    if (header.length < 5) header = Buffer.concat([header, chunk.subarray(0, 5 - header.length)]);
    hash.update(chunk);
    bytes += chunk.length;
  });
  child.stderr.on('data', (chunk) => {
    if (diagnostic.length < 160) diagnostic += chunk.toString().substring(0, 160);
  });
  const [code] = await once(child, 'close');
  assert.equal(code, 0, diagnostic.replace(/[^a-z0-9.: _-]/gi, ' ').slice(0, 160));
  assert.equal(header.toString(), 'PGDMP');
  return { bytes, sha256: hash.digest('hex'), elapsedMs: Date.now() - t };
}

async function desktopEdit(f) {
  const browser = await chromium.launch();
  const started = Date.now();
  try {
    const page = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
    await directoryReturnSignIn(page, f);
    await page.goto(f.origin + '/customers');
    await page.getByRole('button', { name: 'Add customer', exact: true }).click();
    const name = 'Concurrent synthetic ' + randomUUID();
    await page.getByLabel('Customer name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Save customer', exact: true }).click();
    await page.getByText(/^Customer saved\./).waitFor();
    const result = await f.client.query(
      'SELECT id FROM crest.customers WHERE business_id=$1 AND display_name=$2',
      [f.business, name],
    );
    assert.equal(result.rowCount, 1);
    return { verified: true, elapsedMs: Date.now() - started };
  } finally {
    await browser.close();
  }
}

export async function concurrentReads(f, container, schema) {
  const started = new Date().toISOString();
  const result = await Promise.allSettled([backupRead(f, container), exportRead(f, schema), desktopEdit(f)]);
  const failures = result.filter((r) => r.status === 'rejected');
  if (failures.length) throw failures[0].reason;
  return {
    started,
    finished: new Date().toISOString(),
    backup: result[0].value,
    export: result[1].value,
    desktop: result[2].value,
  };
}

export async function measureResources(f, work) {
  const peak = { heap: 0, rss: 0, external: 0, connections: 0 },
    delay = monitorEventLoopDelay({ resolution: 20 });
  const initial = await f.client.query(
    `SELECT current_setting('max_connections')::int AS connections,
    current_setting('server_version') AS "pg",pg_database_size(current_database())::text AS bytes,
    (SELECT count(*)::int FROM crest.customers WHERE business_id=$1) AS customers,
    (SELECT count(*)::int FROM crest.jobs WHERE business_id=$1) AS jobs,
    (SELECT count(*)::int FROM crest.journal_lines WHERE business_id=$1) AS lines,
    (SELECT count(*)::int FROM crest.expense_receipt_revisions WHERE business_id=$1 AND revision=2) AS attachments`,
    [f.business],
  );
  let pending = null;
  function sample() {
    const usage = process.memoryUsage();
    peak.heap = Math.max(peak.heap, usage.heapUsed);
    peak.rss = Math.max(peak.rss, usage.rss);
    peak.external = Math.max(peak.external, usage.external);
    if (!pending)
      pending = f.client
        .query(
          "SELECT count(*)::int n FROM pg_stat_activity WHERE datname=current_database() AND backend_type='client backend'",
        )
        .then((result) => {
          peak.connections = Math.max(peak.connections, result.rows[0].n);
        })
        .finally(() => {
          pending = null;
        });
  }
  delay.enable();
  sample();
  const timer = setInterval(sample, 500);
  try {
    const result = await work();
    return {
      ...result,
      resources: {
        dataset: initial.rows[0],
        heapLimit: getHeapStatistics().heap_size_limit,
        peak,
        eventLoopP95Ms: Math.round(delay.percentile(95) / 1e6),
        eventLoopMaxMs: Math.round(delay.max / 1e6),
      },
    };
  } finally {
    clearInterval(timer);
    delay.disable();
    await pending;
  }
}
