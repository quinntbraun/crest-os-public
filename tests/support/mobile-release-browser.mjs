import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, webkit, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export async function mobileExpenses(page, f) {
  await page.goto(f.origin + '/expenses');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const options = page.locator('.expense-directory-list button');
  await expect(options).toHaveCount(25);
  await expect(options.first()).toContainText('Posted to ledger');
  const id = await options.first().getAttribute('aria-label');
  await button('Older expenses').click();
  await expect(page.locator('.expense-record-search')).toContainText('Page 2');
  assert.notEqual(await options.first().getAttribute('aria-label'), id);
  await button('Newer expenses').click();
  await expect(options.first()).toHaveAttribute('aria-label', id);
  const search = page.getByLabel('Find an expense', { exact: true });
  await search.fill('sample supplies 1050');
  await search.press('Enter');
  await expect(options).toHaveCount(1);
  await options.first().click();
  await expect(page.getByRole('heading', { name: 'Sample supplies 1050', exact: true })).toBeVisible();
  await expect(button('Correct or void')).toHaveCount(0);
  await button('Back to expenses').click();
  await expect(options.first()).toBeFocused();
  await button('Clear expense search').click();
  await expect(options).toHaveCount(25);
  await button('Exports').click();
  const day = (
    await f.client.query('SELECT min(paid_on)::text AS d FROM crest.posted_expenses WHERE business_id=$1', [
      f.business,
    ])
  ).rows[0].d;
  await page.getByLabel('From', { exact: true }).fill(day);
  await page.getByLabel('Through', { exact: true }).fill(day);
  const [csv, notes] = await Promise.all([
    page.waitForEvent('download', { predicate: (file) => file.suggestedFilename().endsWith('.csv') }),
    page.waitForEvent('download', { predicate: (file) => file.suggestedFilename().endsWith('-notes.json') }),
    button('Download private expense CSV and notes').click(),
  ]);
  const text = await readFile(await csv.path(), 'utf8');
  const metadata = JSON.parse(await readFile(await notes.path(), 'utf8'));
  assert.equal(metadata.currentRecordCount, 1050);
  assert.equal(metadata.recordedExpenseCents, '10500000');
  assert.equal(text.split('\r\n').length, 1052);
  // Fail the second page after a successful first page. No prefix can be
  // presented as a complete download, even when a previous export succeeded.
  let requests = 0,
    files = 0;
  const count = () => files++;
  page.on('download', count);
  await page.route('**/api/business/expenses/register', (route) =>
    ++requests === 2 ? route.abort('failed') : route.continue(),
  );
  await button('Download private expense CSV and notes').click();
  await expect(page.locator('.expense-workbench-status')).toContainText('No files downloaded.');
  assert.equal(requests, 2);
  assert.equal(files, 0);
  page.off('download', count);
  await page.unroute('**/api/business/expenses/register');
}

