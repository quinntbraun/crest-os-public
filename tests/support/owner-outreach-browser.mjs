import { expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { checkOwnerViewport } from './owner-record-browser.mjs';

const wait = { timeout: 15000 };
const button = (root, name) => root.getByRole('button', { name, exact: true });
const select = (root, name) => root.getByRole('combobox', { name, exact: true });
const label = (root, name) => root.getByLabel(name, { exact: true });
const jobUrl = (f, page = '') => f.origin + '/schedule' + page + '?job=' + f.bookingRequest.jobId;
const panel = (page) => page.locator('details.handoff');
async function checkMessages(page, name) {
  await panel(page).scrollIntoViewIfNeeded();
  await checkOwnerViewport(page, name, 'details.handoff');
}
async function outcome(page, row, act) {
  await row.getByText('Record what happened', { exact: true }).click(wait);
  await select(row, 'Message outcome').selectOption(act);
  if (act === 'failed') await label(row, 'Reason').fill('Synthetic phone unavailable');
  await button(row, 'Save outcome').click();
  await expect(panel(page).locator('.owner-feedback')).toContainText('Message outcome saved', wait);
}

export async function exerciseOutreach(page, f, name) {
  await page.goto(jobUrl(f));
  await panel(page).locator('summary').first().click(wait);
  const active = panel(page).locator('.handoff-current').filter({ hasText: 'Appointment confirmation' });
  await expect(active).toContainText('Hi Synthetic lifecycle customer', wait);
  await expect(page.locator('.visit-route').first()).toHaveAttribute(
    'href',
    /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=Synthetic/,
  );
  await expect(panel(page).getByRole('link', { name: 'Call customer' })).toHaveAttribute(
    'href',
    'tel:+12025550123',
  );
  await expect(button(active, 'Open Messages')).toBeDisabled();
  await active.getByRole('checkbox', { name: /I checked \+1202/ }).check();
  await expect(button(active, 'Open Messages')).toBeEnabled();
  await checkMessages(page, 'confirmation-' + name);
  await outcome(page, active, 'failed');
  await expect(active).toContainText('Failed', wait);
  await button(active, 'Message history').click();
  await expect(active.locator('.handoff-trail')).toContainText('Synthetic phone unavailable');
  await active.getByText('Prepare a new confirmation', { exact: true }).click();
  const form = active.getByText('Prepare a new confirmation', { exact: true }).locator('..');
  await select(form, 'Send to').selectOption('email');
  await label(form, 'Reason for a new draft').fill('Different contact requested');
  await form.getByRole('checkbox', { name: /I checked the recipient/ }).check();
  await button(form, 'Prepare draft').click();
  assert.equal(
    await form
      .getByRole('checkbox')
      .first()
      .evaluate((node) => node.matches(':invalid')),
    true,
  );
  await form.getByRole('checkbox', { name: /already exists/ }).check();
  await button(form, 'Prepare draft').click();
  await expect(active).toContainText('Confirmed visit.', wait);
  await expect(active).toContainText('Email · synthetic@example.test');
  await outcome(page, active, 'owner_confirmed_sent');
  await expect(active).toHaveCount(0);
  await expect(panel(page).locator('.handoff-archive').first()).toContainText('Sent · Owner confirmed');
  await page.reload();
  await panel(page).locator('summary').first().click(wait);
  await expect(panel(page).locator('.handoff-archive')).toHaveCount(2, wait);
}

async function saveAction(page, action) {
  await button(page, action).click(wait);
  await expect(page.getByRole('link', { name: 'Open updated job in Schedule' })).toBeVisible(wait);
}
async function restore(page, action) {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.reload();
  await expect(button(page, action)).toBeEnabled(wait);
  await page.setViewportSize({ width: 390, height: 844 });
}
export async function depart(page, f, name) {
  await page.goto(jobUrl(f, '/work'));
  await select(page, 'Vehicle you are driving').selectOption(f.fieldVehicleId, wait);
  await label(page, 'Where are you leaving from?').fill('Synthetic office');
  await page.getByText('Trip notes and arrival estimate (optional)').click();
  await label(page, 'Estimated arrival (optional)').fill(
    f.bookingRequest.payload.appointment.local_start.slice(0, 16),
  );
  const occurrence = page.getByLabel(/arrival .* occurrence/);
  if (await occurrence.isVisible()) await occurrence.selectOption({ index: 1 });
  await saveAction(page, 'Record departure');
  const arrival = panel(page).locator('.handoff-current').filter({ hasText: 'Arrival estimate' });
  await expect(arrival).toContainText('En route now.', wait);
  await restore(page, 'Record arrival and start work');
  await expect(arrival).toContainText('En route now.', wait);
  await expect(button(arrival, 'Open Messages')).toBeDisabled();
  await checkMessages(page, 'arrival-' + name);
  await outcome(page, arrival, 'opened');
  await expect(arrival).toContainText('Opened');
  await outcome(page, arrival, 'owner_confirmed_sent');
  await expect(panel(page).locator('.handoff-archive').first()).toContainText('Sent · Owner confirmed');
}

export async function arriveAndComplete(page, f, name) {
  await saveAction(page, 'Record arrival and start work');
  await restore(page, 'Pause work');
  await label(page, 'Reason for pause').fill('Access interrupted');
  await saveAction(page, 'Pause work');
  await restore(page, 'Resume work');
  await saveAction(page, 'Resume work');
  await restore(page, 'Pause work');
  await page.getByRole('link', { name: 'Review and end job' }).click(wait);
  await button(page, 'Mark all items fulfilled').click(wait);
  await select(page, 'Walkthrough outcome').selectOption('done');
  await page.getByText('Completion note and review request', { exact: true }).click();
  await expect(label(page, 'HTTPS review link')).toHaveValue('https://example.test/review', wait);
  await label(page, 'Contact preference review note').fill('Checked contact preference');
  await button(page, 'End job').click();
  await expect(panel(page)).toContainText('Thanks from ' + name + ' https://example.test/review', wait);
  await checkMessages(page, 'review-' + name);
}

export async function manualReview(page, f, name) {
  await page.reload();
  const review = panel(page).locator('.handoff-current').filter({ hasText: 'Review follow-up' });
  await expect(review).toContainText('Thanks from ' + name + ' https://example.test/review', wait);
  const saved = page.locator('.saved-completion');
  await saved.getByText('Record message outcome', { exact: true }).click();
  await select(saved, 'Message outcome').selectOption('owner_confirmed_sent');
  await button(saved, 'Save message outcome').click();
  await expect(review).toContainText('Sent · Owner confirmed', wait);
  await expect(button(review, 'Open Messages')).toHaveCount(0);
  await review.getByText('Prepare another review message', { exact: true }).click();
  const form = review.getByText('Prepare another review message', { exact: true }).locator('..');
  await expect(form.getByRole('checkbox', { name: /already exists/ })).toBeVisible();
  await review.getByText('Prepare another review message', { exact: true }).click();
  await review.getByText('Record a customer review', { exact: true }).click();
  await select(review, 'Rating (optional)').selectOption('5');
  await label(review, 'Where you verified the review').fill('Verified on synthetic listing');
  await button(review, 'Record review').click();
  await expect(review).toContainText('Review verified · 5/5', wait);
  await review.getByText('Update review evidence', { exact: true }).click();
  await review.getByRole('checkbox', { name: 'Correct an entry made in error' }).check();
  await label(review, 'Reason for correction').fill('Different vehicle reviewed');
  await button(review, 'Save correction').click();
  await expect(review).toContainText('Review entry corrected', wait);
  await button(review, 'Review history').click();
  await expect(review.locator('.handoff-trail')).toContainText('Verified on synthetic listing', wait);
  await checkMessages(page, 'review-history-' + name);
  await panel(page).getByRole('link', { name: 'Review contact' }).click();
  await panel(page).getByText('Visit message history', { exact: true }).click(wait);
  await expect(panel(page).locator('.handoff-archive')).toHaveCount(3, wait);
  await expect(panel(page)).toContainText('Arrival estimate');
  const history = await f.client.query(
    `SELECT (SELECT count(*)::int FROM crest.outreach_drafts WHERE job_id=$1) drafts,
 (SELECT count(*)::int FROM crest.outreach_events WHERE job_id=$1 AND action='launch') launches,
 (SELECT count(*)::int FROM crest.review_observations WHERE job_id=$1) observations`,
    [f.bookingRequest.jobId],
  );
  assert.deepEqual(history.rows, [{ drafts: 3, launches: 0, observations: 2 }]);
}
