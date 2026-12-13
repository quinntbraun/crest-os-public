import { expect } from '@playwright/test';
import { checkOwnerViewport } from './owner-record-browser.mjs';
import { verifyOutputs } from './owner-activity177-browser.mjs';

const wait = { timeout: 12000 };
const button = (root, name) => root.getByRole('button', { name, exact: true });
const visit = (f) => '/schedule?job=' + f.bookingRequest.jobId + '&from=today';

export async function exerciseStatement(page, f, name) {
  const { customer, vehicle } = f.customerBilling;
  const account = '/customers?customer=' + customer + '&view=payments&include=archived';
  const panel = page.locator('.statement-history');
  async function open(path) {
    await page.goto(f.origin + path);
    await panel.locator('summary').first().click(wait);
    await expect(button(panel, 'Payments and credits')).toBeEnabled(wait);
    await expect(panel).toContainText(/\$175\.00 (due|overdue)/);
    await expect(panel).toContainText('$250.00');
  }
  await open(account);
  await checkOwnerViewport(page, 'statement-' + name, '.statement-history');
  await button(panel, 'Payments and credits').click();
  await expect(panel).toContainText('Payment applied', wait);
  await expect(panel).toContainText('Full receipt $75.00');
  await expect(panel.getByRole('list', { name: 'Invoice activity' })).toContainText('$75.00');
  await button(panel, 'Back to invoices').click();
  await button(panel, 'Receipts & returns').click(wait);
  await expect(panel.getByRole('list', { name: 'Receipts and returns' })).toContainText(
    'Payment received',
    wait,
  );
  await expect(panel.getByRole('list', { name: 'Receipts and returns' })).toContainText('$75.00');
  await open('/vehicles?vehicle=' + vehicle);
  await expect(button(panel, 'Receipts & returns')).toHaveCount(0);
  await expect(panel.getByRole('link', { name: 'Billing customer' })).toHaveAttribute('href', account);
  await page.goto(f.origin + '/');
  const daily = page.getByRole('region', { name: 'Owner review' });
  await expect(daily).toContainText('Net service revenue', wait);
  await expect(page.locator('.today-visit-feature .primary-action')).toHaveAttribute('href', visit(f), wait);
  if (await daily.getByText(new RegExp(f.customerBilling.today)).count()) {
    await expect(daily).toContainText('$250.00');
    await expect(daily).toContainText('$75.00');
  }
  await checkOwnerViewport(page, 'dashboard-' + name, '.today-visit-feature');
  await daily.getByRole('link', { name: 'Reports', exact: true }).click();
  const lines = page.getByRole('button', { name: /^Journal lines/ });
  await expect(lines).toBeVisible(wait);
  await page.getByText('Custom dates', { exact: true }).click();
  await page.locator('input[name=start]').fill(f.customerBilling.today);
  await page.locator('input[name=end]').fill(f.customerBilling.today);
  await button(page, 'Apply dates').click();
  await expect(lines).toContainText('4', wait);
  await lines.click();
  const dialog = page.getByRole('dialog', { name: 'Journal lines' });
  await expect(dialog).toContainText('1–4 of 4', wait);
  await expect(dialog).toContainText('Fictional service_revenue');
  await dialog.getByRole('combobox').selectOption({ label: 'By account' });
  await expect(dialog).toContainText('1–3 of 3', wait);
  await button(dialog, 'Close').click();
  await button(page, 'Collections').click();
  await expect(page.locator('main')).toContainText('$175.00');
  await expect(page.locator('main')).toContainText('$75.00');
  await verifyOutputs(page, f.client, f, name, {
    sourceSchemaVersion: (await f.client.query(
      'SELECT count(*)::integer AS edition FROM supabase_migrations.schema_migrations',
    )).rows[0].edition,
    expectedRows: 4,
    posting: 'service_revenue',
  });
}

export async function exerciseCutoverPrompt(page, f, name) {
  await page.goto(f.origin + '/settings/accounts');
  const month = page.locator('#close-month');
  await expect(month).toBeEnabled(wait);
  await month.fill(f.bookingRequest.payload.appointment.local_start.slice(0, 7));
  await button(page, 'Load month').click();
  await expect(page.getByRole('status', { name: 'Count review status' })).toContainText(
    'Record the opening journal',
    wait,
  );
  const link = page.getByRole('link', { name: 'Review opening balances' });
  await expect(link).toHaveAttribute('href', '/settings/accounts?view=setup#opening-journal-title');
  await checkOwnerViewport(page, 'cutover-prompt-' + name, 'section[aria-labelledby=period-close-heading]');
  await link.click();
  const title = page.getByRole('heading', { name: 'Opening journal', exact: true });
  await expect(title).toBeFocused(wait);
  await expect(title).toBeInViewport();
}

export async function activeVisit(page, f, name) {
  const returnTo = page.url();
  await page.goto(f.origin + '/');
  const active = page.getByRole('region', { name: 'Active visit' });
  await expect(active).toContainText('En route', wait);
  await expect(active.locator('a.primary-action')).toHaveAttribute('href', visit(f));
  await checkOwnerViewport(page, 'active-trip-' + name, '.today-visit-feature');
  await page.goto(returnTo);
  await expect(button(page, 'Record arrival and start work')).toBeEnabled(wait);
}
