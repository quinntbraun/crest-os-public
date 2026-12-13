import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { prepareQuoteReviewContent } from '../../src/commercial/quote-review-content.ts';
import { confirmedBookingRequest } from '../fixtures/confirmed-booking.ts';

export function rejectedFixtureStatement(error) {
  // The provider sandbox can step its wall clock backwards during one SQL
  // call. The actual guard rejects out-of-order commits. Keep the rejection
  // and allow a single fresh synthetic statement after confirming rollback.
  if (
    error.code === '23514' &&
    error.schema === 'crest_private' &&
    error.table === 'operations' &&
    error.constraint === 'operations_check1'
  )
    return true;
  if (
    error.code === 'P0001' &&
    /^CAPACITY_(?:VEHICLE|QUOTE|SUBMIT|APPROVE|SHARE|ACCEPT|BOOK)_denied_<NULL>$/.test(error.message)
  )
    return true;
  return (
    error.code === '42501' &&
    ['CREST_MUTATION_AUTHORIZATION_DENIED', 'CREST_TENANT_READ_DENIED'].includes(error.message)
  );
}

// The volume builder only runs on the closed, loopback migration fixture. All
// writes below use the public commands. Leave all triggers and RLS in force.
export async function volumeIdentity({ client, actor, business }) {
  assert.equal(process.env.CREST_ENV, 'test');
  const { host, database } = client.connectionParameters;
  assert(['127.0.0.1', '::1'].includes(host));
  assert.match(database, /^crest_migrate_[a-f0-9]{16}$/);
  const { issuer, subject, epoch } = (
    await client.query(
      `
    SELECT a.auth_provider_issuer issuer,a.auth_user_id subject,b.active_epoch epoch
    FROM crest_private.actors a CROSS JOIN crest_private.business_recovery_authorities b
    WHERE a.id=$1 AND b.business_id=$2`,
      [actor, business],
    )
  ).rows[0];
  const token = randomBytes(32),
    provider = randomUUID(),
    session = randomUUID();
  await client.query(
    "INSERT INTO auth.sessions(id,user_id,aal,created_at,updated_at) VALUES($1,$2,'aal2',clock_timestamp(),clock_timestamp())",
    [provider, subject],
  );
  await client.query(
    `WITH observed AS MATERIALIZED(SELECT clock_timestamp()-interval '1 second' AS stamp)
   INSERT INTO crest_private.app_sessions(id,actor_id,provider_session_id,token_hash,issued_security_epoch,created_at,authenticated_at,last_active_at,expires_at,trusted,provider_token_ciphertext,key_id,created_by,updated_by)
   SELECT $1,id,$3,$4,current_security_epoch,stamp,stamp,stamp,stamp+interval '12 hours',false,$5,'synthetic',id,id
   FROM crest_private.actors CROSS JOIN observed WHERE id=$2`,
    [session, actor, provider, token, randomBytes(32)],
  );
  return {
    business,
    actor,
    epoch,
    auth: () => [
      token,
      session,
      actor,
      issuer,
      subject,
      provider,
      new Date(Date.now() + 300000),
      business,
      epoch,
    ],
    destroy() {
      token.fill(0);
    },
  };
}

function capacityRows({ business, epoch, actor }, from, count, customerIds, anchor) {
  const stamp = (t) => new Date(t).toISOString().replace(/Z$/, '000Z');
  return Array.from({ length: count }, (_, offset) => {
    const index = from + offset,
      customer = customerIds[index % customerIds.length],
      vehicle = randomUUID(),
      jobId = randomUUID();
    const displayName = 'Sample Detail ' + String((index % customerIds.length) + 1).padStart(5, '0');
    const label = ['Honda Civic', 'Ford Explorer', 'Toyota RAV4', 'Kia Rio', 'Volvo V60'][index % 5];
    const quote = prepareQuoteReviewContent({
      schemaVersion: 2,
      title: 'Interior service ' + (index + 1),
      recipient: { customerId: customer, leadId: null, displayName, phone: null, email: null },
      workLocation: 'Synthetic workshop',
      terms: '',
      timezone: 'UTC',
      expiryAt: null,
      proposedSchedule: null,
      internalNotes: 'Private capacity sample',
      documentDiscount: null,
      lines: [
        {
          id: randomUUID(),
          vehicleId: vehicle,
          jobWide: false,
          vehicleLabel: label,
          serviceVersionId: null,
          description: 'Complete interior',
          inclusions: 'Seats, floors and trim',
          exclusions: 'Exterior',
          condition: 'Moderate',
          category: 'Sedan',
          assessment: {
            id: randomUUID(),
            class: 'Moderate',
            source: 'reported',
            assessedAt: '2026-01-02T03:04:05.123456Z',
            notes: 'Synthetic reported condition',
          },
          categoryOverrideNote: null,
          grossCents: '25000',
          lineDiscount: null,
          documentDiscountEligible: true,
          complimentaryReason: null,
        },
      ],
    });
    const q = confirmedBookingRequest({ actor, business, epoch, customer, vehicle, sources: [] });
    const start = stamp(anchor - index * 2 * 3600000),
      end = stamp(Date.parse(start) + 3600000);
    Object.assign(q.payload.appointment, {
      start_at: start,
      end_at: end,
      local_start: start.slice(0, -1),
      local_end: end.slice(0, -1),
    });
    return {
      customer,
      vehicle,
      jobId,
      modeSequence: index === 0 ? 0 : 1,
      displayName,
      label,
      quote,
      booking: q.payload,
    };
  });
}

