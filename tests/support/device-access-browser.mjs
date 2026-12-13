import { expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { checkOwnerViewport } from './owner-record-browser.mjs';

async function sessionStatus(page) {
  return page.evaluate(
    async () =>
      (
        await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: '{}',
        })
      ).status,
  );
}

export async function exerciseDevices(page, f, engine, lost) {
  assert.equal(await sessionStatus(lost), 200);
  await page.goto(f.origin + '/settings');
  await page
    .getByRole('navigation', { name: 'Settings navigation' })
    .getByRole('link', { name: 'Signed-in devices' })
    .click({ timeout: 14000 });
  const sessions = page.locator('.device-list li');
  const prompt = page.locator('dialog.device-prompt');
  const end = page.getByRole('button', { name: 'End session', exact: true }).first();
  await expect(end).toBeEnabled({ timeout: 12000 });
  const before = await sessions.count();
  assert(before >= 2);
  await checkOwnerViewport(page, 'devices-' + engine);
  await end.click();
  await expect(prompt).toBeVisible();
  await expect(prompt.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(prompt).not.toBeVisible();
  await expect(sessions).toHaveCount(before);
  await end.click();
  await checkOwnerViewport(page, 'sign-out-' + engine, 'dialog.device-prompt');
  await prompt.getByRole('button', { name: 'Sign out session' }).click();
  await expect(sessions).toHaveCount(before - 1, { timeout: 15000 });
  await expect(page.locator('.owner-feedback')).toContainText('Crest access ended');
  assert.equal(await sessionStatus(lost), 400);
  assert.equal(await sessionStatus(page), 200);
  await page.getByRole('button', { name: 'Sign out everywhere', exact: true }).click();
  await prompt.getByRole('button', { name: 'Sign out everywhere', exact: true }).click();
  await page.waitForURL(f.origin + '/sign-in', { timeout: 15000 });
  assert.equal(await sessionStatus(page), 400);
  assert.deepEqual(
    (
      await f.client.query(
        'SELECT count(*)::int n FROM crest_private.app_sessions WHERE actor_id=$1 AND (revoked_at IS NULL OR provider_token_ciphertext IS NOT NULL OR key_id IS NOT NULL)',
        [f.actor],
      )
    ).rows,
    [{ n: 0 }],
  );
}
