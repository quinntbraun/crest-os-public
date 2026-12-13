import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOwnerViewport } from '../support/owner-record-browser.mjs';
import { chromium, webkit, expect } from '@playwright/test';
import { recoveryCluster } from '../support/recovery-drill.mjs';
import { sourceExportBrowserFixture } from '../support/source-export-browser-fixture.mjs';
import { capacityBrowserOptions } from '../support/mobile-capacity.mjs';
import { directoryReturnSignIn } from '../support/record-directory-return.mjs';
async function statementJourney(page, f, name) {
  const wait = { timeout: 16000 };
  const { month, bankChannel } = f.customerBilling;
  const section = page.getByRole('region', { name: 'Fictional bank statement staging' });
  const button = (label) => section.getByRole('button', { name: label, exact: true });
  const click = (label) => button(label).click(wait);
  const field = (key) => section.locator('[name="' + key + '"]');
  const input = (label) => section.getByLabel(label, { exact: true });
  const open = async (reload = false) => {
    if (reload) await page.reload();
    else await page.goto(f.origin + '/settings/accounts');
    await page.getByRole('button', { name: 'Setup', exact: true }).click(wait);
    await expect(section).toBeVisible(wait);
  };
  const sourceName = 'Fictional statement';
  const original = [
    'posted,change,provider,status,private',
    month + ',25.23,Ref-001,Posted,never-sent',
    month + ',25.23,Ref-001,Posted,never-sent',
    month + ',-1.21,Ref-002,Posted,never-sent',
    month + ',0.00,,Void,never-sent',
    month + ',10,,Pending,never-sent',
    ...Array.from({ length: 6 }, (_, i) => month + ',-0.01,Ref-' + (10 + i) + ',Posted,never-sent'),
  ].join('\r\n');
  const select = async (data) => {
    await section.locator('#statement-channel').selectOption(bankChannel, wait);
    await input('Entry method').selectOption('csv');
    await input('Statement CSV').setInputFiles({
      name: sourceName + '.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(data),
    });
    await field('csv-provider').fill('first-bank', wait);
    for (const [key, column] of [
      ['date', 1],
      ['amount', 2],
      ['external', 3],
      ['status', 4],
      ['order', 'iso'],
    ])
      await field('csv-' + key).selectOption(String(column));
    for (const [key, value] of [
      ['booked', 'Posted'],
      ['pending', 'Pending'],
      ['metadata', 'Void'],
    ])
      await field('csv-' + key).fill(value);
  };
  const period = async (end) => {
    await field('start').fill(month);
    await field('end').fill(month);
    await field('opening').fill('0');
    await field('closing').fill(end);
    await field('convention').fill('Fictional posted date');
    await field('completeness').fill('Verified all entries in the synthetic period');
  };
  const counts = async () =>
    (
      await f.client.query(
        `SELECT
  (SELECT count(*)::int FROM crest.statement_imports WHERE business_id=$1) AS statements,
  (SELECT count(*)::int FROM crest.statement_csv_entries WHERE business_id=$1) AS entries,
  (SELECT count(*)::int FROM crest.journal_lines WHERE business_id=$1) AS lines`,
        [f.business],
      )
    ).rows[0];
  const initial = await counts();
  const compared = [];
  page.on('request', (request) => {
    if (request.url().includes('/statement-staging-csv-')) compared.push(request.postData() ?? '');
  });
  await open();
  await page.keyboard.press('Control+k');
  const find = page.getByRole('searchbox', { name: 'Search workspace tools' });
  await find.fill('bank csv');
  const link = page
    .getByRole('dialog', { name: 'Find a tool' })
    .getByRole('link', { name: /Bank statement staging/ });
  await expect(link).toHaveAttribute('href', '/settings/accounts?view=setup');
  await find.press('ArrowDown');
  await expect(link).toBeFocused();
  await link.press('Enter');
  await expect(section).toBeVisible(wait);
  await select(original);
  // Entering Setup directly must not start the other financial workspaces.
  // A local statement draft survives tab switches without submitting a file.
  const tabs = page.getByRole('navigation', { name: 'Accounting sections' });
  const change = (label) => tabs.getByRole('button', { name: label, exact: true }).click(wait);
  await expect(page.locator('#accounting-report-view, #finance-unclassified-heading, #finance-transfers-heading')).toHaveCount(0);
  await change('Accounts');
  await expect(page.locator('#finance-accounts-heading')).toBeFocused();
  await change('Unclassified money');
  await expect(page.locator('#finance-unclassified-heading')).toBeVisible(wait);
  await change(/^Transfers/);
  await expect(page.locator('#finance-transfers-heading')).toBeVisible(wait);
  await change('Reports');
  await expect(page.locator('#accounting-report-view')).toBeVisible(wait);
  await change('Setup');
  await expect(page.locator('#finance-setup-heading')).toBeFocused();
  await expect(field('csv-provider')).toHaveValue('first-bank');
  await field('csv-pending').fill('Wrong');
  await click('Preview mapped records');
  await expect(section).toContainText('Record 6 · Map this status');
  const issueDownload = page.waitForEvent('download');
  await click('Download all issues (CSV)');
  assert.equal((await issueDownload).suggestedFilename(), 'crest-statement-issues.csv');
  await field('csv-pending').fill('Pending');
  await click('Preview mapped records');
  await expect(button('Compare with saved activity')).toBeDisabled();
  await section.getByLabel('Repeated values in record 3').selectOption('2');
  await expect(section).toContainText('8 included · 3 excluded · 11 total');
  await expect(section).toContainText('$23.96');
  await click('Next records');
  await expect(section).toContainText('Record 12');
  await click('Previous records');
  await checkOwnerViewport(
    page,
    'bank-file-local-' + name,
    'section[aria-labelledby="statement-staging-heading"]',
  );
  await click('Compare with saved activity');
  await expect(section).toContainText('No matching activity was found.', wait);
  await expect(button('Review statement')).toBeDisabled();
  await section.getByLabel('I verified the signs').check();
  await period('23.96');
  await click('Review statement');
  await expect(section).toContainText('Rows match the stated balances');
  await click('Discard review');
  await expect(field('closing')).toHaveValue('23.96');
  await field('csv-provider').fill('second-bank');
  await expect(button('Review statement')).toBeDisabled();
  await field('csv-provider').fill('first-bank');
  await click('Preview mapped records');
  await section.getByLabel('Repeated values in record 3').selectOption('2');
  await click('Compare with saved activity');
  await section.getByLabel('I verified the signs').check(wait);
  await click('Review statement');
  await section.getByText('Review mapped records', { exact: true }).press('Enter');
  await checkOwnerViewport(page, 'bank-file-review-' + name);
  assert.deepEqual(await counts(), initial);
  let status;
  await page.route(
    '**/finance-accounts/statement-staging-csv-save',
    async (route) => {
      status = (await route.fetch()).status();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await click('Stage reviewed statement');
  await expect(button('Check original save')).toBeEnabled(wait);
  await expect(button('Retry original save')).toBeDisabled();
  assert.equal(status, 200);
  const key = 'crest.statement-stage.original.v1.' + f.business;
  const saved = await page.evaluate((k) => sessionStorage.getItem(k), key);
  assert(saved);
  assert.deepEqual(Object.keys(JSON.parse(saved)).sort(), ['operationId', 'recoveryEpoch', 'statementId']);
  await open(true);
  await click('Check original save');
  await expect(section).toContainText('Statement staged. 8 rows retained', wait);
  assert.equal(await page.evaluate((k) => sessionStorage.getItem(k), key), null);
  const expected = {
    statements: initial.statements + 1,
    entries: initial.entries + 11,
    lines: initial.lines,
  };
  assert.deepEqual(await counts(), expected);
  await section.getByText('Review statement matches', { exact: true }).click();
  await click('Load posted movements');
  await section.getByText('Saved CSV records', { exact: true }).click(wait);
  await expect(section).toContainText('Ref-001');
  await expect(section).toContainText('Repeat of record 2');
  const download = page.waitForEvent('download');
  await click('Download mapped records (CSV)');
  assert.equal((await download).suggestedFilename(), 'crest-statement-records.csv');
  await section.getByText('Review statement matches', { exact: true }).click();
  await section.getByText('Review another statement', { exact: true }).click();
  await select(
    original.split('\r\n').slice(0, 2).join('\r\n') + '\r\n' + month + ',-1.21,,Posted,unselected',
  );
  await click('Preview mapped records');
  await click('Compare with saved activity');
  await expect(section).toContainText('Same provider transaction', wait);
  await expect(section.getByLabel('I verified the signs')).toBeDisabled();
  await section.getByLabel('Earlier activity for record 3').selectOption('distinct');
  await section.getByLabel('I verified the signs').check();
  await period('24.02');
  await click('Review statement');
  await page.route('**/finance-accounts/statement-staging-csv-save', (route) => route.abort('failed'), {
    times: 1,
  });
  await click('Stage reviewed statement');
  await expect(button('Check original save')).toBeEnabled(wait);
  await open(true);
  await click('Check original save');
  await section.getByText('Close this unused save reference', { exact: true }).click(wait);
  await input('Reason for closing the reference').fill('The synthetic file was not submitted.');
  await click('Confirm and close unused reference');
  await expect(section).toContainText('This unused save reference was closed.', wait);
  assert.equal(await page.evaluate((k) => sessionStorage.getItem(k), key), null);
  assert.deepEqual(await counts(), expected);
  assert(compared.length >= 4);
  assert(!compared.some((body) => /never-sent|unselected|Fictional statement/.test(body)));
}

test(
  'mapped statement files and interrupted saves on authenticated touch devices',
  { timeout: 780000 },
  async (t) => {
    const previous = process.env.CREST_TEST_DATABASE_URL;
    const cluster = await recoveryCluster();
    try {
      process.env.CREST_TEST_DATABASE_URL = cluster.testDatabaseUrl;
      for (const [name, engine] of Object.entries({ chromium, webkit }))
        await t.test(name + ' statement file review', async () => {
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
                await statementJourney(page, f, name);
              } catch (cause) {
                const notice = await page
                  .locator('[role="status"],[role="alert"]')
                  .allTextContents()
                  .catch(() => []);
                throw Error(
                  'Statement file review stopped ' +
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
  },
);
