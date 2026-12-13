import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { withFieldFixture } from '../support/field-record-fixture.mjs';
import { createFieldOperationFixture } from '../support/field-operation-fixture.mjs';
import { outreachPage, outreachChange, outreachQuery } from '../../src/operations/outreach-contract.ts';
import { preferenceChange, emptyPreferences } from '../../src/operations/owner-preferences-contract.ts';
const denied = { code: '42501' };
const url = 'https://example.test/review';
const reason = 'Synthetic customer confirmed the destination';
const change = (jobId, customerVersion, sourceId, revision, action) => ({
  jobId,
  customerVersion,
  sourceId,
  revision,
  action,
  reason,
});
const event = (context, draft, action) => ({
  ...change(context.jobId, context.customerVersion, draft.id, draft.revision, action),
  primaryEventId: null,
  contactReviewed: action === 'launch',
});
const retry = (context, draft = null) => ({
  ...change(
    context.jobId,
    context.customerVersion,
    draft?.id ?? context.review.requestId,
    context.latest,
    'prepare',
  ),
  channel: 'phone',
  purpose: draft?.purpose ?? 'review',
  duplicate: draft ? !!draft.body : context.review.duplicate,
  profileRevision: context.profileRevision,
  contactReviewed: true,
  reviewUrl: draft ? null : url,
  etaAt: null,
});
const observe = (ctx, received, rating) => ({
  ...change(
    ctx.jobId,
    ctx.customerVersion,
    ctx.review.requestId,
    ctx.review.observation?.revision ?? 0,
    'observe',
  ),
  received,
  rating,
});
test('visit handoffs and manual review evidence', { timeout: 360000 }, async (t) =>
  withFieldFixture(async (f) => {
    const { admin, call, web, worker, rows, role, createOwner } = f;
    const { fixture, field, completion } = createFieldOperationFixture({
      client: admin,
      web,
      accepted: createOwner,
    });
    const get = async (p, scope = 'job', target = p.job, after = null, connection = web) => {
      const request = outreachQuery({ scope, target, after });
      const reply = await call(connection, 'read_outreach180', [...p.auth(), scope, target, after]);
      return outreachPage(reply, p.business, request);
    };
    const save = (p, body, operation = randomUUID(), connection = web) =>
      call(connection, 'save_owner_record180', [
        ...p.auth(),
        p.epoch,
        operation,
        'outreach',
        outreachChange(body),
      ]);
    const changeContact = async (p, version, optOut = false) => {
      const body = {
        displayName: 'Synthetic phone contact',
        phone: '+12025550123',
        email: 'fixture@example.test',
        contactPreference: 'Confirm by phone',
        outreachOptOut: optOut,
        notes: null,
        customerSince: null,
        archived: false,
        archiveReason: null,
      };
      const result = await call(web, 'save_customer', [
        ...p.auth(),
        p.epoch,
        randomUUID(),
        1,
        p.customer,
        version,
        body,
      ]);
      assert.equal(result.state, 'committed');
    };
    const finish = async (p, hasContact) => {
      const body = await completion(p);
      if (hasContact)
        body.review = {
          ...body.review,
          expectedCustomerVersion: '2',
          reviewUrl: url,
          contactReviewReason: reason,
        };
      const result = await call(web, 'complete_job', [
        ...p.auth(),
        p.epoch,
        randomUUID(),
        1,
        p.job,
        p.version,
        body,
      ]);
      assert.equal(result.state, 'committed');
    };
    await t.test(
      'original visit, delayed contact, immutable generations, stale checks and opt-out',
      async () => {
        const p = f.owner;
        p.job = f.job;
        const first = await get(p);
        assert.equal(first.items.length, 1);
        assert.equal(first.items[0].purpose, 'appointment');
        assert.equal(first.items[0].suppression, 'no_contact');
        assert.equal(first.items[0].recipient, null);
        assert.equal(first.items[0].body, null);
        await assert.rejects(get(p, 'job', randomUUID()), denied);
        await assert.rejects(get(p, 'customer', p.customer, null, worker), denied);
        await assert.rejects(web.query('SELECT * FROM crest.outreach_drafts'), denied);
        const other = await createOwner();
        await assert.rejects(get(other, 'job', p.job), denied);
        await assert.rejects(get(other, 'customer', p.customer), denied);
        assert.equal((await save(p, retry(first.context, first.items[0]))).state, 'conflict');
        await changeContact(p, first.context.customerVersion);
        const second = await get(p);
        assert.equal(second.context.phone, '+12025550123');
        assert.equal((await save(p, retry(first.context, first.items[0]))).reason, 'subject');
        const body = retry(second.context, second.items[0]),
          id = randomUUID();
        const committed = await save(p, body, id);
        assert.equal(committed.state, 'committed');
        assert.deepEqual(await save(p, body, id), committed);
        assert.equal((await save(p, body)).reason, 'revision');
        const mail = await get(p);
        const [current, original] = mail.items;
        assert.equal(current.eligible, true);
        assert.equal(original.active, false);
        assert.equal(current.recipient.value, second.context.phone);
        assert.match(current.body, /detailing appointment/);
        assert.equal(original.body, null);
        assert.equal(
          (await save(p, { ...retry(mail.context, current), duplicate: false })).state,
          'conflict',
        );
        const opened = event(mail.context, current, 'launch');
        const alternate = await role('crest_web');
        const raced = await Promise.all([web, alternate].map((c) => save(p, opened, randomUUID(), c)));
        assert.deepEqual(raced.map((v) => v.state).sort(), ['committed', 'conflict']);
        let live = await get(p);
        assert.equal(live.items[0].action, 'launch');
        assert.equal((await save(p, event(live.context, live.items[0], 'opened'))).state, 'committed');
        const waiting = await get(p);
        await changeContact(p, waiting.context.customerVersion, true);
        assert.equal((await save(p, event(waiting.context, waiting.items[0], 'launch'))).state, 'conflict');
        live = await get(p);
        assert.equal(live.context.blocked, true);
        assert.equal(live.items[0].eligible, false);
        assert.equal((await save(p, event(live.context, live.items[0], 'launch'))).reason, 'subject');
        assert.equal((await save(p, retry(live.context, live.items[0]))).state, 'conflict');
        assert.equal((await save(p, event(live.context, live.items[0], 'failed'))).state, 'committed');
        const events = await get(p, 'events', current.id);
        assert.deepEqual(
          events.items.map((e) => e.action),
          ['failed', 'opened', 'launch'],
        );
        await assert.rejects(get(other, 'events', current.id), denied);
        assert.deepEqual((await get(p, 'customer', p.customer)).items, (await get(p)).items);
      },
    );
    await t.test(
      'en route captures one current template, updated ETA is deliberate, arrival blocks a stale request',
      async () => {
        const p = await fixture({ contact: true });
        const preferences = {
          ...emptyPreferences,
          arrivalTemplate: 'Heading over. {eta}',
          bookingTemplate: 'This is Crest. {appointment}',
        };
        const update = preferenceChange({
          action: 'update',
          revision: 0,
          businessVersion: '1',
          timezone: 'UTC',
          preferences,
          reason,
        });
        assert.equal(
          (
            await call(web, 'save_owner_record180', [
              ...p.auth(),
              p.epoch,
              randomUUID(),
              'preferences',
              update,
            ])
          ).state,
          'committed',
        );
        const prep = await field(p, 'depart');
        assert.equal(prep.state, 'committed');
        const page = await get(p);
        assert.equal(page.items.length, 2);
        const [eta, booking] = page.items;
        assert.equal(eta.profileRevision, 1);
        assert.equal(eta.etaAt, null);
        assert(!booking.body.includes('This is Crest'));
        assert.match(eta.body, /^Heading over\. I'll update you/);
        assert(eta.eligible);
        assert(!booking.active);
        const replacement = {
          ...retry(page.context, eta),
          etaAt: new Date(Date.now() + 600000).toISOString(),
        };
        assert.equal((await save(p, replacement)).state, 'committed');
        const updated = await get(p);
        assert.match(updated.items[0].body, /Estimated arrival around/);
        assert.equal(updated.items[1].eligible, false);
        assert.equal((await save(p, event(page.context, eta, 'launch'))).reason, 'subject');
        await field(p, 'arrive');
        assert.equal((await save(p, event(updated.context, updated.items[0], 'launch'))).state, 'conflict');
        await finish(p, true);
        const done = (await get(p)).context;
        const { original } = done.review;
        assert(original.eligible);
        const launch = {
          ...change(p.job, done.customerVersion, original.messageId, 0, 'launch'),
          primaryEventId: original.eventId,
          contactReviewed: true,
        };
        assert.equal((await save(p, launch)).state, 'committed');
        assert.equal((await get(p, 'launches', original.messageId)).items.length, 1);
        const after = (await get(p)).context;
        assert.equal(after.review.original.kind, 'prepared');
        assert.equal(after.review.original.opens, 1);
        const confirmed = await call(web, 'record_review_message_outcome', [
          ...p.auth(),
          p.epoch,
          randomUUID(),
          1,
          p.job,
          original.messageId,
          original.eventId,
          { kind: 'owner_confirmed_sent', reason: null },
        ]);
        assert.equal(confirmed.state, 'committed');
        assert.equal((await save(p, { ...launch, revision: 1 })).state, 'conflict');
        const sent = (await get(p)).context;
        assert.equal(sent.review.original.kind, 'owner_confirmed_sent');
        assert.equal(sent.review.duplicate, true);
        assert.equal((await save(p, { ...retry(sent), duplicate: false })).state, 'conflict');
        assert.equal((await save(p, retry(sent))).state, 'committed');
        assert.equal(
          (
            await rows('SELECT id FROM crest.review_requests WHERE business_id=$1 AND job_id=$2', [
              p.business,
              p.job,
            ])
          ).length,
          1,
        );
      },
    );
    await t.test(
      'pending review can resume once with a fixed contact and link, manual rating corrections keep earlier versions',
      async () => {
        const p = await fixture();
        await field(p, 'direct_arrive');
        await finish(p, false);
        const waiting = (await get(p)).context;
        assert.equal(waiting.review.original, null);
        assert.equal(waiting.review.state, 'pending');
        assert.equal(waiting.review.duplicate, false);
        await changeContact(p, waiting.customerVersion);
        const context = (await get(p)).context;
        const ask = retry(context);
        assert.throws(() => outreachChange({ ...ask, reviewUrl: 'http://example.test/r' }));
        assert.throws(() => outreachChange({ ...ask, contactReviewed: false }));
        assert.equal((await save(p, ask)).state, 'committed');
        let active = await get(p);
        assert.equal(active.context.review.requestId, waiting.review.requestId);
        assert(active.context.review.duplicate);
        assert(active.items[0].body.includes(url));
        const sent = event(active.context, active.items[0], 'owner_confirmed_sent');
        assert.equal((await save(p, sent)).state, 'committed');
        assert.equal((await save(p, { ...sent, revision: 1 })).state, 'conflict');
        active = await get(p);
        assert.equal(active.context.review.observation, null);
        assert.equal(active.items[0].action, 'owner_confirmed_sent');
        const first = observe(active.context, true, 4);
        assert.throws(() => outreachChange({ ...first, rating: 6 }));
        assert.equal((await save(p, first)).state, 'committed');
        assert.equal((await save(p, first)).state, 'conflict');
        for (let i = 1; i < 8; i++) {
          const ctx = (await get(p)).context;
          assert.equal((await save(p, observe(ctx, i < 7, i < 7 ? 1 + (i % 5) : null))).state, 'committed');
        }
        const history = await get(p, 'observations');
        assert.equal(history.items.length, 6);
        assert(history.more);
        assert.equal(history.items[0].received, false);
        const previous = await get(p, 'observations', p.job, history.items.at(-1).id);
        assert.deepEqual(
          previous.items.map((o) => o.revision),
          [2, 1],
        );
        assert.equal(previous.items[1].rating, 4);
        assert(!previous.more);
      },
    );
  }),
);
