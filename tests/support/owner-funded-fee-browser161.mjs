import assert from 'node:assert/strict';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
export async function exerciseOwnerFundedFeeBrowser161({ origin, credential, channelId, directory }) {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CREST_TEST_BROWSER_EXECUTABLE
      ? { executablePath: process.env.CREST_TEST_BROWSER_EXECUTABLE }
      : {}),
  });
  let failurePage;
  try {
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 390, height: 1000 },
    });
    await context.addCookies([
      {
        name: '__Host-crest_session',
        value: credential,
        url: origin,
        httpOnly: true,
        secure: true,
        sameSite: 'Strict',
      },
    ]);
    const page = await context.newPage(),
      errors = [];
    failurePage = page;
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(origin + '/fees');
    const panel = page.getByRole('region', { name: 'Fees you paid', exact: true });
    await expect(panel).toBeVisible();
    await panel.getByLabel('Charge date', { exact: true }).fill('2026-07-01');
    await panel.getByRole('button', { name: 'Load accounts', exact: true }).click();
    await expect(panel.getByRole('heading', { name: 'Record a fee you paid', exact: true })).toBeVisible();
    await panel.getByLabel('Account you paid from', { exact: true }).selectOption(channelId);
    await panel.getByLabel('Fee amount ($)', { exact: true }).fill('0.01');
    await panel.getByLabel('How was the fee funded?', { exact: true }).selectOption('mixed');
    await panel.getByLabel('Business money used ($)', { exact: true }).fill('0.00');
    await panel.getByLabel('Treat my personal portion as', { exact: true }).selectOption('contribution');
    await panel
      .getByLabel('Personal funding note', { exact: true })
      .fill('Synthetic explicitly reviewed browser contribution');
    await panel
      .getByRole('checkbox', {
        name: 'I confirm the remainder was my own money, and the document supports this funding choice.',
        exact: true,
      })
      .check();
    await panel.getByLabel('Statement transaction reference', { exact: true }).fill('BrowserDebit161');
    await panel.getByLabel('Fee reference', { exact: true }).fill('BrowserFee161');
    await panel.getByLabel('Provider’s fee reference type', { exact: true }).fill('BrowserFee');
    await panel.getByLabel('Statement or fee notice', { exact: true }).setInputFiles({
      name: 'synthetic-fee-notice.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Synthetic fee notice; not a real bank record.'),
    });
    await expect(panel.getByLabel('Document reference', { exact: true })).toBeVisible();
    await panel.getByLabel('Fee note', { exact: true }).fill('Synthetic browser fee save');
    await panel.getByRole('button', { name: 'Review fee', exact: true }).click();
    const review = panel.getByRole('region', { name: 'Review this fee', exact: true });
    await expect(review).toBeVisible();
    await expect(review.getByRole('button', { name: 'Record fee', exact: true })).toBeDisabled();
    await expect(review).toContainText('$0.00');
    await expect(review).toContainText('$0.01');
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      const violations = axe.violations.map(({ id, nodes }) => ({
        id,
        nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
      }));
      if (violations.length > 0) {
        assert.fail(
          `Fee review at ${width}px failed accessibility checks\n${JSON.stringify(violations, null, 2)}`,
        );
      }
      await panel.screenshot({ path: join(directory, 'owner-fee-review-' + width + '.png') });
    }
    await review
      .getByRole('checkbox', { name: 'I checked the fee, statement and funding amounts.', exact: true })
      .check();
    await review.getByRole('button', { name: 'Record fee', exact: true }).click();
    await expect(panel.getByRole('status')).toHaveText(
      'Fee recorded. Reload accounts before entering another charge.',
    );
    await page.getByRole('button', { name: 'Load fees', exact: true }).click();
    const bank = page.getByRole('region', { name: 'Bank & provider fees', exact: true });
    await expect(bank).toContainText('Synthetic browser fee save');
    assert.deepEqual(errors, []);
    await context.close();
    return {
      realReactOwnerFundedFeeReviewAndSave: true,
      explicitFundingChoiceAndSaveConfirmation: true,
      recordVisibleInExistingFeeHistory: true,
      phoneWidth: 390,
      desktopWidth: 1440,
      noHorizontalOverflow: true,
      axeWcagViolations: 0,
      physicalIphoneVerified: false,
      productionActivation: false,
    };
  } catch (error) {
    if (failurePage) {
      await failurePage
        .screenshot({ path: join(directory, 'owner-fee-browser-failed.png'), fullPage: true })
        .catch(() => {});
      await writeFile(
        join(directory, 'owner-fee-browser-failed.json'),
        JSON.stringify({ snapshot: await failurePage.locator('main').ariaSnapshot() }, null, 2),
      ).catch(() => {});
    }
    throw error;
  } finally {
    await browser.close();
  }
}
