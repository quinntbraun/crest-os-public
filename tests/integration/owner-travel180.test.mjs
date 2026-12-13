import { quoteTravelDraft } from '../support/field-travel180.mjs';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { withFieldFixture } from '../support/field-record-fixture.mjs';
import { prepareQuoteReviewContent } from '../../src/commercial/quote-review-content.ts';
import { fieldCommand } from '../../src/operations/owner-record-contract.ts';
import { travelSnapshot, travelPage, travelChoice } from '../../src/operations/quote-travel-contract.ts';

test(
  'quote travel is a private decision bound to the signed content, never a second charge',
  { timeout: 300000 },
  async (t) =>
    withFieldFixture(async (f) => {
      const { auth, web, epoch, worker, role, call, rows, change, createOwner } = f;
      const { familyId, revisionId, content, save, draft } = await quoteTravelDraft(f);
      const view = async (revision = null, user = f, conn = web) => {
        const raw = await call(conn, 'read_quote_travel180', [...user.auth(), revisionId, revision]);
        const r = travelPage(raw, user.business, { revisionId, revision });
        return r.decision && travelSnapshot(r.decision, user.business);
      };
      assert.equal(await view(), null);
      await t.test(
        'invalid measurements, hidden adjustment, unchecked distance, incorrect source and invented amounts fail closed',
        async () => {
          for (const patch of [
            { longDriveChecked: false },
            { oneWayMinutes: 35 },
            { oneWayMinutes: -1 },
            { roundTripHundredths: 923 },
            { departure: null },
            { source: '' },
            { oneWayMinutes: 2.1 },
            { oneWayHundredths: '223' },
            { treatment: 'waived' },
            { lineKey: null },
            { extra: 'ignored' },
            { longDriveChecked: null },
          ]) {
            const input = { ...draft, ...patch };
            assert.throws(() => travelChoice(input));
            await assert.rejects(change('travel', input), { code: '22023' });
          }
          for (const patch of [
            { familyId: randomUUID() },
            { contentHash: 'a'.repeat(64) },
            { lineKey: randomUUID() },
            { cents: '2501' },
            { cents: '2100' },
            { treatment: 'embedded', cents: '9999' },
          ]) {
            const r = await change('travel', { ...draft, ...patch });
            assert.equal(r.state, 'conflict');
          }
          assert.equal((await rows('select count(*)::int n from crest.quote_travel_decisions'))[0].n, 0);
        },
      );
      await t.test(
        'one approved adjustment, exact retry, no access across businesses and no financial effects',
        async () => {
          const op = randomUUID();
          const { body } = fieldCommand({ operationId: op, topic: 'travel', epoch, body: draft });
          const first = await change('travel', body, op);
          assert.equal(first.state, 'committed');
          assert.equal(first.receipt.financialEffect, false);
          assert.deepEqual(await change('travel', body, op), first);
          const saved = await view();
          assert.deepEqual(saved.choice, draft);
          assert.equal(saved.gross, '2500');
          assert.equal(saved.destination, content.workLocation);
          assert.equal(saved.description, content.lines[0].description);
          assert.equal(saved.operationId, op);
          const other = await createOwner();
          assert.equal(await view(null, other), null);
          assert.equal(
            (
              await call(web, 'save_owner_record180', [
                ...other.auth(),
                other.epoch,
                randomUUID(),
                'travel',
                body,
              ])
            ).state,
            'conflict',
          );
          await assert.rejects(view(null, f, worker), { code: '42501' });
          for (const c of [web, worker])
            await assert.rejects(c.query('select * from crest.quote_travel_decisions'), { code: '42501' });
          await assert.rejects(rows('delete from crest.quote_travel_decisions'));
        },
      );
      await t.test(
        'serialize phone and desktop, validate prior hash and keep previous decisions after a revised location',
        async () => {
          const left = {
            ...draft,
            revision: 1,
            treatment: 'embedded',
            cents: '1200',
            oneWayMinutes: 35,
            longDriveChecked: false,
          };
          const right = {
            ...left,
            origin: null,
            source: null,
            departure: null,
            oneWayMinutes: null,
            roundTripMinutes: null,
            oneWayHundredths: null,
            roundTripHundredths: null,
            treatment: 'waived',
            cents: '0',
            lineKey: null,
          };
          const c = await role('crest_web');
          const result = await Promise.all([
            change('travel', left),
            change('travel', right, randomUUID(), c),
          ]);
          assert.deepEqual(result.map((r) => r.state).sort(), ['committed', 'conflict']);
          assert.deepEqual((await view()).choice, result[0].state === 'committed' ? left : right);
          const revised = await save('1', { ...content, workLocation: 'New site' });
          assert.equal((await change('travel', { ...left, revision: 2 })).state, 'conflict');
          const next = {
            ...right,
            revision: 2,
            contentVersion: revised.contentVersion,
            contentHash: revised.contentHash,
          };
          assert.equal((await change('travel', next)).state, 'committed');
          assert.equal((await view()).destination, 'New site');
          assert.deepEqual((await view(1)).choice, draft);
          const ready = await call(web, 'submit_quote_review', [
            ...auth(),
            epoch,
            randomUUID(),
            1,
            familyId,
            revisionId,
            revised.familyVersion,
            revised.revisionVersion,
            revised.contentVersion,
            revised.contentHash,
          ]);
          assert.equal(ready.state, 'committed');
          assert.equal((await change('travel', { ...next, revision: 3 })).state, 'conflict');
          const [row] = await rows(
            'select customer_safe_snapshot,total_cents::text from crest.quote_revisions where id=$1',
            [revisionId],
          );
          assert.equal(row.total_cents, '2500');
          assert.deepEqual(
            row.customer_safe_snapshot,
            prepareQuoteReviewContent({ ...content, workLocation: 'New site' }).customer,
          );
        },
      );
    }),
);
