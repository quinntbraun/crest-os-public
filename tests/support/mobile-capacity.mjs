import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from '@playwright/test';
import { directoryReturnSignIn } from './record-directory-return.mjs';

export const capacityBrowserOptions = {
  capacityProfile: true,
  product: true,
  workspace: true,
  catalog: true,
  quotes: true,
  quoteReview: true,
  quoteCommercial: true,
  leadFollowUps: true,
  leadMatchReview: true,
  expenses: true,
  appointmentHolds: true,
  scheduling: true,
  bookingConflictReview: true,
  recordJobHistory: true,
  customerProfileFixture: true,
};

const throttle = {
  offline: false,
  latency: 150,
  downloadThroughput: 4000000 / 8,
  uploadThroughput: 1000000 / 8,
};
const device = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
  locale: 'en-US',
  timezoneId: 'America/Indiana/Indianapolis',
};
// Model a brief look at each record before the next navigation. A machine
// loop with no time between pages exhausted the genuine 120/minute admission
// limit. This interval is disclosed and outside the click-to-outcome timer.
const readingMs = 2000;
const routes = [
  ['/customers', 'Choose a customer or add a new customer.', 'customer'],
  ['/schedule', 'Saved schedule loaded.'],
  ['/leads', 'Choose a lead or add a new lead.'],
  ['/quotes', 'Open a saved draft or start a new quote.'],
  ['/', 'Workspace access verified.'],
  ['/vehicles', 'Choose a vehicle or add a new vehicle.', 'vehicle'],
];

