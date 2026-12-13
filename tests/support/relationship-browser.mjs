import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { checkOwnerViewport } from './owner-record-browser.mjs';

export async function exerciseRelationships(page, f, name) {
  const { payload } = f.bookingRequest;
  const links = page.locator('.relationships');
  const agreement = '/quotes/amendments?family=' + f.bookingFamilyId;
  const inquiry = '/leads?lead=' + f.bookingLeadId;
  const client = '/customers?customer=' + payload.customerId + '&view=visits';
  const button = (label) => links.getByRole('button', { name: label, exact: true });
  async function open(path) {
    await page.goto(f.origin + path);
    await links.locator('summary').click({ timeout: 11000 });
    await expect(links.getByRole('link', { name: 'Current agreement' })).toHaveAttribute('href', agreement, {
      timeout: 8500,
    });
    await expect(links.getByRole('link', { name: 'Original inquiry' })).toHaveAttribute('href', inquiry);
    await expect(links.locator('.relation-amount')).toContainText('$250.00');
  }
  await open(client);
  await button('View terms').click();
  await expect(links.locator('.relationship-document')).toContainText('Synthetic review v2', {
    timeout: 8500,
  });
  await checkOwnerViewport(page, 'relationships-' + name, '.relationships');
  await button('Hide terms').click();
  await button('Inquiries').click();
  await expect(links.locator('a[href="'+inquiry+'"]')).toHaveText('Open inquiry');
  await button('Reminders').click();
  await expect(links).toContainText('No maintenance reminders linked to this record.');
  await open('/vehicles?vehicle=' + payload.vehicles[0].vehicleId);
  await expect(links.getByRole('link', { name: 'Open customer' })).toHaveAttribute(
    'href',
    '/customers?customer=' + payload.customerId,
  );
  await links.getByRole('link', { name: 'Current agreement' }).click();
  await expect(page.locator('dt').filter({ hasText: 'Accepted agreement' })).toBeVisible({ timeout: 12000 });
  await page.goto(f.origin + client);
  const start = page.getByRole('link', { name: 'New inquiry', exact: true });
  await expect(start).toHaveAttribute('href', '/leads?customer=' + payload.customerId, { timeout: 8000 });
  await start.click();
  await expect(page.locator('#lead-label')).toHaveValue('Synthetic lifecycle customer', { timeout: 12000 });
  await expect(page.locator('#email')).toHaveValue('synthetic@example.test');
  const created = 'Returning for an interior clean ' + name;
  await page.locator('#lead-label').fill(created);
  await page.getByRole('button', { name: 'Save lead', exact: true }).click();
  const review = page.getByRole('button', { name: 'Save as entered', exact: true });
  const saved = page.getByText(/Lead saved\. Load current leads/);
  await expect(review.or(saved)).toBeVisible({ timeout: 9000 });
  if (await review.isVisible()) await review.click();
  await expect(saved).toBeVisible({ timeout: 9500 });
  const leads = await f.client.query(
    'SELECT customer_id,phone_raw,email_raw FROM crest.leads WHERE business_id=$1 AND label=$2',
    [f.business, created],
  );
  assert.deepEqual(leads.rows, [
    { customer_id: payload.customerId, phone_raw: '+12025550123', email_raw: 'synthetic@example.test' },
  ]);
  await page.goto(f.origin + client);
  await links.locator('summary').click({ timeout: 9500 });
  await button('Inquiries').click({ timeout: 9000 });
  await expect(links.locator('.relation-entry').first()).toContainText(created);
}
