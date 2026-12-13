import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import type { ProviderConfiguration } from '../security/provider-auth.ts';
import { uuid } from '../security/provider-evidence.ts';
import { checkOwnerAccess as check, OwnerAccessError, ownerProvider } from './owner-provider.ts';
import type { OwnerProof, ResetProof } from './owner-provider.ts';

type Link = Readonly<{ actor: string; business: string }>;
type Target = Readonly<{ provider: ProviderConfiguration; subject: string }>;
type Access =
  | { action: 'link'; owner: string; legalName: string; timezone: string; credentials: OwnerProof }
  | { action: 'inspect' }
  | { action: 'suspend'; link: Link; reference: string }
  | {
      action: 'enroll';
      link: Link | null;
      reference: string | null;
      credentials: Pick<OwnerProof, 'email' | 'password'>;
      enter: (secret: string, signal: AbortSignal) => Promise<string>;
    }
  | { action: 'request'; link: Link; reference: string; email: string }
  | { action: 'reset'; link: Link; reference: string; credentials: ResetProof }
  | { action: 'restore'; link: Link; reference: string; credentials: OwnerProof };

type State = Link & {
  status: 'setup' | 'active' | 'suspended';
  reference: string | null;
  prior: 'setup' | 'active' | null;
  suspendedAt: Date | null;
};
const label = (s: string) =>
  typeof s === 'string' && s === s.trim() && s.length <= 200 && s.length > 0 && !/[\p{C}]/u.test(s);

// Single owner & single business are explicit commissioning preconditions.
// Never reinterpret a partially populated, foreign or multi-owner instance.
async function readState(db: Client, target: Target, lock = false): Promise<State | null> {
  const actors = await db.query(
    "SELECT id,auth_provider_issuer,auth_user_id,disabled_at,operation_id FROM crest_private.actors WHERE kind='owner' ORDER BY id LIMIT 2" +
      (lock ? ' FOR UPDATE' : ''),
  );
  const tenants = await db.query(
    'SELECT id,status,operation_id,version FROM crest.businesses ORDER BY id LIMIT 2' +
      (lock ? ' FOR UPDATE' : ''),
  );
  if (!actors.rowCount && !tenants.rowCount) return null;
  const actor = actors.rows[0],
    business = tenants.rows[0];
  check(
    actors.rowCount === 1 &&
      tenants.rowCount === 1 &&
      actor.disabled_at === null &&
      actor.auth_provider_issuer === target.provider.issuer &&
      actor.auth_user_id === target.subject,
  );
  const membership = await db.query(
    "SELECT 1 FROM crest.memberships WHERE actor_id=$1 AND business_id=$2 AND role='owner' AND active" +
      (lock ? ' FOR SHARE' : ''),
    [actor.id, business.id],
  );
  check(membership.rowCount === 1);
  const link = { actor: actor.id as string, business: business.id as string };
  if (business.status !== 'suspended') {
    check(business.status === 'setup' || business.status === 'active');
    return { ...link, status: business.status, reference: null, prior: null, suspendedAt: null };
  }
  // Only lift a hold created by this workflow. A suspension for any other
  // reason, an intervening identity change or an old receipt fails closed.
  check(business.operation_id && actor.operation_id === business.operation_id);
  const event = await db.query(
    "SELECT payload#>>'{before,status}' AS prior,created_at FROM crest_private.identity_events WHERE entity_kind='businesses' AND entity_id=$1 AND entity_version=$2 AND action='UPDATE' AND operation_id=$3 AND created_by=$4 AND payload#>>'{after,status}'='suspended' AND event_hash=encode(sha256(convert_to(payload::text,'UTF8')),'hex')",
    [business.id, business.version, business.operation_id, actor.id],
  );
  const prior = event.rows[0]?.prior;
  check(event.rowCount === 1 && (prior === 'setup' || prior === 'active'));
  return {
    ...link,
    status: 'suspended',
    reference: business.operation_id,
    prior,
    suspendedAt: event.rows[0].created_at,
  };
}

function match(state: State | null, link: Link, reference: string | null): asserts state is State {
  check(
    state && state.actor === link.actor && state.business === link.business && state.reference === reference,
  );
}
async function createRoots(db: Client, target: Target, plan: Extract<Access, { action: 'link' }>) {
  check(label(plan.owner) && label(plan.legalName) && label(plan.timezone) && plan.timezone.length <= 100);
  const operation = randomUUID(),
    actor = randomUUID(),
    business = randomUUID();
  const root = await db.query(
    "INSERT INTO crest_private.actors(id,kind,display_label,auth_provider_issuer,auth_user_id,created_by,updated_by,operation_id,origin) SELECT $1,'owner',$2,$3,$4,id,id,$5,'manual' FROM crest_private.actors WHERE kind='system' AND system_key='security_bootstrap' AND disabled_at IS NULL",
    [actor, plan.owner, target.provider.issuer, target.subject, operation],
  );
  check(root.rowCount === 1);
  await db.query(
    "INSERT INTO crest.businesses(id,legal_name,timezone,status,created_by,updated_by,operation_id,origin) VALUES($1,$2,$3,'setup',$4,$4,$5,'manual')",
    [business, plan.legalName, plan.timezone, actor, operation],
  );
  await db.query(
    "INSERT INTO crest.memberships(business_id,actor_id,role,created_by,updated_by,operation_id,origin) VALUES($1,$2,'owner',$2,$2,$3,'manual')",
    [business, actor, operation],
  );
  await db.query(
    "INSERT INTO crest_private.business_recovery_authorities(business_id,writes_enabled,created_by,updated_by,operation_id,origin) VALUES($1,true,$2,$2,$3,'manual')",
    [business, actor, operation],
  );
  const anchor = await db.query(
    "INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin) SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1",
    [business, actor],
  );
  check(anchor.rowCount === 1);
  return { action: 'linked', actor, business, status: 'setup' };
}

