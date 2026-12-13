import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { confirmedBookingRequest } from '../fixtures/confirmed-booking.ts';
import { withFieldFixture } from '../support/field-record-fixture.mjs';
import { committed } from '../support/invoice-outstanding-fixture.mjs';
import { liveBoard, liveAfter } from '../../src/operations/live-field.ts';
import { parseActivityReport } from '../../src/reports/owner-activity.ts';

test(
  'the owner can find active work and vehicles from earlier appointments',
  { timeout: 240000 },
  async (t) =>
    withFieldFixture(async (f) => {
      const { web, job, call, rows } = f;
      const finance = await f.role('crest_finance_preview');
      const query = async (owner, after = null, connection = web) => {
        const cursor = liveAfter({ after });
        const data = await call(connection, 'read_owner_live180', [
          ...owner.auth(),
          cursor?.priority ?? null,
          cursor?.started ?? null,
          cursor?.id ?? null,
        ]);
        return liveBoard(data, owner.business, cursor);
      };
      const today = async (owner, metric = null, previous = null) => {
        const params = [
          previous?.fromOn ?? null,
          previous?.throughOn ?? null,
          metric,
          null,
          null,
          0,
          previous?.snapshot ?? null,
        ];
        const data = await call(finance, 'read_owner_activity177', [...owner.auth(), ...params, false]);
        return parseActivityReport(
          data,
          owner.business,
          previous
            ? {
                fromOn: previous.fromOn,
                throughOn: previous.throughOn,
                metric,
                dimension: null,
                group: null,
                offset: 0,
                snapshot: previous.snapshot,
              }
            : 'today',
        );
      };
      const mutate = (owner) => [...owner.auth(), owner.epoch, randomUUID()];
      await t.test('in-progress and pause across all appointment dates', async () => {
        assert.deepEqual((await query(f.owner)).items, []);
        await committed(web, 'change_field_session', [
          ...mutate(f.owner),
          1,
          job,
          '1',
          { action: 'direct_arrive', reason: 'Synthetic arrival' },
        ]);
        const connected = await query(f.owner);
        assert.equal(connected.items[0].status, 'in_progress');
        const { priority, started, id } = connected.items[0];
        assert.equal(id, job);
        assert.deepEqual((await query(f.owner, { priority, started, id })).items, []);
        await committed(web, 'change_field_session', [
          ...mutate(f.owner),
          1,
          job,
          '2',
          { action: 'pause', reason: 'Synthetic interruption' },
        ]);
        const paused = await query(f.owner);
        assert.equal(paused.items[0].status, 'paused');
        const report = await today(f.owner);
        assert.equal(report.totals.activeWork, '1');
        const records = await today(f.owner, 'activeWork', report);
        assert.equal(records.rows[0].details.job, job);
        assert.equal(records.rows[0].details.status, 'paused');
        await assert.rejects(query(f.owner, null, finance), { code: '42501' });
        assert.throws(() =>
          liveBoard({ ...paused, items: paused.items.concat(paused.items) }, f.business, null),
        );
        assert.throws(() =>
          liveBoard({ ...paused, items: [{ ...paused.items[0], customerId: null }] }, f.business, null),
        );
        assert.throws(() => liveAfter({ after: { priority: 8, id, started } }));
      });
      await t.test('a cancellation elevates a drop-off until the owner records release', async () => {
        const p = await f.createOwner();
        assert.deepEqual((await query(p)).items, []);
        const booking = confirmedBookingRequest(p);
        booking.payload.fulfillmentMode = 'dropoff';
        await committed(web, 'book_job', [
          ...p.auth(),
          p.epoch,
          booking.operationId,
          1,
          booking.jobId,
          booking.expectedModeSequence,
          booking.payload,
        ]);
        const [booked] = await rows(
          'SELECT j.mode_version_id,v.id FROM crest.jobs j JOIN crest.job_vehicles v ON (v.business_id,v.job_id)=(j.business_id,j.id) WHERE j.business_id=$1 AND j.id=$2 AND v.vehicle_id=$3',
          [p.business, booking.jobId, p.vehicle],
        );
        const policy = randomUUID(),
          claim = randomUUID();
        await committed(web, 'save_dropoff_policy', [
          ...p.auth(),
          p.epoch,
          policy,
          booked.mode_version_id,
          { acknowledgementText: null, conditionPhotoRequired: false },
        ]);
        const save = (version, effectiveAt) =>
          committed(web, 'save_dropoff_handoff', [
            ...mutate(p),
            1,
            booked.id,
            claim,
            version,
            {
              authorizationConfigId: policy,
              effectiveAt,
              person: { schemaVersion: 1, displayName: 'Synthetic handing-over customer' },
              location: {
                schemaVersion: 1,
                kind: 'manual',
                locationText: 'Synthetic Crest bay',
                instructions: null,
              },
              notes: null,
              missingPhotoReason: 'Synthetic camera unavailable',
              acknowledgementConfirmed: null,
            },
          ]);
        await save(0, '2026-11-03T09:45:00.123456Z');
        const pending = await query(p);
        assert.equal(pending.items[0].status, 'held');
        assert.equal(pending.items[0].id, claim);
        await committed(web, 'cancel_scheduled_job', [
          ...mutate(p),
          1,
          booking.jobId,
          1,
          {
            reason: 'Synthetic cancellation after intake',
            customerCommunication: {
              state: 'not_sent',
              channel: null,
              effectiveAt: null,
              evidenceNote: null,
            },
          },
        ]);
        const required = await query(p);
        assert.equal(required.items[0].status, 'return_required');
        assert.equal(required.items[0].priority, 0);
        const report = await today(p);
        assert.equal(report.totals.inCustody, '1');
        assert.equal(report.totals.awaitingHandoff, '1');
        const action = await today(p, 'awaitingHandoff', report);
        assert.equal(action.rows[0].id, claim);
        await save(1, '2026-11-03T11:15:00.654321Z');
        assert.deepEqual((await query(p)).items, []);
        assert.equal((await today(p)).totals.inCustody, undefined);
      });
      await t.test('unposted bills are traceable without exposing notes', async () => {
        const o = f.owner,
          bill = randomUUID();
        await rows(
          "INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin) SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1",
          [o.business, o.actor],
        );
        await committed(finance, 'save_fictional_supplier_bill_draft', [
          ...mutate(o),
          bill,
          '0',
          {
            incurredOn: '2026-11-01',
            dueOn: '2026-11-10',
            unknownDueReason: null,
            vendor: 'Synthetic supplier',
            unknownVendorReason: null,
            documentReference: 'SYN-BILL-1',
            grossCents: '1299',
            purchaseTaxCents: '0',
            purpose: 'Private expense explanation',
            missingReceiptReason: 'Original pending',
            splits: [{ category: 'supplies', grossCents: '1299' }],
            changeReason: null,
          },
        ]);
        const report = await today(o);
        assert.equal(report.totals.unpostedBills, '1');
        const details = await today(o, 'unpostedBills', report);
        assert.equal(details.rows[0].id, bill);
        assert(!JSON.stringify(details).includes('Private expense explanation'));
        for (const source of ['legacy_contact_batches', 'service_photo_revisions', 'custody_events'])
          await assert.rejects(finance.query('SELECT * FROM crest.' + source), { code: '42501' });
      });
    }),
);