async function privateDevice(page, f) {
  await page.goto(f.origin + '/sign-in');
  const credentials = f.credentials();
  await page.getByLabel('Email', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await page.getByText('Personal device options', { exact: true }).click();
  const trust = page.getByLabel('Trust this personal device', { exact: true });
  await expect(trust).not.toBeChecked();
  await trust.check();
  const now = Date.now(),
    next = (Math.floor(now / 30000) + 1) * 30000;
  await delay(Math.max(next, f.nextBrowserCodeAt) - now + 500);
  await page.getByLabel('Authenticator code', { exact: true }).fill(f.credentials().code);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Session verified', exact: true })).toBeVisible();
}

export async function reviewMobileViewport(page, f, name) {
  const urls = [
    ['/', '.today-visit-feature'],
    ['/customers', '.customer-initials,.customer-lookup .directory-symbol'],
    ['/vehicles', '.vehicle-results .directory-symbol'],
    ['/quotes', '.quote-stage'],
    ['/schedule', '.schedule-agenda-time'],
    ['/expenses', '.expense-directory-title'],
  ];
  const nav = page.getByRole('navigation', { name: 'Main navigation', exact: true });
  await mkdir('.local/review', { recursive: true });
  for (const [url, loaded] of urls) {
    await page.goto(f.origin + url);
    await expect(page.locator(loaded).first()).toBeVisible();
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(async () => {
        await document.fonts.ready;
        scrollTo(0, 0);
      });
      await expect(nav).toBeVisible();
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        url + ' overflow ' + width,
      );
      if (width <= 390) {
        const destinations = await nav.locator(':scope > a').evaluateAll((els) =>
          els.map((a) => {
            const r = a.getBoundingClientRect();
            return (
              r.width >= 44 &&
              r.height >= 44 &&
              r.y >= 0 &&
              r.bottom <= innerHeight &&
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('a') === a
            );
          }),
        );
        assert.deepEqual(destinations, [true, true, true, true, true], url + ' bottom bar ' + width);
      }
      if (width === 390 || width === 1440) {
        const violations = (
          await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
        ).violations;
        assert.deepEqual(
          violations.map((v) => [v.id, v.nodes[0]?.target]),
          [],
          url + ' accessible ' + width,
        );
        await page.screenshot({
          path: '.local/review/mobile178-' + name + '-' + (url.slice(1) || 'today') + '-' + width + '.png',
        });
      }
    }
    if (url === '/schedule') {
      const book = page.getByRole('link', { name: 'Book from quote', exact: true });
      await expect(book).toHaveAttribute('href', '/quotes?from=schedule');
      assert((await book.boundingBox()).height >= 44);
      const day = page.locator('button.calendar-day-empty').first();
      await expect(day).toBeVisible();
      assert(
        await day.evaluate(
          (el) =>
            getComputedStyle(el).color !== 'rgb(255, 255, 255)' && el.getBoundingClientRect().height >= 44,
        ),
      );
      await page.setViewportSize({ width: 390, height: 844 });
      const vehicle = page.locator('.schedule-job-list .field-help').first();
      await vehicle.scrollIntoViewIfNeeded();
      assert(
        await vehicle.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') ===
            el.parentElement.querySelector('button')
          );
        }),
      );
      await book.press('Enter');
      await expect(page.getByText(/Open an accepted quote to book a visit/)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Back to schedule', exact: true })).toHaveAttribute(
        'href',
        '/schedule',
      );
      await expect(page.getByRole('button', { name: 'Search quotes', exact: true })).toBeVisible({
        timeout: 15000,
      });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
}

export async function checkTrustedRestart(f, name) {
  const engine = name === 'webkit' ? webkit : chromium;
  const browser = await engine.launch();
  const options = {
    ignoreHTTPSErrors: true,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    acceptDownloads: true,
  };
  try {
    const initial = await browser.newContext(options);
    const login = await initial.newPage();
    await privateDevice(login, f);
    // Persist only non-session cookies, as a user-agent restart would. Keep
    // the synthetic test credential in memory only, and prove server revocation.
    const cookies = (await initial.cookies()).filter((cookie) => cookie.expires > Date.now() / 1000);
    assert(cookies.some((cookie) => cookie.httpOnly && cookie.secure));
    await initial.close();
    const next = await browser.newContext(options);
    await next.addCookies(cookies);
    const page = await next.newPage();
    const manifest = await (await page.request.get(f.origin + '/manifest.webmanifest')).json();
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, '/schedule');
    for (const icon of manifest.icons)
      assert.equal((await page.request.get(f.origin + icon.src)).status(), 200);
    await page.goto(f.origin + manifest.start_url);
    await expect(page.locator('.schedule-job-list').first()).toBeVisible();
    await page.goto(f.origin + '/settings');
    await page.getByText('Add Crest OS to your home screen', { exact: true }).click();
    await expect(page.locator('.install-workspace')).toContainText('Android');
    await next.setOffline(true);
    await expect(page.getByText('Your device is offline', { exact: true })).toBeVisible();
    await next.setOffline(false);
    await expect(page.getByText('Your device is back online', { exact: true })).toBeVisible();
    await reviewMobileViewport(page, f, name);
    await mobileExpenses(page, f);
    await page.goto(f.origin + '/sign-in');
    await page.getByRole('button', { name: 'Sign out on this device', exact: true }).click();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
    await next.close();
    const stale = await browser.newContext(options);
    await stale.addCookies(cookies);
    const launched = await stale.newPage();
    await launched.goto(f.origin + '/');
    await expect(launched.getByRole('link', { name: 'Sign in to Crest OS', exact: true })).toBeVisible();
    await expect(launched.locator('.today-content')).toHaveCount(0);
    await stale.close();
  } finally {
    await browser.close();
  }
}
