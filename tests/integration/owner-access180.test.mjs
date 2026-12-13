import { recoveryTestInbox } from '../support/recovery-test-inbox.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { TOTP } from 'otpauth';
import { migrationSandbox } from '../support/migration-sandbox.mjs';
import { installProviderSchema } from '../support/provider-schema.mjs';
import { authResult, startRealAuthService } from '../support/real-auth-service.mjs';
import { createAuthenticationRuntime } from '../../src/server/authentication-runtime.ts';
import { createSessionLifecycle } from '../../src/security/session-lifecycle.ts';
import { operateOwnerAccess } from '../../src/tooling/owner-lifecycle.ts';

test(
  'private commissioning, suspension, recovery and restored password plus TOTP',
  { timeout: 240000 },
  async (t) => {
    const sandbox = await migrationSandbox(),
      login = 'crest_launch_' + randomBytes(8).toString('hex');
    let service,
      inbox,
      created = false;
    try {
      const target = await sandbox.database(),
        db = await sandbox.connect(target);
      await sandbox.apply(target, await sandbox.prefix(0), true);
      await installProviderSchema(db, target);
      const registry = JSON.parse(await readFile('supabase/migration-checksums.json', 'utf8'));
      await sandbox.apply(target);
      assert(registry.migrations.length >= 180);
      const secret = randomBytes(32).toString('hex');
      await sandbox.admin.query(
        'CREATE ROLE ' +
          login +
          " LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '" +
          secret +
          "'",
      );
      created = true;
      await sandbox.admin.query('GRANT crest_web TO ' + login);
      const url = new URL(target);
      url.username = login;
      url.password = secret;
      const web = await sandbox.connect(url.href);
      const email = 'synthetic-' + randomUUID() + '@example.com';
      inbox = await recoveryTestInbox(email);
      service = await startRealAuthService(target, { diagnostic: true, recoveryInbox: inbox.settings });
      const provider = { environment: 'test', issuer: service.issuer, publicKey: service.publicKey };
      const password = randomBytes(32).toString('base64url');
      const subject = authResult(
        await service.admin.admin.createUser({ email, password, email_confirm: true }),
        'setup_user',
      ).user.id;
      const selected = { provider, subject };
      const run = (plan) => operateOwnerAccess(db, selected, plan);
      const denied = (promise) => assert.rejects(promise, /^OwnerAccessError: OWNER_ACCESS_REVIEW_REQUIRED$/);
      let totp, link, credential, initialEpoch;
      await t.test(
        'a web login cannot inspect or commission even with the same provider subject',
        async () => {
          assert.deepEqual(await run({ action: 'inspect' }), { status: 'empty' });
          await denied(operateOwnerAccess(web, selected, { action: 'inspect' }));
          await denied(
            operateOwnerAccess(
              db,
              { provider, subject: randomUUID() },
              {
                action: 'enroll',
                credentials: { email, password },
                reference: null,
                link: null,
                enter() {
                  throw Error();
                },
              },
            ),
          );
        },
      );
      const { factorId } = await run({
        action: 'enroll',
        credentials: { email, password },
        link: null,
        reference: null,
        enter(seed) {
          totp = new TOTP({ secret: seed });
          return totp.generate();
        },
      });
      assert(totp);
      const credentials = () => ({ email, password, code: totp.generate(), factorId });
      const clock = () => AbortSignal.timeout(15000);
      const database = { environment: 'test', connectionString: url.href };
      const auth = (
        await createAuthenticationRuntime({
          database,
          provider,
          owner: { subject, factorId },
          loginKey: randomBytes(32),
          ingress: { kind: 'direct' },
          activeKeyId: 'synthetic-owner',
          keys: [{ id: 'synthetic-owner', key: randomBytes(32) }],
        })
      ).forServer();
      const lifecycle = createSessionLifecycle(database, auth.provider, auth.tokens);
      const read = () => lifecycle.verify(credential, clock(), 'background', true);
      const epoch = async () =>
        (
          await db.query(
            "SELECT current_security_epoch AS epoch FROM crest_private.actors WHERE kind='owner'",
          )
        ).rows[0].epoch;
      const connect = async (input) =>
        (await lifecycle.login(input, { subject }, false, clock())).cookieValueForResponse();
      const plan = {
        action: 'link',
        legalName: 'Synthetic owner launch',
        owner: 'Synthetic owner',
        timezone: 'America/Indiana/Indianapolis',
      };
      await t.test('an unknown factor, foreign subject and incomplete root all fail closed', async () => {
        await denied(run({ ...plan, credentials: { ...credentials(), factorId: randomUUID() } }));
        await denied(run({ ...plan, credentials: credentials(), timezone: 'Invalid/Setting' }));
        assert.deepEqual(await run({ action: 'inspect' }), { status: 'empty' });
      });
      const { actor, business, status } = await run({ ...plan, credentials: credentials() });
      link = { actor, business };
      assert.equal(status, 'setup');
      initialEpoch = await epoch();
      await t.test('fresh password and MFA link only once, without posting activation', async () => {
        await denied(run({ ...plan, credentials: credentials() }));
        await denied(operateOwnerAccess(db, { ...selected, subject: randomUUID() }, { action: 'inspect' }));
        assert.equal((await db.query('SELECT 1 FROM crest_private.finance_controls')).rowCount, 1);
        assert.equal((await db.query('SELECT 1 FROM crest.journal_lines')).rowCount, 0);
        credential = await connect(credentials());
        assert.equal((await read()).actorId, actor);
      });
      const reference = randomUUID(),
        hold = { action: 'suspend', link, reference };
      await t.test('wrong business and stale holds cannot interrupt another account', async () => {
        await denied(run({ ...hold, link: { ...link, business: randomUUID() } }));
        await denied(operateOwnerAccess(web, selected, hold));
        assert.equal((await read()).actorId, actor);
      });
      const suspended = await run(hold);
      assert.equal(suspended.status, 'suspended');
      assert.equal(suspended.revoked, 1);
      assert.notEqual(await epoch(), initialEpoch);
      const frozen = await epoch();
      await t.test(
        'revocation is immediate, secrets erased and the same provider cannot reenter',
        async () => {
          await assert.rejects(read());
          await assert.rejects(connect(credentials()));
          await denied(run(hold));
          assert.equal(
            (
              await db.query(
                'SELECT 1 FROM crest_private.app_sessions WHERE actor_id=$1 AND (revoked_at IS NULL OR provider_token_ciphertext IS NOT NULL OR key_id IS NOT NULL)',
                [actor],
              )
            ).rowCount,
            0,
          );
          const result = await run({ action: 'inspect' });
          assert.equal(result.reference, reference);
          assert.equal(result.status, 'suspended');
          await denied(run({ action: 'restore', link, reference: randomUUID(), credentials: credentials() }));
          await denied(
            run({
              action: 'restore',
              link,
              reference,
              credentials: { ...credentials(), password: randomUUID() },
            }),
          );
          const res = await run({ action: 'request', link, reference, email: 'absent@example.com' });
          assert.deepEqual(res, { status: 'Check the verified mailbox if the account is eligible.' });
        },
      );
      const change = randomBytes(32).toString('base64url');
      const request = { action: 'reset', link, reference };
      await denied(
        run({ ...request, credentials: { ...credentials(), password: change, emailCode: '123456' } }),
      );
      const delivery = await run({ action: 'request', link, reference, email });
      assert.deepEqual(delivery, { status: 'Check the verified mailbox if the account is eligible.' });
      const proof = await inbox.take();
      assert.match(proof, /^\d{6,10}$/);
      const after = await run({
        ...request,
        credentials: { ...credentials(), password: change, emailCode: proof },
      });
      assert.equal(after.status, 'suspended');
      await denied(
        run({ ...request, credentials: { ...credentials(), password: change, emailCode: proof } }),
      );
      await denied(run({ action: 'restore', link, reference, credentials: credentials() }));
      await assert.rejects(connect({ ...credentials(), password: change }));
      assert.equal(await epoch(), frozen);
      await delay(1100);
      const fresh = () => ({ ...credentials(), password: change });
      assert.equal((await run({ action: 'restore', link, reference, credentials: fresh() })).status, 'setup');
      assert.notEqual(await epoch(), frozen);
      await t.test(
        'old password, old cookie, stale receipt and replayed suspension remain invalid',
        async () => {
          await assert.rejects(read());
          await assert.rejects(connect(credentials()));
          await denied(run(hold));
          await denied(run({ action: 'restore', link, reference, credentials: fresh() }));
          credential = await connect(fresh());
          assert.equal((await read()).actorId, actor);
          assert.equal(
            (
              await db.query(
                "SELECT 1 FROM crest_private.identity_events WHERE entity_kind='businesses' AND action='UPDATE' AND payload#>>'{before,status}'='suspended' AND payload#>>'{after,status}'='setup'",
              )
            ).rowCount,
            1,
          );
        },
      );
    } catch (error) {
      if (service)
        t.diagnostic(
          JSON.stringify(
            service
              .requestDiagnostics()
              .slice(-8)
              .map(({ route, method, status }) => ({ route, method, status })),
          ),
        );
      throw error;
    } finally {
      try {
        await Promise.all([service?.close(), inbox?.close()]);
      } finally {
        try {
          if (created) await sandbox.admin.query('DROP ROLE ' + login);
        } finally {
          await sandbox.close();
        }
      }
    }
  },
);