async function rotate(db: Client, state: State, status: 'setup' | 'active' | 'suspended', operation: string) {
  const author = await db.query(
    'UPDATE crest_private.actors SET current_security_epoch=gen_random_uuid(),updated_by=id,operation_id=$1,version=version+1 WHERE id=$2',
    [operation, state.actor],
  );
  check(author.rowCount === 1);
  const change = await db.query(
    'UPDATE crest.businesses SET status=$1,version=version+1,updated_by=$2,operation_id=$3 WHERE id=$4 AND status=$5',
    [status, state.actor, operation, state.business, state.status],
  );
  check(change.rowCount === 1);
  // Session tokens do not cross the SQL boundary. The established command
  // clears encrypted token material and queues exact-target provider cleanup.
  const revoked = await db.query(
    'SELECT crest_commands.revoke_app_session(s.token_hash,$1) FROM crest_private.app_sessions s WHERE s.actor_id=$2 AND s.revoked_at IS NULL ORDER BY s.id',
    [operation, state.actor],
  );
  const left = await db.query(
    'SELECT 1 FROM crest_private.app_sessions WHERE actor_id=$1 AND revoked_at IS NULL LIMIT 1',
    [state.actor],
  );
  check(!left.rowCount);
  return { status, revoked: revoked.rowCount, reference: operation };
}

// One private, session-capable administrative connection per invocation.
// The advisory lock serializes operators while leaving transactions closed
// during provider I/O and interactive enrollment. Do not reuse this client.
export async function operateOwnerAccess(db: Client, target: Target, plan: Access) {
  const guard = "hashtextextended('crest.owner-access.v1',0)";
  let acquired = false;
  const transaction = async <T>(run: () => Promise<T>) => {
    await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    try {
      await db.query(
        "SET LOCAL ROLE crest_schema_owner; SET LOCAL search_path=pg_catalog,pg_temp; SET LOCAL row_security=on; SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'",
      );
      const value = await run();
      await db.query('COMMIT');
      return value;
    } catch {
      await db.query('ROLLBACK').catch(() => {});
      throw new OwnerAccessError();
    }
  };
  try {
    target = Object.freeze({ provider: Object.freeze({ ...target.provider }), subject: target.subject });
    check(uuid.test(target.subject) && target.subject === target.subject.toLowerCase());
    check((await db.query('SELECT pg_try_advisory_lock(' + guard + ') AS held')).rows[0]?.held === true);
    acquired = true;
    const provider = ownerProvider(target.provider, target.subject, async (subject, session, signal) =>
      transaction(async () => {
        check(!signal.aborted);
        const row = await db.query('SELECT crest_commands.provider_session_is_live($1,$2) AS live', [
          subject,
          session,
        ]);
        return !signal.aborted && row.rows[0]?.live === true;
      }),
    );
    const initial = await transaction(() => readState(db, target));
    if (plan.action === 'inspect')
      return initial
        ? {
            actor: initial.actor,
            business: initial.business,
            status: initial.status,
            reference: initial.reference,
          }
        : { status: 'empty' };
    if (plan.action === 'link') {
      check(!initial);
      const proof = await provider.prove(plan.credentials, 'local');
      return await transaction(async () => {
        check(!(await readState(db, target, true)) && proof > Date.now() - 900000);
        return createRoots(db, target, plan);
      });
    }
    if (plan.action === 'enroll' && plan.link === null) {
      check(initial === null && plan.reference === null);
      return { factorId: await provider.enroll(plan.credentials, plan.enter) };
    }
    check(plan.link && plan.reference && uuid.test(plan.reference));
    if (plan.action === 'suspend') {
      match(initial, plan.link, null);
      return await transaction(async () => {
        const current = await readState(db, target, true);
        match(current, plan.link, null);
        const reused = await db.query(
          'SELECT 1 FROM crest_private.identity_events WHERE operation_id=$1 LIMIT 1',
          [plan.reference],
        );
        check(!reused.rowCount);
        return rotate(db, current, 'suspended', plan.reference);
      });
    }
    match(initial, plan.link, plan.reference);
    check(initial.status === 'suspended' && initial.suspendedAt && initial.prior);
    if (plan.action === 'enroll') return { factorId: await provider.enroll(plan.credentials, plan.enter) };
    if (plan.action === 'request') {
      await provider.request(plan.email);
      return { status: 'Check the verified mailbox if the account is eligible.' };
    }
    if (plan.action === 'reset') {
      await provider.reset(plan.credentials);
      return {
        status: 'suspended',
        next: 'Verify the new password and a fresh authenticator code to restore access.',
      };
    }
    check(plan.action === 'restore');
    const proof = await provider.prove(plan.credentials, 'global');
    return await transaction(async () => {
      const current = await readState(db, target, true);
      match(current, plan.link, plan.reference);
      check(
        current.prior &&
          current.suspendedAt &&
          proof > current.suspendedAt.getTime() &&
          proof > Date.now() - 900000,
      );
      return rotate(db, current, current.prior, randomUUID());
    });
  } catch {
    throw new OwnerAccessError();
  } finally {
    if (acquired) await db.query('SELECT pg_advisory_unlock(' + guard + ')').catch(() => {});
  }
}
