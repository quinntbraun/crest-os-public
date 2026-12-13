import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { chromium, webkit } from '@playwright/test';
import { recoveryCluster } from '../support/recovery-drill.mjs';
import { sourceExportBrowserFixture } from '../support/source-export-browser-fixture.mjs';
import { capacityBrowserOptions } from '../support/mobile-capacity.mjs';
import { directoryReturnSignIn } from '../support/record-directory-return.mjs';
import { ownerPhotoJourney } from '../support/owner-record-browser.mjs';

import { activeVisit, exerciseStatement, exerciseCutoverPrompt } from '../support/statement-browser180.mjs';
import { exerciseRelationships } from '../support/relationship-browser.mjs';
import { exerciseTravel } from '../support/quote-travel-browser.mjs';
import { exercisePreferences } from '../support/owner-settings-browser.mjs';
import { exerciseCheckRegister } from '../support/checks-browser182.mjs';
import { exerciseBookEntries } from '../support/reviewed-books-browser.mjs';
import { exerciseDevices } from '../support/device-access-browser.mjs';
import {
  exerciseOutreach,
  depart,
  arriveAndComplete,
  manualReview,
} from '../support/owner-outreach-browser.mjs';

test(
  'Crest owner workflows with real authentication and the restricted photo worker',
  { timeout: 1200000 },
  async (t) => {
    const previous = process.env.CREST_TEST_DATABASE_URL;
    const cluster = await recoveryCluster();
    let f;
    try {
      process.env.CREST_TEST_DATABASE_URL = cluster.testDatabaseUrl;
      const png = await sharp({ create: { width: 320, height: 184, channels: 3, background: '#256670' } })
        .withExif({ IFD0: { Copyright: 'Synthetic only' } })
        .png()
        .toBuffer();
      for (const [name, engine] of Object.entries({ chromium, webkit })) {
        await t.test(
          name + ' mobile business setup, messaging, field work, photos and lost devices',
          async () => {
            const browser = await engine.launch();
            try {
              f = await sourceExportBrowserFixture({
                ...capacityBrowserOptions,
                syntheticOwnerRecords: true,
                syntheticOwnerBilling: true,
                syntheticReviewedBooks: true,
                syntheticRecoveryStatus: true,
                amendments: true,
                amendmentAcceptance: true,
                fieldSessions: true,
                jobCompletion: true,
                jobMileage: true,
                workTime: true,
                workBoundary: true,
                workStart: true,
                workEnd: true,
                mobileDeparture: true,
                reviewOutcome: true,
                reviewHistory: true,
                maintenanceFollowUp: true,
                dropoffCustody: true,
                photoFixture: png,
              });

              const errors = [];
              let lastLogin = 0;
              async function device(journey) {
                const context = await browser.newContext({
                  ignoreHTTPSErrors: true,
                  isMobile: true,
                  hasTouch: true,
                  viewport: { width: 390, height: 844 },
                  acceptDownloads: true,
                });
                try {
                  const page = await context.newPage();
                  page.on('pageerror', (e) => errors.push(e.name));
                  page.on('response', (r) => {
                    if (r.status() === 429) errors.push(new URL(r.url()).pathname + ' limited');
                  });
                  await directoryReturnSignIn(page, {
                    credentials: f.credentials,
                    origin: f.origin,
                    nextBrowserCodeAt: Math.max(
                      f.nextBrowserCodeAt,
                      (Math.floor(lastLogin / 30000) + 1) * 30000,
                    ),
                  });
                  lastLogin = Date.now();
                  try {
                    await journey(page);
                  } catch (cause) {
                    const notice = await page
                      .locator('[role="status"],[role="alert"]')
                      .allTextContents()
                      .catch(() => []);
                    throw new Error(
                      'Synthetic mobile workflow stopped. ' +
                        JSON.stringify({
                          errors,
                          notice: notice.map((message) => message.slice(0, 200)),
                        }),
                      { cause },
                    );
                  }
                } finally {
                  await context.close();
                }
              }
              // The same jobs are opened on independent authenticated devices.
              // Each crosses actual TOTP and private-session boundaries.
              await device(async (page) => {
                await exercisePreferences(page, f, name);
                await exerciseTravel(page, f, name);
              });
              await device(async (page) => {
                await exerciseRelationships(page, f, name);
                await exerciseCutoverPrompt(page, f, name);
                await exerciseCheckRegister(page, f, name);
              });
              await device(async (page) => {
                await exerciseStatement(page, f, name);
                await exerciseBookEntries(page, f, name);
              });
              await device(async (page) => {
                await ownerPhotoJourney(page, f, png, name);
                const rows = await f.client.query(
                  "SELECT result->'result'->>'action' AS action, count(*)::int n FROM crest_private.operations WHERE business_id=$1 AND command_type IN ('field.photo','field.photo_worker') GROUP BY 1",
                  [f.business],
                );
                const counts = Object.fromEntries(rows.rows.map((r) => [r.action, r.n]));
                assert.equal(counts.reserve, 2);
                assert.equal(counts.publish, 2);
                assert.equal(counts.access, 1);
                await exerciseOutreach(page, f, name);
                // Leave this field device signed in. From a replacement phone,
                // revoke that same active session and verify both ends.
                const lost = page;
                await device(async (page) => {
                  await depart(page, f, name);
                  await activeVisit(page, f, name);
                  await arriveAndComplete(page, f, name);
                  await manualReview(page, f, name);
                  await exerciseDevices(page, f, name, lost);
                });
              });
              assert.deepEqual(errors, []);
            } finally {
              await browser.close();
              await f?.close();
              f = undefined;
            }
          },
        );
      }
    } finally {
      try {
        await f?.close();
      } finally {
        if (previous === undefined) delete process.env.CREST_TEST_DATABASE_URL;
        else process.env.CREST_TEST_DATABASE_URL = previous;
        await cluster.close();
      }
    }
  },
);