export async function seedCapacityBookings(fixture, { customers, anchor, onBatch = () => {} }) {
  assert(Number.isInteger(customers) && customers > 0 && customers <= 10000);
  assert(Number.isSafeInteger(anchor));
  const { client, business } = fixture;
  let identity = await volumeIdentity(fixture);
  let issued = Date.now(),
    interruptedBatches = 0;
  async function renewFixture() {
    identity.destroy();
    identity = await volumeIdentity(fixture);
    issued = Date.now();
  }
  try {
    const existing = async () =>
      Number(
        (await client.query('SELECT count(*)::int n FROM crest.jobs WHERE business_id=$1', [business]))
          .rows[0].n,
      );
    const initial = await existing();
    const previouslySaved = (
      await client.query(
        "SELECT id,display_name FROM crest.customers WHERE business_id=$1 AND display_name ~ '^Sample Detail [0-9]{5}$' ORDER BY display_name",
        [business],
      )
    ).rows;
    assert(initial <= customers * 5 && previouslySaved.length <= customers);
    const ids = previouslySaved.map((row, i) => {
      assert.equal(row.display_name, 'Sample Detail ' + String(i + 1).padStart(5, '0'));
      return row.id;
    });
    const initialCustomers = ids.length;
    await client.query('SET statement_timeout=60000');
    await client.query(await readFile(new URL('../fixtures/capacity-bookings.sql', import.meta.url), 'utf8'));
    for (let i = initialCustomers; i < customers; i += 50) {
      const batch = Array.from({ length: Math.min(50, customers - i) }, (_, j) => ({
        id: randomUUID(),
        name: 'Sample Detail ' + String(i + j + 1).padStart(5, '0'),
      }));
      await client.query('BEGIN;SET LOCAL ROLE crest_web');
      try {
        const saved = await client.query(
          `SELECT crest_commands.save_customer($1,$2,$3,$4,$5,$6,$7,$8,$9,gen_random_uuid(),1,c.id,0,
      jsonb_build_object('displayName',c.name,'phone',null,'email',null,'contactPreference',null,'outreachOptOut',false,'notes',null,'customerSince',null,'archived',false,'archiveReason',null))->>'state' state
      FROM jsonb_to_recordset($10) AS c(id uuid,name text)`,
          [...identity.auth(), JSON.stringify(batch)],
        );
        assert.equal(saved.rowCount, batch.length);
        assert(saved.rows.every((row) => row.state === 'committed'));
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
      ids.push(...batch.map((c) => c.id));
    }
    for (let i = initial; i < customers * 5; i += 25) {
      if (Date.now() - issued >= 600000) await renewFixture();
      const n = Math.min(25, customers * 5 - i);
      const rows = capacityRows(identity, i, n, ids, anchor);
      const batch = () =>
        client.query('SELECT pg_temp.capacity_book($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) n', [
          ...identity.auth(),
          JSON.stringify(rows),
        ]);
      let written;
      try {
        written = await batch();
      } catch (error) {
        if (!rejectedFixtureStatement(error)) throw error;
        assert.equal(await existing(), i);
        interruptedBatches++;
        await renewFixture();
        written = await batch();
      }
      assert.equal(written.rows[0].n, n);
      await onBatch(i + n);
    }
    const total = await existing();
    assert.equal(total, customers * 5);
    await client.query(
      'ANALYZE crest.customers; ANALYZE crest.jobs; ANALYZE crest.appointments; ANALYZE crest.job_vehicles; ANALYZE crest.schedule_reservations; ANALYZE crest_private.operations',
    );
    return {
      addedCustomers: ids.length - initialCustomers,
      addedJobs: total - initial,
      total,
      interruptedBatches,
    };
  } finally {
    identity.destroy();
    await client.query('RESET statement_timeout');
  }
}
