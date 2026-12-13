import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { checkOwnerViewport } from './owner-record-browser.mjs';
export async function exercisePreferences(page, f, name) {
  const label = (text) => page.getByRole('textbox', { name: text, exact: true });
  const button = (text) => page.getByRole('button', { name: text, exact: true });
  await page.goto(f.origin + '/settings');
  await page
    .getByRole('navigation', { name: 'Settings navigation' })
    .getByRole('link', { name: 'Business profile', exact: true })
    .click({ timeout: 10000 });
  await expect(button('Save profile')).toBeEnabled({ timeout: 11000 });
  const prior = Number(
    (
      await f.client.query('SELECT count(*) n FROM crest.owner_preferences WHERE business_id=$1', [
        f.business,
      ])
    ).rows[0].n,
  );
  await expect(page.getByText(/time zone is fixed/)).toBeVisible();
  await label('Display name').fill('Synthetic studio ' + name);
  await label('Business phone').fill('+1 202-555-0118');
  await label('Business email').fill('info@example.test');
  await label('Website').fill('https://example.test');
  await label('Review link').fill('https://example.test/review');
  await label('Payment methods, one per line').fill('Cash\nCheck');
  await label('Thank you and review').fill('Thanks from ' + name + ' {review_url}');
  await label('On the way').fill('En route now. {eta}');
  await label('Appointment confirmation').fill('Confirmed visit. {appointment}');
  if (!prior) await button('Add discount').click();
  await label('Name').first().fill('Detail discount');
  await label('Percentage').first().fill('10.5');
  await label('Reason for saving').fill('Agreed defaults');
  await checkOwnerViewport(page, 'profile-' + name);
  await button('Save profile').click();
  await expect(page.locator('.owner-feedback')).toContainText('Profile saved', { timeout: 14000 });
  await expect(label('Display name')).toHaveValue('Synthetic studio ' + name);
  await label('Display name').fill('Studio two ' + name);
  await label('Reason for saving').fill('New trading name');
  await button('Save profile').click();
  await expect(page.locator('.owner-feedback')).toContainText('Version ' + (prior + 2), { timeout: 14000 });
  await page.reload();
  await expect(label('Display name')).toHaveValue('Studio two ' + name);
  await page.getByText('Saved versions', { exact: true }).click();
  await button('Earlier').click();
  await expect(page.locator('.profile-version')).toContainText('Synthetic studio ' + name);
  await checkOwnerViewport(page, 'history-' + name);
  await button('Later').click();
  await expect(page.locator('.profile-version')).toContainText('Studio two ' + name);
  assert.equal(
    (
      await f.client.query('SELECT count(*)::int n FROM crest.owner_preferences WHERE business_id=$1', [
        f.business,
      ])
    ).rows[0].n,
    prior + 2,
  );
}
