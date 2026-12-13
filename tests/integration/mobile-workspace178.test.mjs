import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sourceExportBrowserFixture } from '../support/source-export-browser-fixture.mjs';
import { recoveryCluster } from '../support/recovery-drill.mjs';
import { capacityBrowserOptions } from '../support/mobile-capacity.mjs';
import { seedCapacityBookings } from '../support/capacity-bookings.mjs';
import { seedCapacityLedger } from '../support/capacity-ledger.mjs';
import {
  assertMobileEdition,
  verifyExpenseRegister,
  verifyIndexedMoneyAtCapacity,
} from '../support/mobile-reads178.mjs';
import { checkTrustedRestart } from '../support/mobile-release-browser.mjs';

test(
  'MFA on a trusted personal device, return, register search, accountant export and revoked relaunch',
  { timeout: 600000 },
  async (t) => {
    const cluster = await recoveryCluster();
    const prior = process.env.CREST_TEST_DATABASE_URL;
    process.env.CREST_TEST_DATABASE_URL = cluster.testDatabaseUrl;
    let f;
    try {
      f = await sourceExportBrowserFixture(capacityBrowserOptions);
      await assertMobileEdition(f);
      const anchor = Math.floor(Date.now() / 86400000) * 86400000 + 7 * 86400000 + 12 * 3600000;
      await seedCapacityBookings(f, { customers: 10, anchor });
      await seedCapacityLedger(f, { lines: 2100, attachments: 12 });
      await verifyExpenseRegister(f);
      const review = await verifyIndexedMoneyAtCapacity(f);
      assert.equal(review.records, 1050);
      for (const engine of ['chromium', 'webkit']) await t.test(engine, () => checkTrustedRestart(f, engine));
    } finally {
      if (prior === undefined) delete process.env.CREST_TEST_DATABASE_URL;
      else process.env.CREST_TEST_DATABASE_URL = prior;
      try {
        if (f) await f.close();
      } finally {
        await cluster.close();
      }
    }
  },
);
