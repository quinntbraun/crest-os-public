import { randomUUID, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';

// Synthetic owner credentials, retained login targets and registration events.
// Genuine password + TOTP and Next requests are covered in the browser test.
export async function issueDevice({ admin, web, auth, call }, trusted = true) {
  const [, , actor, issuer, subject, , , business] = auth();
  const registration = await call(web, 'begin_provider_login', [randomUUID(), randomUUID(), issuer, subject]);
  const { attemptId, appSessionId, securityEpoch } = registration;
  assert.equal(registration.actorId, actor);
  const provider = randomUUID();
  await admin.query(
    `INSERT INTO auth.sessions(id,user_id,aal,created_at,updated_at) VALUES($1,$2,'aal1',clock_timestamp(),clock_timestamp())`,
    [provider, subject],
  );
  const { password, expiry } = (
    await admin.query(
      "SELECT date_trunc('second',clock_timestamp()) AS password,clock_timestamp()+interval '5 minutes' AS expiry",
    )
  ).rows[0];
  await call(web, 'record_provider_login_target', [
    attemptId,
    actor,
    securityEpoch,
    issuer,
    subject,
    provider,
    password,
    expiry,
  ]);
  await admin.query("UPDATE auth.sessions SET aal='aal2' WHERE id=$1", [provider]);
  const hash = randomBytes(32),
    signedIn = (await admin.query('SELECT clock_timestamp() t')).rows[0].t;
  await call(web, 'issue_open_app_session', [
    appSessionId,
    hash,
    actor,
    securityEpoch,
    issuer,
    subject,
    provider,
    password,
    signedIn,
    trusted,
    randomBytes(32),
    'synthetic',
    attemptId,
  ]);
  await call(web, 'finish_provider_login', [
    attemptId,
    actor,
    securityEpoch,
    issuer,
    subject,
    'registration_closed',
  ]);
  return {
    auth: () => [hash, appSessionId, actor, issuer, subject, provider, expiry, business],
    provider,
    attemptId,
    appSessionId,
    securityEpoch,
  };
}
