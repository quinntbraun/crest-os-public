import { expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';

export async function checkOwnerViewport(page, name, target = 'main') {
  await mkdir('.local/review', { recursive: true });
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      // Sample the finished layout. A resize can trigger entry transitions,
      // causing contrast to be measured against a partially transparent layer.
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const transitions = document.getAnimations().filter((a) => {
        const end = a.effect?.getComputedTiming().endTime;
        return a.playState === 'running' && typeof end === 'number' && end <= 1000;
      });
      await Promise.allSettled(transitions.map((a) => a.finished));
    });
    const bad = await page.locator(target).evaluate((root) => {
      const hits = Array.from(root.querySelectorAll('button,a,input:not([type=checkbox]),select')).filter(
        (x) => x.getBoundingClientRect().width > 0 && x.getBoundingClientRect().height < 43.99,
      );
      return {
        body: document.documentElement.scrollWidth > innerWidth,
        overflow: root.scrollWidth > root.clientWidth + 1,
        small: hits.map((x) => x.tagName + ':' + (x.className || x.getAttribute('type'))).slice(0, 4),
      };
    });
    assert.deepEqual(bad, { body: false, overflow: false, small: [] }, name + ' at ' + width);
    if (width === 390 || width === 1440) {
      const issues = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      assert.deepEqual(
        issues.violations.map((x) => [x.id, x.nodes[0]?.target]),
        [],
        name + ' at ' + width,
      );
      await page.screenshot({ path: '.local/review/' + name + '-' + width + '.png' });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
}
export async function ownerPhotoJourney(page, f, png, name) {
  const dialog = page.locator('dialog.photo-dialog');
  const button = (label) => dialog.getByRole('button', { name: label, exact: true });
  const entry = dialog
    .locator('.photo-entry')
    .filter({ hasText: 'Wheel arch ' + name })
    .first();
  const load = async (path, title) => {
    await page.goto(f.origin + path);
    await page.getByRole('button', { name: title, exact: true }).click({ timeout: 9500 });
    await expect(dialog).toBeVisible();
    await expect(button('Refresh photos')).toBeEnabled({ timeout: 7500 });
  };
  const done = async () => {
    await button('Done').click({ timeout: 6500 });
    await expect(dialog).toHaveCount(0);
  };
  const file = { name: 'private-service-photo.png', mimeType: 'image/png', buffer: png };
  const jobPath = '/schedule?job=' + f.bookingRequest.jobId;
  await load('/leads?lead=' + f.bookingLeadId, 'Inquiry photos');
  await button('Add photos').click();
  await dialog.getByLabel('Category').selectOption('damage');
  await dialog.getByLabel('Caption (optional)').fill('Wheel arch ' + name);
  await dialog.getByLabel('Choose photos').setInputFiles(file);
  await checkOwnerViewport(page, 'photo-intake-' + name, 'dialog.photo-dialog');
  await button('Upload photo').click();
  await expect(dialog.locator('.owner-feedback')).toContainText('verified and saved', { timeout: 85000 });
  await expect(entry).toContainText('Verified');
  await done();
  await load(jobPath, 'Job photos');
  await button('From lead or quote').click();
  await entry.click({ timeout: 7500 });
  await button('Attach to job').click();
  await dialog.getByLabel('Reason for this change').fill('Vehicle confirmed at intake');
  await button('Attach photo').click();
  await expect(dialog.locator('.owner-feedback')).toContainText('Photo attached');
  await button('Job photos').click();
  await expect(entry).toContainText('Synthetic lifecycle sedan');
  await entry.click();
  await button('View photo').click();
  await expect(dialog.locator('.evidence-viewer img')).toBeVisible();
  await checkOwnerViewport(page, 'photo-preview-' + name, 'dialog.photo-dialog');
  await button('Prepare original').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('link', { name: 'Save original file', exact: true }).click(),
  ]);
  assert.deepEqual(await readFile(await download.path()), png);
  await button('Close file').click();
  await button('Show history').click();
  await expect(dialog.locator('.photo-history')).toContainText('Vehicle confirmed at intake');
  await expect(dialog.locator('.photo-history')).toContainText('Lead');
  await done();
  await load('/vehicles?vehicle=' + f.bookingRequest.payload.vehicles[0].vehicleId, 'Vehicle photos');
  await expect(entry).toContainText('Verified');
  await done();
  await load(
    '/customers?customer=' + f.bookingRequest.payload.customerId + '&view=visits',
    'Customer photos',
  );
  await expect(entry).toContainText('Verified');
  await entry.click();
  await button('Archive').click();
  await dialog.getByLabel('Reason to archive').fill('Duplicate check');
  await button('Confirm archive').click();
  await expect(entry).toContainText('Archived');
  await entry.click();
  await expect(button('Prepare original')).toHaveCount(0);
  await button('Restore').click();
  await dialog.getByLabel('Reason to restore').fill('Confirmed unique original');
  await button('Confirm restore').click();
  await expect(entry).toContainText('Verified');
  await done();

  // A lost save acknowledgement leaves only an opaque reference on the device.
  // Resolve without a second reservation and retry the exact matching file.
  await load(jobPath, 'Job photos');
  await button('Add photos').click();
  await dialog.getByLabel('Caption (optional)').fill('Lost reply ' + name);
  await dialog.getByLabel('Choose photos').setInputFiles(file);
  const path = '**/api/business/owner-records/save';
  await page.route(
    path,
    async (route) => {
      assert.equal((await route.fetch()).status(), 200);
      await route.abort('failed');
    },
    { times: 1 },
  );
  await button('Upload photo').click();
  await expect(button('Resolve previous change')).toBeVisible();
  const keys = await page.evaluate(() =>
    Object.entries(localStorage)
      .filter(([key]) => key.startsWith('crest.owner-record.pending.'))
      .map(([, v]) => Object.keys(JSON.parse(v))),
  );
  assert.deepEqual(keys, [['operationId', 'epoch']]);
  await button('Resolve previous change').click();
  await expect(dialog.locator('.owner-feedback')).toContainText('previous change was saved');
  await done();
  await load('/', 'Photo uploads');
  const pending = dialog.locator('.photo-entry').filter({ hasText: 'Lost reply ' + name });
  await expect(pending).toHaveCount(1);
  await expect(pending).toContainText('Pending');
  await pending.click();
  const retry = dialog.getByLabel('Retry same file', { exact: true });
  await retry.setInputFiles({ ...file, buffer: Buffer.alloc(png.length) });
  await expect(dialog.locator('.owner-feedback')).toContainText('differs from the reserved original');
  await retry.setInputFiles(file);
  await expect(dialog.locator('.owner-feedback')).toContainText('Photo verified and saved', {
    timeout: 85000,
  });
  await expect(pending).toHaveCount(0);
  await done();
}
