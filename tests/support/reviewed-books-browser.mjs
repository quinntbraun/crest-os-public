import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { expect } from '@playwright/test';
import { checkOwnerViewport } from './owner-record-browser.mjs';

const wait = { timeout: 12500 };
export async function exerciseBookEntries(page, f, name) {
  const button = (label) => page.getByRole('button', { name: label, exact: true });
  const field = (x) => page.locator('[name="' + x + '"]');
  const path = f.origin + '/settings/accounts/books';
  const file = {
    name: 'fictional-schedule.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Synthetic private schedule, authorized review and approval'),
  };
  const digest = createHash('sha256').update(file.buffer).digest('hex');
  const reason = 'Synthetic December adviser entry';
  const total = async () =>
    Number(
      (
        await f.client.query('SELECT count(*) AS n FROM crest.book_adjustments WHERE business_id=$1', [
          f.business,
        ])
      ).rows[0].n,
    );
  await page.goto(path);
  await page.getByRole('searchbox', { name: 'Find an entry type' }).fill('prior', wait);
  await checkOwnerViewport(page, 'books-home-' + name);
  await button('Increase expense against prior equity').click(wait);
  await field('targetId').selectOption({ index: 1 }, wait);
  await field('amount').fill('39.55');
  async function evidence(reference) {
    await field('itemReference').fill(reference, wait);
    await field('policyVersion').fill('Review 1');
    await field('reason').fill(reason);
    await field('schedule-reference').fill('Annual plan');
    await page.locator('input[type=file]').first().setInputFiles(file);
    await expect(field('schedule-sha256')).toHaveValue(digest, wait);
    await field('approval-same').check();
  }
  await evidence('Reference A');
  await checkOwnerViewport(page, 'books-entry-' + name);
  await button('Review journal entry').click(wait);
  await expect(button('Post reviewed entry')).toBeEnabled(wait);
  await expect(page.locator('main')).toContainText('3300');
  await expect(page.locator('main')).toContainText('6100');
  await expect(page.locator('main')).toContainText('$39.55');
  assert.equal(await total(), 0);
  await checkOwnerViewport(page, 'books-review-' + name);
  await button('Back to edit').click(wait);
  await expect(field('amount')).toHaveValue('39.55');
  await expect(field('schedule-sha256')).toHaveValue(digest);
  await button('Review journal entry').click(wait);
  await field('reviewed').check(wait);
  let status;
  await page.route(
    '**/finance-accounts/reviewed-books-save',
    async (route) => {
      const response = await route.fetch();
      status = response.status();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await button('Post reviewed entry').click(wait);
  await expect(button('Check original save')).toBeEnabled(wait);
  assert.equal(status, 200);
  assert.equal(await total(), 1);
  await page.reload();
  await button('Check original save').click(wait);
  await expect(page.getByRole('heading', { name: 'Entry posted' })).toBeVisible(wait);
  await button('View history').click(wait);
  await page.locator('summary').filter({ hasText: 'Increase expense against prior equity' }).click(wait);
  await expect(button('Reverse this entry')).toBeEnabled(wait);
  await checkOwnerViewport(page, 'books-history-' + name);
  await button('Reverse this entry').click(wait);
  await evidence('Reference B');
  await button('Review journal entry').click(wait);
  await field('reviewed').check(wait);
  await button('Post reviewed entry').click(wait);
  await expect(page.getByRole('heading', { name: 'Entry posted' })).toBeVisible(wait);
  await button('View history').click(wait);
  await expect(page.locator('main')).toContainText('Reversed', wait);
  assert.equal(await total(), 2);
  const { rows } = await f.client.query(
    `SELECT account_id FROM crest.book_adjustments b JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(b.business_id,b.event_id)
 JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
 WHERE b.business_id=$1 GROUP BY account_id HAVING sum(l.debit_cents::numeric-l.credit_cents)<>0`,
    [f.business],
  );
  assert.equal(rows.length, 0);
}
