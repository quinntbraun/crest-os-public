import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { migrationSandbox } from './migration-sandbox.mjs';
import { recoveryCluster } from './recovery-drill.mjs';
import { installProviderSchema } from './provider-schema.mjs';
import { createConfirmedBookingFixture } from './confirmed-booking-fixture.mjs';
import { confirmedBookingRequest } from '../fixtures/confirmed-booking.ts';

export async function withFieldFixture(run) {
  assert.equal(process.env.CREST_ENV, 'test');
  const cluster = await recoveryCluster();
  let sandbox;
  try {
    sandbox = await migrationSandbox(cluster.testDatabaseUrl);
    const target = await sandbox.database(),
      admin = await sandbox.connect(target);
    await sandbox.apply(target, await sandbox.prefix(0), true);
    await installProviderSchema(admin, target);
    const registry = JSON.parse(await readFile('supabase/migration-checksums.json', 'utf8'));
    assert(registry.migrations.length >= 180);
    await sandbox.apply(target);
    const role = async (roleName) => {
      const c = await sandbox.connect(target);
      await c.query('SET ROLE ' + roleName);
      return c;
    };
    const web = await role('crest_web'),
      worker = await role('crest_custody_photo_dispatch');
    const rows = async (q, params = []) => (await admin.query(q, params)).rows;
    const bootstrap = (
      await rows("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")
    )[0].id;
    const createOwner = createConfirmedBookingFixture({ client: admin, web, bootstrap });
    const owner = await createOwner(undefined, { convertedLead: true });
    const booking = confirmedBookingRequest(owner),
      job = booking.jobId;
    const { business, epoch, auth } = owner;
    const call = async (c, name, args = []) =>
      (
        await c.query(
          'SELECT crest_commands.' + name + '(' + args.map((_, i) => '$' + (i + 1)).join(',') + ') AS value',
          args,
        )
      ).rows[0].value;
    const booked = await call(web, 'book_job', [
      ...auth(),
      epoch,
      booking.operationId,
      1,
      job,
      booking.expectedModeSequence,
      booking.payload,
    ]);
    assert.equal(booked.state, 'committed');
    const vehicle = (
      await rows('SELECT id FROM crest.job_vehicles WHERE business_id=$1 AND job_id=$2', [business, job])
    )[0].id;
    const change = (topic, body, operation = randomUUID(), connection = web) =>
      call(connection, 'save_owner_record180', [...auth(), epoch, operation, topic, body]);
    return await run({
      admin,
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
      sandbox,
      target,
    });
  } finally {
    try {
      await sandbox?.close();
    } finally {
      await cluster.close();
    }
  }
}
