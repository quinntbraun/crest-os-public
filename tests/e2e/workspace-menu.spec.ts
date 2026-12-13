import { expect, test } from '@playwright/test';
import { waitForWorkspaceFonts } from '../support/workspace-fonts.mjs';

// In landscape or at large text sizes, the summary can move to the start of
// a second row. A dropdown anchored to that summary can open off the left edge.
test('Workspace links stay reachable after rotating a phone with enlarged text', async ({ page }) => {
  await page.goto('/customers');
  await expect(page.locator('main h1')).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  const toggle = page.locator('.workspace-menu > summary');
  const tools = page.getByRole('navigation', { name: 'Workspace tools', exact: true });
  await toggle.click();
  for (const [width, height] of [[320, 480], [568, 320], [667, 375], [844, 390], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await waitForWorkspaceFonts(page);
    const label = `${width} × ${height}`;
    const links = tools.getByRole('link');
    for (const target of [links.first(), links.last()]) {
      await target.scrollIntoViewIfNeeded();
      await expect(target, label).toBeInViewport({ ratio: 0.95 });
      // Intersection alone cannot detect a fixed bar covering the tap target.
      await target.click({ trial: true });
    }
    await expect(tools, label).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), label).toBeLessThanOrEqual(width);
  }
  await tools.getByRole('link').last().focus();
  await page.keyboard.press('Escape');
  await expect(tools).toBeHidden();
  await expect(toggle).toBeFocused();
});
