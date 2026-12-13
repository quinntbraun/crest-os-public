import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { checkOwnerViewport } from './owner-record-browser.mjs';

export async function exerciseTravel(page, f, engine) {
  const wait = { timeout: 13000 };
  const text = (root, name) => root.getByRole('textbox', { name, exact: true });
  const select = (root, name) => root.getByRole('combobox', { name, exact: true });
  const press = (root, name) => root.getByRole('button', { name, exact: true });
  const title = 'Travel test ' + engine;
  await page.goto(f.origin + '/quotes?customer=' + f.bookingRequest.payload.customerId);
  const draft = page.getByRole('form', { name: 'Quote draft', exact: true });
  await expect(text(draft, 'Recipient name')).toHaveValue('Synthetic lifecycle customer', wait);
  await text(draft, 'Quote title').fill(title);
  await text(draft, 'Work location').fill('Test garage');
  await press(draft, 'Add quote line').click();
  await text(draft, 'Work description').fill('Shared travel');
  await select(draft, 'Scope').selectOption('job-wide');
  await text(draft, 'Included work').fill('One visit');
  await text(draft, 'All-in amount (USD)').fill('100.00');
  await draft.getByText('Quote-wide discount (optional)', { exact: true }).click();
  const discounts = select(draft, 'Quote-wide discount');
  await expect(discounts.locator('option[value="0"]')).toHaveText('Detail discount · 10.5%', wait);
  await discounts.selectOption('0');
  await expect(text(draft, 'Quote-wide discount value')).toHaveValue('10.5');
  await expect(page.locator('.quote-record-total')).toContainText('$89.50');
  await press(page, 'Save quote draft').click();
  await verifyTreatment(page, f, engine);
}
export async function verifyTreatment(page, f, engine) {
  const wait = { timeout: 13000 };
  const text = (root, name) => root.getByRole('textbox', { name, exact: true });
  const select = (root, name) => root.getByRole('combobox', { name, exact: true });
  const press = (root, name) => root.getByRole('button', { name, exact: true });
  const title = 'Travel test ' + engine;
  const section = page.locator('.quote-travel');
  await section.getByText('Travel and pricing', { exact: true }).click(wait);
  await press(section, 'Record travel').click(wait);
  await text(section, 'One-way minutes').fill('35');
  await expect(section.getByRole('checkbox')).toHaveCount(0);
  await text(section, 'One-way minutes').fill('36');
  await text(section, 'Round-trip minutes').fill('80');
  await text(section, 'One-way miles').fill('16.25');
  await text(section, 'Round-trip miles').fill('38.50');
  await text(section, 'Starting location').fill('Private origin');
  await text(section, 'Estimate source').fill('Manual');
  await text(section, 'Assumed departure').fill('After previous job');
  await select(section, 'Travel treatment').selectOption('explicit');
  await select(section, 'Saved line').selectOption({ index: 1 });
  await text(section, 'Reason for this choice').fill('Shared trip for both cars');
  await press(section, 'Save travel decision').click();
  const review = section.getByRole('checkbox', { name: /outbound drive/i });
  await expect(review).toBeVisible();
  assert.equal(await review.evaluate((x) => x.matches(':invalid')), true);
  await review.check();
  await checkOwnerViewport(page, 'travel-decision-' + engine, '.quote-travel');
  await press(section, 'Save travel decision').click();
  await expect(section.locator('.owner-feedback')).toContainText('Travel decision saved', wait);
  await expect(section).toContainText('16.25 mi');
  await expect(section).toContainText('Separate travel line · $100.00');
  await expect(page.locator('.quote-record-total')).toContainText('$89.50');
  await expect(page.locator('#quote-preview')).not.toContainText('Private origin');
  await press(section, 'Revise decision').click();
  await select(section, 'Travel treatment').selectOption('embedded');
  await select(section, 'Saved line').selectOption({ index: 1 });
  await text(section, 'Travel already included (USD)').fill('50.20');
  await text(section, 'Reason for this choice').fill('Correction to allocation');
  await review.check();
  await press(section, 'Save travel decision').click();
  await expect(section).toContainText('Built into a service line · $50.20', wait);
  await press(section, 'Earlier decision').click();
  await expect(section).toContainText('Shared trip for both cars', wait);
  await press(section, 'Later decision').click();
  await expect(section).toContainText('Correction to allocation', wait);
  await checkOwnerViewport(page, 'travel-record-' + engine, '.quote-travel');
  const { rows } = await f.client.query(
    "SELECT total_cents::text,customer_safe_snapshot FROM crest.quote_revisions WHERE business_id=$1 AND customer_safe_snapshot->>'title'=$2",
    [f.business, title],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].total_cents, '8950');
  assert.equal(JSON.stringify(rows[0].customer_safe_snapshot).includes('Private origin'), false);
}
