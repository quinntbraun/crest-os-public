import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOwnerViewport } from '../support/owner-record-browser.mjs';
import { chromium, webkit, expect } from '@playwright/test';
import { recoveryCluster } from '../support/recovery-drill.mjs';
import { sourceExportBrowserFixture } from '../support/source-export-browser-fixture.mjs';
import { capacityBrowserOptions } from '../support/mobile-capacity.mjs';
import { directoryReturnSignIn } from '../support/record-directory-return.mjs';
async function paymentJourney(page, f, name) {
  const wait = { timeout: 12000 };
  const field = (key) => page.locator('[name="' + key + '"]');
  const button = (label) => page.getByRole('button', { name: label, exact: true });
  const click = (label) => button(label).click(wait);
  const fill = (key, value) => field(key).fill(value, wait);
  const { customer, month, bankChannel } = f.customerBilling;
  const date = new Date(Date.parse(month + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
  const count = async () =>
    Number(
      (
        await f.client.query('SELECT count(*) AS n FROM crest.legacy_settlements WHERE business_id=$1', [
          f.business,
        ])
      ).rows[0].n,
    );
  const review = async (id) => {
    await fill('caseReference', id);
    await fill('reason', 'Synthetic documented payment review');
    await fill('schedule-reference', 'Synthetic archive ' + id);
    await fill('schedule-sha256', 'a'.repeat(64));
    await field('approval-same').check();
    await field('verified').check();
  };
  await page.goto(f.origin + '/settings/accounts');
  const link = page.getByRole('link', { name: 'Earlier payments', exact: true });
  await expect(link).toHaveAttribute('href', '/settings/accounts/earlier-payments', wait);
  await link.click();
  await click('Record an earlier payment');
  await fill('filter', customer);
  await click('Search customers');
  await page.getByRole('button').filter({ hasText: customer }).click(wait);
  await fill('date', date);
  await fill('amount', '14.55');
  await fill('source', 'Earlier ledger');
  await fill('receipt', 'Before-213');
  await fill('part1-invoice', 'L-772');
  await fill('part1-line', 'Wax 1');
  await field('part1-kind').selectOption('service');
  await fill('part1-description', 'Fictional service');
  await fill('part1-chargedOn', date);
  await fill('part1-dueOn', date);
  await fill('part1-net', '14.50');
  await field('part1-taxBasis').selectOption('nontaxable');
  await fill('part1-jurisdiction', 'Fictional state');
  await field('part1-status').selectOption('settled');
  await field('bridge').check();
  await review('Review A');
  await checkOwnerViewport(page, 'earlier-record-' + name);
  await click('Review earlier payment');
  await expect(page.getByRole('status').filter({ hasText: 'match the full receipt' })).toBeVisible(wait);
  assert.equal(await count(), 0);
  await fill('amount', '14.50');
  await click('Review earlier payment');
  await expect(button('Record earlier payment')).toBeEnabled(wait);
  await expect(page.locator('main')).toContainText('Evidence only');
  await checkOwnerViewport(page, 'earlier-review-' + name);
  await click('Edit details');
  await expect(field('part1-net')).toHaveValue('14.50');
  await click('Review earlier payment');
  await field('review').check(wait);
  let status;
  await page.route(
    '**/finance-accounts/earlier-payments-save',
    async (route) => {
      status = (await route.fetch()).status();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await click('Record earlier payment');
  await expect(button('Check original save')).toBeEnabled(wait);
  assert.equal(status, 200);
  assert.equal(await count(), 1);
  const reference = await page.evaluate(() =>
    sessionStorage.getItem('crest.earlier-payments.pending-reference.v1'),
  );
  assert(
    reference &&
      !reference.includes('Review A') &&
      !reference.includes('Before-213') &&
      !reference.includes(customer),
  );
  await page.reload();
  await click('Check original save');
  await expect(page.getByRole('heading', { name: 'Earlier payment recorded' })).toBeVisible(wait);
  await click('View history');
  await page.getByRole('button').filter({ hasText: 'Review A' }).click(wait);
  await expect(button('Reopen a dishonored charge')).toBeEnabled(wait);
  await checkOwnerViewport(page, 'earlier-parts-' + name);
  await click('Credit a paid service');
  await fill('date', month);
  await fill('amount', '0.40');
  await field('taxVerified').check();
  await review('Review B');
  await click('Review adjustment');
  await expect(button('Post adjustment')).toBeEnabled(wait);
  await expect(page.locator('main')).toContainText('4910');
  await expect(page.locator('main')).toContainText('2000');
  await checkOwnerViewport(page, 'earlier-credit-' + name);
  await field('review').check();
  await click('Post adjustment');
  await expect(page.getByRole('heading', { name: 'Entry posted' })).toBeVisible(wait);
  await click('View history');
  await page.getByRole('button').filter({ hasText: 'Review B' }).click(wait);
  await click('Pay the customer');
  await fill('date', month);
  await fill('amount', '0.30');
  await field('taxVerified').check();
  await field('channelId').selectOption(bankChannel, wait);
  await fill('namespace', 'EarlierBank');
  await fill('externalId', 'Synthetic-C-001');
  await fill('reference', 'Synthetic payment confirmation');
  await field('confirmed').check();
  await review('Review C');
  await click('Review adjustment');
  await expect(button('Post adjustment')).toBeEnabled(wait);
  await expect(page.locator('main')).toContainText('1000');
  await field('review').check();
  await click('Post adjustment');
  await expect(page.getByRole('heading', { name: 'Entry posted' })).toBeVisible(wait);
  await click('View history');
  await page.getByRole('button').filter({ hasText: 'Review C' }).click(wait);
  await expect(button('Record a returned payout')).toBeEnabled(wait);
  await click('Previous entry');
  await expect(page.locator('main')).toContainText('$0.10 available', wait);
  await click('All related entries');
  await expect(page.locator('main')).toContainText('1–3 of 3', wait);
  await expect(page.getByRole('heading', { name: 'Related entries' })).toBeVisible();
  await checkOwnerViewport(page, 'earlier-history-' + name);
  assert.equal(await count(), 3);
  const results = (
    await f.client.query(
      'SELECT kind, count(event_id)::int AS events FROM crest.legacy_settlements WHERE business_id=$1 GROUP BY kind ORDER BY kind',
      [f.business],
    )
  ).rows;
  assert.deepEqual(results, [
    { kind: 'payout', events: 1 },
    { kind: 'register', events: 0 },
    { kind: 'service_credit', events: 1 },
  ]);
}
test('earlier payment, credit and payout on authenticated touch devices', { timeout: 780000 }, async (t) => {
  const previous = process.env.CREST_TEST_DATABASE_URL;
  const cluster = await recoveryCluster();
  try {
    process.env.CREST_TEST_DATABASE_URL = cluster.testDatabaseUrl;
    for (const [name, engine] of Object.entries({ chromium, webkit }))
      await t.test(name + ' earlier payment review', async () => {
        const browser = await engine.launch();
        let f;
        try {
          f = await sourceExportBrowserFixture({
            ...capacityBrowserOptions,
            syntheticOwnerRecords: true,
            syntheticOwnerBilling: true,
            syntheticEarlierPayments: true,
            fieldSessions: true,
            jobCompletion: true,
            jobMileage: true,
            workTime: true,
            workBoundary: true,
            workStart: true,
            workEnd: true,
            mobileDeparture: true,
            reviewOutcome: true,
            reviewHistory: true,
            maintenanceFollowUp: true,
            dropoffCustody: true,
            amendments: true,
            amendmentAcceptance: true,
          });
          const context = await browser.newContext({
            ignoreHTTPSErrors: true,
            isMobile: true,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
          });
          try {
            const page = await context.newPage();
            const errors = [];
            page.on('response', (r) => {
              if (r.status() >= 400) errors.push([r.status(), new URL(r.url()).pathname]);
            });
            page.on('pageerror', (e) => errors.push(e.name));
            await directoryReturnSignIn(page, {
              credentials: f.credentials,
              origin: f.origin,
              nextBrowserCodeAt: f.nextBrowserCodeAt,
            });
            // A fresh browser has no cookie on the first sign-in session check.
            assert.deepEqual(errors.splice(0), [[400, '/api/auth/session']]);
            await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
              'href',
              '/manifest.webmanifest',
            );
            const meta = await page.request.get(f.origin + '/manifest.webmanifest');
            assert.equal(meta.status(), 200);
            assert.match(meta.headers()['content-type'], /^application\/manifest\+json/);
            const declared = await meta.json();
            assert.equal(declared.start_url, '/schedule');
            for (const { src } of declared.icons)
              assert.equal((await page.request.get(f.origin + src)).status(), 200);
            try {
              await paymentJourney(page, f, name);
            } catch (cause) {
              const notice = await page
                .locator('[role="status"],[role="alert"]')
                .allTextContents()
                .catch(() => []);
              throw Error(
                'Earlier payment review stopped ' +
                  JSON.stringify({ errors, notice: notice.map((x) => x.slice(0, 180)) }),
                { cause },
              );
            }
            assert.deepEqual(errors, []);
          } finally {
            await context.close();
          }
        } finally {
          await f?.close();
          await browser.close();
        }
      });
  } finally {
    if (previous === undefined) delete process.env.CREST_TEST_DATABASE_URL;
    else process.env.CREST_TEST_DATABASE_URL = previous;
    await cluster.close();
  }
});
