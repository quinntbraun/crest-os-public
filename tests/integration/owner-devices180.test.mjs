import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createDeviceMaintenance } from '../../src/security/provider-cleanup-maintenance.ts';
import { devicePage, deviceReceipt, deviceReduction } from '../../src/operations/owner-device-contract.ts';
import { withFieldFixture } from '../support/field-record-fixture.mjs';
import { issueDevice } from '../support/device-session180.mjs';

const denied = { code: '42501' },
  stale = { code: 'P1801' };
async function withMaintenance({ admin, auth, target }, run) {
  const logins = [];
  async function login(role) {
    const name = 'crest_probe_' + randomBytes(8).toString('hex'),
      password = randomBytes(32).toString('hex');
    await admin.query(
      `CREATE ROLE ${name} LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`,
    );
    logins.push(name);
    await admin.query(`GRANT ${role} TO ${name} WITH INHERIT FALSE`);
    const url = new URL(target);
    url.username = name;
    url.password = password;
    return url.toString();
  }
  try {
    const config = {
      environment: 'test',
      actorId: auth()[2],
      issuer: auth()[3],
      inventoryUrl: await login('crest_inventory'),
      executionUrl: await login('crest_cleanup'),
    };
    await run(createDeviceMaintenance(config), config);
  } finally {
    for (const name of logins) await admin.query('DROP ROLE ' + name);
  }
}
test('lost devices and exact provider reduction', { timeout: 360000 }, async (t) => {
  await withFieldFixture(async (f) => {
    const { business, epoch, web, worker, auth, call, rows, createOwner, role } = f;
    const [, , actor, issuer] = auth(),
      other = await createOwner();
    const viewer = await issueDevice(f);
    const inventory = await role('crest_inventory');
    const get = async (device = viewer, after = null) => {
      const reply = await call(web, 'read_owner_devices180', [...device.auth(), after]);
      return devicePage(reply, business, after);
    };
    const reduce = async (
      selection,
      reference,
      device = viewer,
      operationId = randomUUID(),
      connection = web,
    ) => {
      const request = deviceReduction({ operationId, epoch, selection, reference });
      const raw = await call(connection, 'reduce_owner_devices180', [
        ...device.auth(),
        epoch,
        operationId,
        selection,
        reference,
      ]);
      return deviceReceipt(raw, business, request);
    };
    const next = (device, connection = web) =>
      call(connection, 'read_authorized_business_context', device.auth());
    const present = async (device) =>
      (await rows('SELECT id FROM auth.sessions WHERE id=$1', [device.provider])).length;
    const queue = (connection = inventory, limit = 10, principal = actor) =>
      call(connection, 'pending_owner_revocations180', [principal, issuer, limit]);
    const epochOf = async () =>
      (await rows('SELECT current_security_epoch FROM crest_private.actors WHERE id=$1', [actor]))[0]
        .current_security_epoch;
    const first = await get();
    await t.test('opaque handles, membership, recent owner authentication and least privilege', async () => {
      assert.equal(first.currentCount, 2);
      assert.equal(first.items[0].current, true);
      assert.equal(first.items[0].trusted, true);
      assert.equal(first.items[1].current, false);
      assert.equal(first.items[1].trusted, false);
      for (const part of [
        actor,
        issuer,
        viewer.appSessionId,
        viewer.provider,
        viewer.attemptId,
        viewer.securityEpoch,
        viewer.auth()[0].toString('hex'),
      ])
        assert(!JSON.stringify(first).includes(part));
      assert.notEqual((await get(f)).groupKey, first.groupKey);
      await assert.rejects(reduce('device', first.items[0].reference), stale);
      await assert.rejects(reduce('device', (await get(f)).items[1].reference), stale);
      await assert.rejects(
        call(web, 'read_owner_devices180', [...viewer.auth().slice(0, 7), other.business, null]),
        denied,
      );
      await assert.rejects(
        call(web, 'reduce_owner_devices180', [
          ...viewer.auth(),
          other.epoch,
          randomUUID(),
          'all',
          first.groupKey,
        ]),
        { code: 'P0001', message: 'RECOVERY_REVIEW_REQUIRED' },
      );
      await assert.rejects(call(worker, 'read_owner_devices180', [...viewer.auth(), null]), denied);
      await assert.rejects(queue(web), denied);
      await assert.rejects(queue(worker), denied);
      await assert.rejects(queue(inventory, 11), { code: '22023' });
      await assert.rejects(
        web.query('UPDATE crest_private.actors SET current_security_epoch=gen_random_uuid()'),
        denied,
      );
      assert.equal(await epochOf(), viewer.securityEpoch);
    });
    await t.test('a valid but older sign-in can inspect devices and cannot revoke', async () => {
      const [, , , providerIssuer, subject, , , tenant] = other.auth();
      const provider = randomUUID(),
        hash = randomBytes(32);
      await rows(
        "INSERT INTO auth.sessions(id,user_id,aal,created_at,updated_at) VALUES($1,$2,'aal2',clock_timestamp()-interval '20 minutes',clock_timestamp())",
        [provider, subject],
      );
      const [{ id }] = await rows(
        `WITH moment AS (SELECT clock_timestamp()-interval '20 minutes' AS stamp)
    INSERT INTO crest_private.app_sessions(actor_id,provider_session_id,token_hash,issued_security_epoch,created_at,authenticated_at,last_active_at,expires_at,trusted,provider_token_ciphertext,key_id,created_by,updated_by)
     SELECT $1,$2,$3,a.current_security_epoch,stamp,stamp,stamp,stamp+interval '12 hours',false,$4,'synthetic-key',$1,$1 FROM moment,crest_private.actors a WHERE a.id=$1 RETURNING id`,
        [other.actor, provider, hash, randomBytes(32)],
      );
      const old = [hash, id, other.actor, providerIssuer, subject, provider, other.auth()[6], tenant];
      const page = devicePage(await call(web, 'read_owner_devices180', [...old, null]), tenant, null);
      assert(Date.parse(page.recentUntil) < Date.parse(page.observedAt));
      await assert.rejects(
        call(web, 'reduce_owner_devices180', [...old, other.epoch, randomUUID(), 'all', page.groupKey]),
        denied,
      );
      await next(other);
    });
    const target = await issueDevice(f, false);
    const second = await get();
    await t.test('revoke-all refuses an extra device registered after review', async () => {
      assert.equal(second.currentCount, 3);
      await assert.rejects(reduce('all', first.groupKey), stale);
      await next(target);
      await next(viewer);
      await next(f);
      assert.deepEqual(await queue(), []);
    });
    await t.test(
      'one concurrent removal wins, erases secrets, and denies every later protected request',
      async () => {
        const peer = await role('crest_web'),
          key = second.items[1].reference;
        await next(target, peer);
        const results = await Promise.allSettled(
          [web, peer].map((c) => reduce('device', key, viewer, randomUUID(), c)),
        );
        assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
        const saved = results.find((r) => r.status === 'fulfilled').value;
        assert.equal(saved.revoked, 1);
        assert.equal(saved.stopped, 1);
        await assert.rejects(next(target), denied);
        await assert.rejects(next(target, peer), denied);
        await assert.rejects(reduce('device', key), stale);
        await next(viewer);
        await next(other);
        assert.equal(await epochOf(), viewer.securityEpoch);
        assert.equal(await present(target), 1);
        assert.deepEqual(
          await rows(
            'SELECT revoked_at IS NOT NULL AND key_id IS NULL AND provider_token_ciphertext IS NULL AND operation_id=$2 AS done FROM crest_private.app_sessions WHERE id=$1',
            [target.appSessionId, saved.operationId],
          ),
          [{ done: true }],
        );
        assert.equal(
          (
            await rows(
              'SELECT id FROM crest_private.session_events WHERE session_id=$1 AND operation_id=$2',
              [target.appSessionId, saved.operationId],
            )
          ).length,
          1,
        );
      },
    );
    await withMaintenance(f, async (run, config) => {
      await t.test(
        'only isolated maintenance can reduce a stopped registration, and interruptions reuse evidence',
        async () => {
          const ids = await queue();
          assert.equal(ids.length, 1);
          assert.deepEqual(await queue(), ids);
          assert.deepEqual(await queue(inventory, 10, other.actor), []);
          assert.throws(() => createDeviceMaintenance({ ...config, executionUrl: config.inventoryUrl }));
          await assert.rejects(call(web, 'execute_provider_cleanup', [ids[0], actor, issuer]), denied);
          await assert.rejects(run(AbortSignal.abort()), /PROVIDER_CLEANUP_REVIEW_REQUIRED/);
          assert.equal(await present(target), 1);
          assert.deepEqual(await run(AbortSignal.timeout(7000)), {
            selected: 1,
            started: 1,
            confirmed: 1,
            removed: 1,
            absentObserved: 0,
            unknown: 0,
            notStarted: 0,
          });
          assert.equal(await present(target), 0);
          assert.equal(await present(viewer), 1);
          assert.equal((await run(AbortSignal.timeout(7000))).selected, 0);
        },
      );
      await t.test(
        'paging excludes revoked logins, retains the current device, and rejects a stale cursor',
        async () => {
          for (let i = 0; i < 12; i++) await issueDevice(f, i % 2 === 0);
          const page = await get();
          assert.equal(page.currentCount, 14);
          assert(page.more);
          assert.equal(page.items.length, 12);
          const end = await get(viewer, page.items.at(-1).reference);
          assert.equal(end.groupKey, page.groupKey);
          assert(!end.more);
          assert.equal(end.items.length, 2);
          assert.equal(new Set([...page.items, ...end.items].map((d) => d.reference)).size, 14);
          await assert.rejects(get(viewer, second.items[1].reference), stale);
        },
      );
      await t.test(
        'signing out everywhere rotates the actor epoch and captures all reductions atomically',
        async () => {
          const list = await get(),
            before = await epochOf(),
            saved = await reduce('all', list.groupKey),
            after = await epochOf();
          assert.notEqual(after, before);
          assert.equal(saved.revoked, 14);
          assert.equal(saved.stopped, 13);
          await assert.rejects(next(viewer), denied);
          await assert.rejects(next(f), denied);
          await next(other);
          assert.deepEqual(
            await rows(
              `SELECT payload#>>'{before,current_security_epoch}' as prior,payload#>>'{after,current_security_epoch}' as next FROM crest_private.identity_events WHERE entity_kind='actors' AND entity_id=$1 AND operation_id=$2`,
              [actor, saved.operationId],
            ),
            [{ prior: before, next: after }],
          );
          assert.equal(
            (
              await rows(
                'SELECT id FROM crest_private.app_sessions WHERE actor_id=$1 AND (revoked_at IS NULL OR key_id IS NOT NULL OR provider_token_ciphertext IS NOT NULL)',
                [actor],
              )
            ).length,
            0,
          );
          const fresh = await issueDevice(f);
          assert.equal(fresh.securityEpoch, after);
          assert.equal((await get(fresh)).currentCount, 1);
          assert.equal((await run(AbortSignal.timeout(45000))).confirmed, 10);
          assert.equal((await run(AbortSignal.timeout(45000))).confirmed, 3);
          assert.equal(await present(viewer), 0);
          assert.equal(await present(fresh), 1);
          await next(fresh);
          await next(other);
        },
      );
    });
  });
});
