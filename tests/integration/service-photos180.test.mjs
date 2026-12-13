import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { photoAlbum, photoAttention } from '../../src/operations/service-photo-contract.ts';
import { parseLeadHistoryPage } from '../../src/customer/lead-history-contract.ts';
import { withFieldFixture } from '../support/field-record-fixture.mjs';

const digest = 'e'.repeat(64);
const metadata = {
  detected_type: 'image/png',
  byte_size: 901,
  sha256: digest,
  validation_version: 'crest-image-v1-sharp-0.35.5',
  width: 64,
  height: 32,
  display_width: null,
  display_height: null,
  bit_depth: null,
  preview_sha256: '7'.repeat(64),
  preview_byte_size: 257,
  preview_width: 64,
  preview_height: 32,
};
const denied = { code: '42501' };
const state = (result, expected) => {
  assert.equal(result.state, expected);
  return result.receipt?.result;
};

test(
  'lead, quote and service photos retain provenance through linking, reassignment, failure and archive',
  { timeout: 360000 },
  async (t) => {
    await withFieldFixture(
      async ({
        rows,
        web,
        worker,
        auth,
        business,
        epoch,
        owner,
        job,
        vehicle,
        change,
        role,
        call,
        createOwner,
      }) => {
        await t.test(
          'a converted and accepted lead opens with its exact source events across page boundaries',
          async () => {
            const read = async (afterVersion, pageSize) => {
              const request = { leadId: owner.leadId, afterVersion, pageSize };
              const page = await call(web, 'read_lead_history', [
                ...auth(),
                owner.leadId,
                afterVersion,
                pageSize,
              ]);
              return parseLeadHistoryPage(page, business, request);
            };
            const all = await read('0', 20);
            assert.deepEqual(
              all.history.map((e) => e.after.state),
              ['new', 'quote_sent', 'quote_sent', 'won'],
            );
            assert.equal(all.history[1].commercial.quote_send_id !== null, true);
            assert.equal(all.history[3].commercial.acceptance_id !== null, true);
            for (let start = 0; start < 4; start += 2)
              assert.deepEqual((await read(String(start), 2)).history, all.history.slice(start, start + 2));
            for (const key of [
              'business_id',
              'created_by',
              'operation_id',
              'lead_id',
              'lead_version',
              'from_state',
              'to_state',
              'quote_send_id',
              'acceptance_id',
            ]) {
              const wrong = structuredClone(all);
              wrong.history[3].commercial[key] = key === 'acceptance_id' ? null : randomUUID();
              assert.throws(() =>
                parseLeadHistoryPage(wrong, business, {
                  leadId: owner.leadId,
                  afterVersion: '0',
                  pageSize: 20,
                }),
              );
            }
            const absent = structuredClone(all);
            delete absent.history[1].commercial;
            assert.throws(() =>
              parseLeadHistoryPage(absent, business, {
                leadId: owner.leadId,
                afterVersion: '0',
                pageSize: 20,
              }),
            );
          },
        );
        const subject = {
          leadId: owner.leadId,
          familyId: owner.familyId,
          jobId: null,
          jobVehicleId: null,
          jobWide: false,
        };
        const attribution = { subject, category: 'condition', caption: 'Check right side panel' };
        const before = {
          ...attribution,
          category: 'before',
          subject: { ...subject, jobId: job, jobVehicleId: vehicle },
        };
        const wide = { ...before, subject: { ...before.subject, jobVehicleId: null, jobWide: true } };
        const start = (links = attribution) => ({
          action: 'reserve',
          photoId: randomUUID(),
          revision: 0,
          reason: null,
          detail: {
            ...links,
            contentType: 'image/png',
            byteSize: 901,
            sha256: digest,
            capturedAt: '2026-08-04T13:27:11.000Z',
          },
        });
        const page = async (scope, target, after = null) => {
          const request = { scope, target, after };
          return photoAlbum(
            await call(web, 'read_service_photos180', [...auth(), request]),
            request,
            business,
          );
        };
        const count = async (id) =>
          photoAttention(await call(web, 'service_photo_attention180', [...auth(), id]), business, id);
        const save = (body, op) => change('photo', body, op);
        const lease = (id, upload, c = web) =>
          call(c, 'service_photo_access180', [...auth(), epoch, id, upload]);
        const publish = (id, dispatchId, original = metadata) => ({
          action: 'publish',
          photoId: id,
          revision: 1,
          reason: null,
          detail: { dispatchId, metadata: original },
        });
        const attest = (body, c = worker) =>
          call(c, 'attest_service_photo180', [...auth(), epoch, body.detail.dispatchId, body]);
        const request = start(),
          { photoId } = request,
          operation = randomUUID();
        const modify = (
          action,
          revision,
          detail = {},
          reason = 'Owner correction after reviewing the original',
        ) => ({ photoId, action, revision, detail, reason });
        let dispatch;
        await t.test(
          'only one reservation, no unverifiable original and exact scope checks on every role',
          async () => {
            for (const table of [
              'service_photo_attempts',
              'service_photo_revisions',
              'service_photo_originals',
            ]) {
              for (const connection of [web, worker])
                await assert.rejects(connection.query('SELECT * FROM crest.' + table), denied);
            }
            const receipt = await save(request, operation);
            dispatch = state(receipt, 'committed').reservation.dispatch_id;
            assert.deepEqual(await save(request, operation), receipt);
            assert.equal(
              (await save({ ...request, detail: { ...request.detail, caption: 'replacement' } }, operation))
                .reason,
              'operation',
            );
            assert.equal((await save(request)).reason, 'revision');
            assert.deepEqual(
              (await page('attention', null)).entries.map((row) => row.photoId),
              [photoId],
            );
            await assert.rejects(lease(photoId, false), denied);
            assert.equal((await lease(photoId, true, worker)).dispatchId, dispatch);
            const valid = publish(photoId, dispatch);
            await assert.rejects(attest(valid, web), denied);
            await assert.rejects(change('photo_worker', valid), denied);
            await assert.rejects(save(valid), { code: '22023' });
            assert.equal((await attest(publish(photoId, randomUUID()))).reason, 'expired');
            await assert.rejects(
              attest(publish(photoId, dispatch, { ...metadata, sha256: '9'.repeat(64) })),
              { code: '23503' },
            );
            await assert.rejects(attest(publish(photoId, dispatch, { ...metadata, width: 60000001 })), {
              code: '23514',
            });
            const result = await attest(valid);
            state(result, 'committed');
            assert.deepEqual(await attest(valid), result);
            await assert.rejects(lease(photoId, true), denied);
            assert.equal((await lease(photoId, false)).sha256, digest);
            await assert.rejects(
              call(web, 'service_photo_access180', [...auth(), randomUUID(), photoId, false]),
            );
            assert.equal((await page('attention', null)).entries.length, 0);
            for (const [scope, id] of [
              ['lead', owner.leadId],
              ['quote', owner.familyId],
              ['related', job],
              ['customer', owner.customer],
            ]) {
              const records = await page(scope, id);
              assert.equal(records.entries[0].version.state, 'available');
              assert.equal(records.entries[0].version.subject.jobId, null);
              assert.equal(records.entries[0].sha256, digest);
              assert.equal(JSON.stringify(records).includes(dispatch), false);
            }
            assert.equal((await page('vehicle', owner.vehicle)).entries.length, 0);
          },
        );
        await t.test(
          'wrong tenant, detached source and ambiguous job-wide attribution leave no claims',
          async () => {
            const foreign = await createOwner();
            const beforeCount = await rows(
              'SELECT count(*) FROM crest_private.operations WHERE business_id=$1',
              [business],
            );
            for (const patch of [
              { leadId: null },
              { jobVehicleId: randomUUID() },
              { familyId: foreign.familyId },
              { jobId: randomUUID() },
            ]) {
              const result = await save(
                modify('edit', 2, { ...before, subject: { ...before.subject, ...patch } }),
              );
              assert.equal(result.reason, 'subject');
            }
            await assert.rejects(
              save(modify('edit', 2, { ...before, subject: { ...before.subject, jobWide: true } })),
              { code: '22023' },
            );
            await assert.rejects(save(modify('archive', 2, {}, null)), { code: '22023' });
            assert.deepEqual(
              await rows('SELECT count(*) FROM crest_private.operations WHERE business_id=$1', [business]),
              beforeCount,
            );
            const hidden = await call(web, 'read_service_photos180', [
              ...foreign.auth(),
              { scope: 'photo', target: photoId, after: null },
            ]);
            assert.deepEqual(hidden.entries, []);
          },
        );
        await t.test(
          'photo identity survives concurrent job edits and lost replies; versioned history never rewrites a job',
          async () => {
            const edit = modify('edit', 2, before),
              other = await role('crest_web');
            const attempts = await Promise.all([
              change('photo', edit),
              change('photo', edit, randomUUID(), other),
            ]);
            assert.deepEqual(attempts.map((row) => row.state).sort(), ['committed', 'conflict']);
            const record = (await page('job', job)).entries[0];
            assert.deepEqual(record.version.subject, before.subject);
            assert.equal(record.version.vehicleId, owner.vehicle);
            assert.equal((await page('vehicle', owner.vehicle)).entries.length, 1);
            assert.equal((await page('related', job)).entries.length, 0);
            state(await save(modify('edit', 3, wide)), 'committed');
            assert.equal((await page('vehicle', owner.vehicle)).entries.length, 0);
            assert.equal((await page('job', job)).entries[0].version.subject.jobWide, true);
            const access = modify('access', 4, { sha256: digest, byteSize: 901 }, null);
            state(await save(access), 'committed');
            state(await save(modify('archive', 4)), 'committed');
            await assert.rejects(lease(photoId, false), denied);
            assert.equal((await save({ ...access, revision: 5 })).reason, 'revision');
            state(await save(modify('restore', 5)), 'committed');
            const history = await page('history', photoId);
            assert.deepEqual(
              history.entries.map((row) => row.action),
              ['restore', 'archive', 'edit', 'edit', 'publish', 'reserve'],
            );
            assert.deepEqual(history.entries[3].subject, before.subject);
            for (const row of history.entries) {
              assert.equal(row.subject.leadId, owner.leadId);
              assert.equal(row.subject.familyId, owner.familyId);
            }
            assert.deepEqual(
              (await page('history', photoId, history.entries[2].id)).entries,
              history.entries.slice(3),
            );
            assert.equal(
              (
                await rows('SELECT count(*)::int n FROM crest.service_photo_originals WHERE photo_id=$1', [
                  photoId,
                ])
              )[0].n,
              1,
            );
            const actions = await rows(
              "SELECT a.delta->'after' AS evidence,o.result->'result' AS receipt FROM crest_private.operations o JOIN crest_private.audit_events a USING(business_id,operation_id,actor_id) WHERE o.business_id=$1 AND o.command_type IN ('field.photo','field.photo_worker')",
              [business],
            );
            assert.equal(actions.length, 7);
            assert(actions.every((x) => JSON.stringify(x.evidence) === JSON.stringify(x.receipt)));
          },
        );
        await t.test(
          'a failed or quarantined attempt is visible and cannot be published or restored',
          async () => {
            for (const [action, reason, final] of [
              ['quarantine', 'unsafe_content', 'quarantined'],
              ['fail', 'upload_mismatch', 'failed'],
            ]) {
              const item = start(before),
                id = item.photoId;
              const dispatchId = state(await save(item), 'committed').reservation.dispatch_id;
              state(
                await attest({ action, photoId: id, revision: 1, reason, detail: { dispatchId } }),
                'committed',
              );
              assert.equal((await page('attention', null)).entries[0].version.state, final);
              assert.equal((await attest(publish(id, dispatchId))).reason, 'operation');
              await assert.rejects(lease(id, false), denied);
              state(await save({ ...modify('archive', 2), photoId: id }), 'committed');
              assert.equal((await save({ ...modify('restore', 3), photoId: id })).reason, 'revision');
            }
            assert.equal((await page('attention', null)).entries.length, 0);
          },
        );
        await t.test(
          'counts pending work across page boundaries and retains the original converted lead for quote-only photos',
          async () => {
            const quoteOnly = start({ ...attribution, subject: { ...subject, leadId: null } });
            state(await save(quoteOnly), 'committed');
            const current = await page('customer', owner.customer);
            assert.equal(current.entries[0].photoId, quoteOnly.photoId);
            assert.equal(current.entries[0].customerId, owner.customer);
            const ids = new Set();
            for (let i = 0; i < 27; i++) {
              const row = start(i % 2 ? before : wide);
              state(await save(row), 'committed');
              ids.add(row.photoId);
            }
            assert.equal((await count(null)).pending, 28);
            assert.equal((await count(job)).pending, 27);
            await assert.rejects(count(randomUUID()), denied);
            const first = await page('attention', null);
            assert.equal(first.entries.length, 24);
            assert.equal(first.more, true);
            const tail = await page('attention', null, first.entries.at(-1).photoId);
            assert.equal(tail.more, false);
            assert.deepEqual(
              new Set([...first.entries, ...tail.entries].map((x) => x.photoId)),
              new Set([...ids, quoteOnly.photoId]),
            );
            const copy = structuredClone(first);
            copy.entries[0].version.subject.jobWide = !copy.entries[0].version.subject.jobWide;
            assert.throws(() => photoAlbum(copy, copy.request, business));
            assert.throws(() => photoAlbum({ ...first, dispatchId: randomUUID() }, first.request, business));
            assert.throws(() => photoAlbum(first, first.request, randomUUID()));
          },
        );
        await t.test(
          'a committed reservation or explicit retirement permanently resolves the same interrupted action',
          async () => {
            const recovered = await change('retire', {}, operation);
            assert.equal(state(recovered, 'committed').reservation.id, photoId);
            const unused = randomUUID();
            state(await change('retire', {}, unused), 'committed');
            assert.equal((await save(start(), unused)).reason, 'operation');
            await assert.rejects(
              call(web, 'save_owner_record180', [...auth(), randomUUID(), randomUUID(), 'photo', start()]),
            );
          },
        );
      },
    );
  },
);
