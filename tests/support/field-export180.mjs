import { createConfirmedBookingFixture } from './confirmed-booking-fixture.mjs';
import { createFieldOperationFixture } from './field-operation-fixture.mjs';
import { confirmedBookingRequest } from '../fixtures/confirmed-booking.ts';
import { outreachPage, outreachChange } from '../../src/operations/outreach-contract.ts';
import { quoteTravelDraft } from './field-travel180.mjs';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createHash, randomUUID } from 'node:crypto';
import {
  ownerProfile,
  preferenceChange,
  emptyPreferences,
} from '../../src/operations/owner-preferences-contract.ts';

export async function fieldRecords({ admin, web, owner, sandbox, target }) {
  const dispatch = await sandbox.connect(target);
  await dispatch.query('SET ROLE crest_custody_photo_dispatch');
  const call = async (c, name, args) =>
    (
      await c.query(
        'SELECT crest_commands.' + name + '(' + args.map((_, i) => '$' + (i + 1)).join(',') + ') AS result',
        args,
      )
    ).rows[0].result;
  const save = async (topic, body) => {
    const result = await call(web, 'save_owner_record180', [
      ...owner.auth(),
      owner.epoch,
      randomUUID(),
      topic,
      body,
    ]);
    assert.equal(result.state, 'committed');
    return result.receipt.result;
  };
  const setup = ownerProfile(
    await call(web, 'read_owner_preferences180', [...owner.auth(), null]),
    owner.business,
    null,
  );
  await save(
    'preferences',
    preferenceChange({
      action: 'update',
      revision: 0,
      businessVersion: setup.businessVersion,
      preferences: {
        ...emptyPreferences,
        displayName: 'Synthetic export garage',
        reviewUrl: 'https://example.com/review',
      },
      timezone: setup.timezone,
      reason: 'Review handoff information',
    }),
  );
  {
    const { draft } = await quoteTravelDraft({ owner, auth: owner.auth, web, epoch: owner.epoch, call });
    await save('travel', draft);
    const make = createConfirmedBookingFixture({ client: admin, web });
    const p = await make(owner);
    const q = confirmedBookingRequest(p);
    q.expectedModeSequence = (
      await admin.query(
        'SELECT coalesce(max(sequence),0)::text AS n FROM crest.fulfillment_mode_versions WHERE business_id=$1',
        [owner.business],
      )
    ).rows[0].n;
    for (const field of ['start_at', 'end_at', 'local_start', 'local_end']) {
      q.payload.appointment[field] = q.payload.appointment[field].replace('2026-11-03', '2026-11-18');
    }
    const booked = await call(web, 'book_job', [
      ...p.auth(),
      p.epoch,
      q.operationId,
      1,
      q.jobId,
      q.expectedModeSequence,
      q.payload,
    ]);
    assert.equal(booked.state, 'committed', JSON.stringify(booked));
    p.job = q.jobId;
    p.version = '1';
    const { field, completion } = createFieldOperationFixture({ client: admin, web, accepted: make });
    await field(p, 'direct_arrive');
    const result = await call(web, 'complete_job', [
      ...p.auth(),
      p.epoch,
      randomUUID(),
      1,
      p.job,
      p.version,
      await completion(p),
    ]);
    assert.equal(result.state, 'committed');
    const get = async () => {
      const page = await call(web, 'read_outreach180', [...p.auth(), 'job', p.job, null]);
      return outreachPage(page, p.business, { scope: 'job', target: p.job, after: null });
    };
    const waiting = await get();
    const updated = await call(web, 'save_customer', [
      ...p.auth(),
      p.epoch,
      randomUUID(),
      1,
      p.customer,
      waiting.context.customerVersion,
      {
        displayName: 'Synthetic field contact',
        phone: '+12025550123',
        email: null,
        contactPreference: 'Confirm by phone',
        outreachOptOut: false,
        notes: null,
        customerSince: null,
        archived: false,
        archiveReason: null,
      },
    ]);
    assert.equal(updated.state, 'committed');
    const { context } = await get();
    const reason = 'Fictional owner checked this record';
    const common = { jobId: p.job, customerVersion: context.customerVersion, reason };
    await save(
      'outreach',
      outreachChange({
        ...common,
        action: 'prepare',
        revision: context.latest,
        sourceId: context.review.requestId,
        channel: 'phone',
        purpose: 'review',
        duplicate: context.review.duplicate,
        profileRevision: context.profileRevision,
        contactReviewed: true,
        reviewUrl: 'https://example.com/review',
        etaAt: null,
      }),
    );
    const first = (await get()).items[0];
    await save(
      'outreach',
      outreachChange({
        ...common,
        action: 'owner_confirmed_sent',
        revision: first.revision,
        sourceId: first.id,
        primaryEventId: null,
        contactReviewed: false,
      }),
    );
    await save(
      'outreach',
      outreachChange({
        ...common,
        action: 'observe',
        revision: 0,
        sourceId: context.review.requestId,
        received: true,
        rating: 4,
      }),
    );
  }
  const hash = (data) => createHash('sha256').update(data).digest('hex');
  const bytes = await sharp({ create: { width: 64, height: 32, channels: 3, background: '#ecd9c4' } })
    .png()
    .toBuffer();
  const preview = await sharp(bytes).jpeg().toBuffer();
  const reserve = async () => {
    const photoId = randomUUID();
    const held = await save('photo', {
      photoId,
      revision: 0,
      action: 'reserve',
      reason: null,
      detail: {
        subject: { leadId: null, familyId: owner.familyId, jobId: null, jobVehicleId: null, jobWide: false },
        category: 'condition',
        caption: 'Before work',
        contentType: 'image/png',
        byteSize: bytes.length,
        sha256: hash(bytes),
        capturedAt: null,
      },
    });
    return { photoId, dispatchId: held.reservation.dispatch_id };
  };
  const archived = await reserve(),
    pending = await reserve();
  const metadata = {
    detected_type: 'image/png',
    byte_size: bytes.length,
    sha256: hash(bytes),
    validation_version: 'crest-image-v1-sharp-0.35.5',
    width: 64,
    height: 32,
    display_width: null,
    display_height: null,
    bit_depth: null,
    preview_sha256: hash(preview),
    preview_byte_size: preview.length,
    preview_width: 64,
    preview_height: 32,
  };
  const result = await call(dispatch, 'attest_service_photo180', [
    ...owner.auth(),
    owner.epoch,
    archived.dispatchId,
    {
      photoId: archived.photoId,
      revision: 1,
      action: 'publish',
      detail: { dispatchId: archived.dispatchId, metadata },
      reason: null,
    },
  ]);
  assert.equal(result.state, 'committed');
  await save('photo', {
    photoId: archived.photoId,
    revision: 2,
    action: 'access',
    detail: { sha256: hash(bytes), byteSize: bytes.length },
    reason: null,
  });
  await save('photo', {
    photoId: archived.photoId,
    revision: 2,
    action: 'archive',
    detail: {},
    reason: 'Keep the first inspection in history',
  });
  const read = async (photoId) =>
    (
      await admin.query(
        "SELECT crest_private.current_source_export_original_v2($1,'service_photo',$2) AS v",
        [owner.business, photoId],
      )
    ).rows[0].v;
  const file = await read(archived.photoId);
  assert.equal(file.file.kind, 'service_photo');
  assert.equal(file.file.objectId, archived.dispatchId);
  assert.deepEqual(file.object, {
    domain: 'condition_photo',
    key: 'originals/' + owner.business + '/' + archived.dispatchId,
  });
  await assert.rejects(read(pending.photoId), { code: '42501' });
  return { archived, pending, bytes, preview, key: file.object.key };
}