// This runs inside Chromium. Require an actual rendered progress element in the
// viewport for two frames. A hidden live region or a status from a prior action
// does not qualify. Record the final verified outcome independently.
function observePaint() {
  const shown = (element) => {
    if (!element || !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = element.getBoundingClientRect();
    return (
      r.width > 12 &&
      r.height > 8 &&
      r.bottom > 8 &&
      r.top < innerHeight - 8 &&
      r.right > 8 &&
      r.left < innerWidth - 8
    );
  };
  let state = { start: 0 };
  window.capacityTiming = state;
  function paint() {
    if (state.progress !== undefined) return;
    const text = [...document.querySelectorAll('main [role=status]')].find(
      (e) =>
        (state.save ? /^Saving (customer|vehicle)…/ : /^(Checking|Loading) /).test(e.textContent) && shown(e),
    );
    const skeleton = !state.save && [...document.querySelectorAll('main .workspace-skeleton')].some(shown);
    if ((text || skeleton) && state.previous) state.progress = performance.now() - state.start;
    state.previous = Boolean(text || skeleton);
    if (state.progress === undefined && performance.now() - state.start < 20000) requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
  addEventListener(
    'click',
    (e) => {
      if (e.target.closest('button[type=submit]')?.textContent?.match(/^Save (customer|vehicle)$/)) {
        state = window.capacityTiming = { start: performance.now(), save: true };
        requestAnimationFrame(paint);
      }
    },
    true,
  );
}

async function collect(page, message, save) {
  const handle = await page.waitForFunction(
    ({ message, save }) => {
      const state = window.capacityTiming;
      if (!state || Boolean(state.save) !== save) return;
      if (
        ![...document.querySelectorAll('main [role=status]')].some((e) => e.textContent.startsWith(message))
      )
        return;
      const total = performance.now() - state.start;
      const entries = performance.getEntriesByType('resource').filter((e) => e.startTime >= state.start);
      const saved = entries.filter((e) => /\/api\/business\/(customers|vehicles)\/save$/.test(e.name)).at(-1);
      return {
        progressMs: Math.ceil(Math.min(total, state.progress ?? total)),
        verifiedMs: Math.ceil(total),
        committedReplyMs: save && saved ? Math.ceil(saved.responseEnd - state.start) : null,
        transferred: entries.reduce((n, e) => n + e.transferSize, 0),
        requests: entries.length,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    },
    { message, save },
    { timeout: 20000, polling: 'raf' },
  );
  const result = await handle.jsonValue();
  await handle.dispose();
  if (save) assert(result.committedReplyMs > 0, 'save did not have a measured commit reply');
  assert(!result.overflow, 'mobile page overflow');
  return result;
}

function summarize(records) {
  const p95 = (field) =>
    records.map((r) => r[field]).toSorted((a, b) => a - b)[Math.ceil(records.length * 0.95) - 1];
  return {
    operations: records.length,
    progress95Ms: p95('progressMs'),
    verified95Ms: p95('verifiedMs'),
    ...(records.every((r) => r.committedReplyMs !== null)
      ? { committedReply95Ms: p95('committedReplyMs') }
      : {}),
    maxVerifiedMs: Math.max(...records.map((r) => r.verifiedMs)),
    transferred95: p95('transferred'),
  };
}
export function assertLabBudget(report, baseline) {
  assert(report.overall.operations >= 200);
  assert(report.saves.operations >= 50);
  assert.deepEqual(report.errors, []);
  for (const group of [
    report.overall,
    report.cold,
    report.warm,
    report.saves,
    ...Object.values(report.flows),
  ]) {
    assert(group.progress95Ms <= 3000, '95th percentile feedback exceeded 3 seconds');
  }
  if (baseline) {
    assert.deepEqual(baseline.profile, report.profile);
    assert(baseline.saves.committedReply95Ms > 0);
    assert(
      report.saves.committedReply95Ms <= baseline.saves.committedReply95Ms * 1.2,
      'committed save regression exceeds 20%',
    );
  }
}

export async function measureWorkspace(f, { rounds = 25, onRound = () => {} } = {}) {
  assert.equal(process.env.CREST_ENV, 'test');
  assert.equal(new URL(f.origin).hostname, '127.0.0.1');
  assert.match(f.client.connectionParameters.database, /^crest_migrate_[a-f0-9]{16}$/);
  const prefix = 'Synthetic lab ' + randomUUID().slice(0, 10) + ' ';
  const browser = await chromium.launch();
  const errors = [],
    records = [];
  const started = new Date().toISOString();
  try {
    const context = await browser.newContext({ ...device, ignoreHTTPSErrors: true });
    const page = await context.newPage();
    await directoryReturnSignIn(page, f);
    await page.addInitScript(observePaint);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', throttle);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    page.on('pageerror', () => errors.push('page error'));
    page.on('response', (response) => {
      if (response.status() >= 400)
        errors.push('HTTP ' + response.status() + ' on ' + response.request().resourceType());
    });
    // Alternate whole rounds. Before each cold navigation evict only the HTTP
    // cache; real MFA cookies and origin storage remain in force throughout.
    for (let i = 0; i < rounds; i++) {
      const cache = i % 2 === 0 ? 'cold' : 'warm';
      for (const [url, status, kind] of routes) {
        if (records.length) await pause(readingMs);
        if (cache === 'cold') await cdp.send('Network.clearBrowserCache');
        await page.goto(f.origin + url, { waitUntil: 'commit' });
        records.push({ operation: url, cache, ...(await collect(page, status, false)) });
        if (!kind) continue;
        await page.getByRole('button', { name: 'Add ' + kind, exact: true }).click();
        await page
          .getByLabel(kind === 'customer' ? 'Customer name' : 'Vehicle label', { exact: true })
          .fill(prefix + kind + ' ' + i);
        await page.getByRole('button', { name: 'Save ' + kind, exact: true }).click();
        records.push({
          operation: 'save ' + kind,
          cache,
          ...(await collect(page, kind === 'customer' ? 'Customer saved.' : 'Vehicle saved.', true)),
        });
      }
      await onRound(i + 1, records.slice(-8), errors);
    }
    for (const [table, column] of [
      ['customers', 'display_name'],
      ['vehicles', 'label'],
    ]) {
      const { rows } = await f.client.query(
        'SELECT count(*)::int n,count(DISTINCT ' +
          column +
          ')::int unique_count FROM crest.' +
          table +
          ' WHERE business_id=$1 AND ' +
          column +
          ' LIKE $2',
        [f.business, prefix + '%'],
      );
      assert.deepEqual(rows, [{ n: rounds, unique_count: rounds }]);
    }
    return {
      started,
      finished: new Date().toISOString(),
      engine: browser.version(),
      profile: { device, throttle, cpuSlowdown: 4, readingMs },
      overall: summarize(records),
      cold: summarize(records.filter((r) => r.cache === 'cold' && !r.committedReplyMs)),
      warm: summarize(records.filter((r) => r.cache === 'warm' && !r.committedReplyMs)),
      saves: summarize(records.filter((r) => r.committedReplyMs)),
      flows: Object.fromEntries(
        [...new Set(records.map((r) => r.operation))].map((name) => [
          name,
          summarize(records.filter((r) => r.operation === name)),
        ]),
      ),
      errors,
      records,
    };
  } finally {
    await browser.close();
  }
}
