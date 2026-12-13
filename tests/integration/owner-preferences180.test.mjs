import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { withFieldFixture } from '../support/field-record-fixture.mjs';
import { createFieldOperationFixture } from '../support/field-operation-fixture.mjs';
import { ownerProfile, preferenceChange } from '../../src/operations/owner-preferences-contract.ts';
import { fieldCommand } from '../../src/operations/owner-record-contract.ts';
const sample = {
  displayName: 'Sample owner',
  phone: null,
  email: 'info@example.test',
  address: null,
  website: null,
  reviewUrl: 'https://example.test/crest?ref=123',
  reviewTemplate: 'Thank you. Please review your visit {review_url}',
  arrivalTemplate: 'En route now. {eta}',
  bookingTemplate: 'Crest Detailing. {appointment}',
  methods: ['Cash', 'Check'],
  discounts: [{ label: 'Repeat customer', kind: 'percent', amount: '5.5', active: true }],
};
const denied = { code: '42501' };
test('versioned business setup and saved templates', { timeout: 360000 }, async (t) =>
  withFieldFixture(async (f) => {
    const { web, admin, rows, auth, owner, business, epoch, worker, call, role, createOwner } = f;
    const view = (user = f, version = null, connection = web) =>
      call(connection, 'read_owner_preferences180', [...user.auth(), version]).then((raw) =>
        ownerProfile(raw, user.business, version),
      );
    const initial = await view();
    const edit = (page, preferences = sample) =>
      preferenceChange({
        action: 'update',
        revision: page.version?.revision ?? 0,
        businessVersion: page.businessVersion,
        preferences,
        timezone: page.timezone,
        reason: 'Review business settings',
      });
    const save = (user, body, id = randomUUID(), connection = web) =>
      call(connection, 'save_owner_record180', [...user.auth(), user.epoch, id, 'preferences', body]);
    await t.test(
      'an unused business can initialize the clock, an operational business cannot change it',
      async () => {
        assert.equal(initial.version, null);
        assert.equal(initial.zoneEditable, false);
        const actor = owner.actor,
          sl = rows;
        await rows('BEGIN');
        const tenant = (
          await sl(
            "INSERT INTO crest.businesses(legal_name,timezone,created_by,updated_by,origin) VALUES('Synthetic clock','UTC',$1,$1,'manual') RETURNING id",
            [actor],
          )
        )[0].id;
        await sl(
          "INSERT INTO crest.memberships(business_id,actor_id,role,created_by,updated_by,origin) VALUES($1,$2,'owner',$2,$2,'manual')",
          [tenant, actor],
        );
        const authority = (
          await sl(
            "INSERT INTO crest_private.business_recovery_authorities(business_id,writes_enabled,created_by,updated_by,origin) VALUES($1,true,$2,$2,'manual') RETURNING active_epoch AS value",
            [tenant, actor],
          )
        )[0].value;
        await rows('COMMIT');
        const vacant = { business: tenant, epoch: authority, auth: () => [...auth().slice(0, 7), tenant] };
        const before = await view(vacant);
        assert.equal(before.zoneEditable, true);
        assert.equal((await save(vacant, { ...edit(before), timezone: 'Made/Up' })).reason, 'subject');
        assert.equal(
          (await save(vacant, { ...edit(before), timezone: 'America/Indianapolis' })).state,
          'committed',
        );
        const after = await view(vacant);
        assert.equal(after.timezone, 'America/Indianapolis');
        assert.equal(after.businessVersion, '2');
        assert.equal(after.version.revision, 1);
        const history = await rows(
          "SELECT payload#>>'{before,timezone}' as prior,payload#>>'{after,timezone}' as next FROM crest_private.identity_events WHERE entity_kind='businesses' AND operation_id=$1",
          [after.version.operationId],
        );
        assert.deepEqual(history, [{ prior: 'UTC', next: 'America/Indianapolis' }]);
        assert.equal(
          (await save(f, { ...edit(initial), timezone: 'America/Indianapolis' })).reason,
          'revision',
        );
        const unchanged = await view();
        assert(unchanged.recentMs <= initial.recentMs && unchanged.recentMs > 0);
        assert.deepEqual({ ...unchanged, recentMs: initial.recentMs }, initial);
        await assert.rejects(view(f, null, worker), denied);
        await assert.rejects(web.query('SELECT * FROM crest.owner_preferences'), denied);
        await assert.rejects(web.query("UPDATE crest.businesses SET timezone='UTC'"), denied);
      },
    );
    await t.test(
      'user and database boundaries reject invalid or unsafe settings before retaining a change',
      async () => {
        for (const fields of [
          { phone: 'numbers' },
          { address: 'one\ntwo' },
          { email: 'x' },
          { website: 'http://example.test' },
          { reviewUrl: 'https://user@example.test/a' },
          { website: 'https://example.test/a b' },
          { bookingTemplate: 'Missing the appointment' },
          { arrivalTemplate: '{eta} {eta}' },
          { reviewTemplate: 'Hi {name} {review_url}' },
          { methods: ['Cash', 'cash'] },
          { discounts: [sample.discounts[0], sample.discounts[0]] },
          ...['0', '-2', '100.01', '1e2', '1.0000001'].map((amount) => ({
            discounts: [{ ...sample.discounts[0], amount }],
          })),
          { extra: true },
        ]) {
          const body = { ...edit(initial), preferences: { ...sample, ...fields } };
          assert.throws(() => fieldCommand({ topic: 'preferences', epoch, operationId: randomUUID(), body }));
          await assert.rejects(save(f, body), { code: '22023' });
        }
        assert.equal((await view()).version, null);
      },
    );
    await t.test(
      'concurrent settings saves, immutable snapshots, retries and retirement after a lost response',
      async () => {
        const id = randomUUID(),
          body = edit(initial);
        const result = await save(f, body, id);
        assert.equal(result.state, 'committed');
        assert.deepEqual(await save(f, body, id), result);
        assert.deepEqual(
          await call(web, 'save_owner_record180', [...auth(), epoch, id, 'retire', {}]),
          result,
        );
        assert.equal((await save(f, { ...body, reason: 'Changed request' }, id)).reason, 'operation');
        assert.equal((await save(f, body)).reason, 'revision');
        const page = await view();
        assert.equal(page.version.operationId, id);
        assert.deepEqual(page.version.preferences, sample);
        const alternate = await role('crest_web');
        const writes = await Promise.all(
          [web, alternate].map((c, index) =>
            save(f, edit(page, { ...sample, displayName: 'New name ' + index }), randomUUID(), c),
          ),
        );
        assert.deepEqual(writes.map((v) => v.state).sort(), ['committed', 'conflict']);
        assert.equal((await view()).version.revision, 2);
        assert.deepEqual((await view(f, 1)).version, page.version);
        assert.equal(
          (
            await rows(
              "SELECT id FROM crest_private.audit_events WHERE business_id=$1 AND operation_id=$2 AND action='field.preferences'",
              [business, id],
            )
          ).length,
          1,
        );
        await assert.rejects(
          admin.query('UPDATE crest.owner_preferences SET revision=revision WHERE business_id=$1', [
            business,
          ]),
          (e) => ['55000', '23514', '42501'].includes(e.code),
        );
      },
    );
    await t.test(
      'completion takes exactly one current approved template and later settings never alter the draft',
      async () => {
        const { fixture, field, completion } = createFieldOperationFixture({
          client: admin,
          web,
          accepted: createOwner,
        });
        const p = await fixture({ contact: true });
        assert.equal((await save(p, edit(await view(p)))).state, 'committed');
        await field(p, 'direct_arrive');
        const body = await completion(p);
        body.review = {
          ...body.review,
          reviewUrl: sample.reviewUrl,
          expectedCustomerVersion: '2',
          contactReviewReason: 'Verified preferred phone',
        };
        const request = [...p.auth(), p.epoch, randomUUID(), 1, p.job, p.version, body];
        const saved = await call(web, 'complete_job', request);
        assert.equal(saved.state, 'committed');
        const template = async () =>
          rows(
            `SELECT m.body_snapshot as message,t.body_template as template FROM crest.messages m JOIN crest.message_templates t ON t.id=m.template_version_id AND t.business_id=m.business_id WHERE m.business_id=$1 AND m.job_id=$2`,
            [p.business, p.job],
          );
        const expected = [
          {
            message: sample.reviewTemplate.replace('{review_url}', sample.reviewUrl),
            template: sample.reviewTemplate,
          },
        ];
        assert.deepEqual(await template(), expected);
        assert.equal(
          (await save(p, edit(await view(p), { ...sample, reviewTemplate: 'Our new copy {review_url}' })))
            .state,
          'committed',
        );
        assert.deepEqual(await template(), expected);
        assert.deepEqual(await call(web, 'complete_job', request), saved);
      },
    );
  }),
);
