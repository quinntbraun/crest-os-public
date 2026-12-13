import { expect } from '@playwright/test';
import { checkOwnerViewport } from './owner-record-browser.mjs';

export async function exerciseCheckRegister(page, f, name) {
  const wait = { timeout: 16000 };
  const path = f.origin + '/settings/accounts/checks';
  await page.goto(path);
  const region = page.getByRole('region', { name: 'Checks', exact: true });
  const item = region.getByRole('article');
  await expect(item).toContainText('Fictional wash club', wait);
  await expect(item).toContainText('$75.00');
  await item.locator('summary').click();
  await expect(item).toContainText('Synthetic handover envelope');
  await checkOwnerViewport(page, 'checks-in-hand-' + name);
  await region.getByRole('searchbox').fill('does not match');
  await region.getByRole('button', { name: 'Apply' }).click();
  await expect(region).toContainText('No checks found.', wait);
  await expect(item).toHaveCount(0);
  await region.getByRole('searchbox').fill('0182');
  await region.getByRole('combobox').selectOption('held');
  await region.getByRole('button', { name: 'Apply' }).click();
  await expect(item).toContainText('Fictional wash club', wait);
  await page.goto(path + '?view=exceptions');
  await expect(region).toContainText('No checks found.', wait);
  await expect(item).toHaveCount(0);
  await region.getByRole('link', { name: 'Clear all filters' }).click();
  await expect(item).toContainText('Fictional wash club', wait);
}
