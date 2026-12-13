import assert from 'node:assert/strict';
import { randomBytes, randomUUID, X509Certificate } from 'node:crypto';
import { createServer } from 'node:net';
import { browserTestTls } from './browser-test-tls.mjs';

export async function bookOwnerVisit(web, owner, request) {
  const customer = await web.query(
    `SELECT crest_commands.save_customer($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,1,$11,1,$12) AS saved`,
    [
      ...owner.auth(),
      owner.epoch,
      randomUUID(),
      owner.customer,
      {
        displayName: 'Synthetic lifecycle customer',
        phone: '+12025550123',
        email: 'synthetic@example.test',
        contactPreference: 'Text this number',
        outreachOptOut: false,
        notes: null,
        customerSince: null,
        archived: false,
        archiveReason: null,
      },
    ],
  );
  assert.equal(customer.rows[0].saved.state, 'committed');
  request.payload.expectedCustomerVersion = '2';
  request.payload.appointment.contact_snapshot = { kind: 'phone', value: '+12025550123' };
  const businessTimeZone = 'America/Indiana/Indianapolis';
  const timestamps = (
    await web.query(
      `
 SELECT to_char(t at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS utc,
 to_char(t at time zone $1,'YYYY-MM-DD"T"HH24:MI:SS.US') AS local,
 (extract(epoch from (t at time zone $1)-(t at time zone 'UTC'))/60)::integer AS offset_minutes
 FROM generate_series(date_trunc('minute',now())+interval '25 minutes',date_trunc('minute',now())+interval '85 minutes',interval '1 hour') t ORDER BY t
 `,
      [businessTimeZone],
    )
  ).rows;
  const [start, end] = timestamps;
  Object.assign(request.payload.appointment, {
    timezone: businessTimeZone,
    start_at: start.utc,
    local_start: start.local,
    start_offset_minutes: start.offset_minutes,
    end_at: end.utc,
    local_end: end.local,
    end_offset_minutes: end.offset_minutes,
  });
  const result = (
    await web.query(
      `SELECT crest_commands.book_job($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::integer,$12::uuid,$13::bigint,$14::jsonb) AS result`,
      [
        ...owner.auth(),
        owner.epoch,
        request.operationId,
        request.schemaVersion,
        request.jobId,
        request.expectedModeSequence,
        request.payload,
      ],
    )
  ).rows[0].result;
  assert.equal(result.state, 'committed');
}

export function photoDecoder(runtime, imageId) {
  if (process.platform === 'win32')
    return runtime.createSyntheticWindowsSandboxValidator({
      imageId,
      dockerExecutable: process.env.CREST_TEST_DOCKER_EXECUTABLE,
      systemRoot: process.env.SystemRoot,
    });
  return runtime.createLocalSandboxValidator({ imageId });
}

export async function photoLoopback(runtime, businessId, custody, service) {
  assert.equal(process.env.CREST_ENV, 'test');
  const storageBinding = randomBytes(32).toString('hex');
  const pin = (tls) => new X509Certificate(tls.cert).fingerprint256.replaceAll(':', '').toLowerCase();
  const [serverTls, clientTls] = await Promise.all([browserTestTls(), browserTestTls()]);
  const reservation = createServer();
  await new Promise((resolve, reject) => {
    reservation.once('error', reject);
    reservation.listen(0, '127.0.0.1', resolve);
  });
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  const host = 'localhost:' + port;
  const worker = runtime.createPhotoWorkerServer(
    {
      host,
      businessId,
      storageBinding,
      clientFingerprint: pin(clientTls),
      tls: { ...serverTls, ca: clientTls.cert },
    },
    custody,
    service,
  );
  let client;
  const close = async () => {
    client?.close();
    await worker.close();
    serverTls.key.fill(0);
    clientTls.key.fill(0);
  };
  try {
    await new Promise((resolve, reject) => {
      worker.server.once('error', reject);
      worker.server.listen(port, '127.0.0.1', resolve);
    });
    client = runtime.createPhotoWorkerClient({
      origin: 'https://' + host,
      businessId,
      storageBinding,
      serverFingerprint: pin(serverTls),
      tls: { ...clientTls, ca: serverTls.cert },
    });
    return { dispatch: client.dispatch, serviceDispatch: client.serviceDispatch, close };
  } catch (error) {
    await close();
    throw error;
  }
}
