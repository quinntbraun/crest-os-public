import { usesRecoveryVolumes, type RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { recoveryRowFingerprint } from './recovery-row-fingerprint.ts';

type BusinessCount = Readonly<{ businessId: string; eventCount: string }>;
function ensure(value: unknown): asserts value {
  if (!value) throw Error('RECOVERY_POSTED_EVENTS_REQUIRED');
}

function maximumEvents(snapshot: RecoveryBackupSnapshot) {
  return usesRecoveryVolumes(snapshot) ? 1_000_000 : 100_000;
}

// Restore identities have different read policies. The integrity role may read
// all events. The account role must visit each posted business under its own
// scope. Both must reproduce the same canonical, globally ordered fingerprint.
export async function fingerprintPostedEvents(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
  businesses?: readonly BusinessCount[],
) {
  const maximum = maximumEvents(snapshot);
  const digest = recoveryRowFingerprint();
  let count = 0;
  for (const sql of [
    "SET LOCAL timezone='UTC'",
    "SET LOCAL datestyle='ISO, YMD'",
    "SET LOCAL intervalstyle='postgres'",
    'SET LOCAL extra_float_digits=3',
    "SET LOCAL bytea_output='hex'",
  ]) {
    signal.throwIfAborted();
    await snapshot.query(sql);
  }
  for (const business of businesses ?? [undefined]) {
    signal.throwIfAborted();
    if (business)
      await snapshot.query("SELECT set_config('crest.business_id',$1,true)", [business.businessId]);
    const before = count;
    await snapshot.query(
      `DECLARE crest_restored_events NO SCROLL CURSOR FOR
       SELECT sha256(convert_to(to_jsonb(e)::text,'UTF8')) AS hash
       FROM ONLY crest.financial_events e${business ? ' WHERE e.business_id=$1::uuid' : ''}`,
      business ? [business.businessId] : [],
    );
    try {
      for (;;) {
        signal.throwIfAborted();
        const page = (await snapshot.query('FETCH FORWARD 1024 FROM crest_restored_events')).rows;
        if (!page.length) break;
        ensure((count += page.length) <= maximum);
        for (const row of page) digest.append(row.hash);
      }
    } finally {
      await snapshot.query('CLOSE crest_restored_events');
    }
    if (business) ensure(String(count - before) === business.eventCount);
  }
  return Object.freeze({ rowCount: String(count), rowMultisetSha256: digest.finish(signal) });
}

// Run the actual registered posting verifier on every row. Set the local
// business first in a separate statement. Never depend on the evaluation
// order of set_config and a security-definer function in the same SELECT.
export async function verifyPostedEvents(snapshot: RecoveryBackupSnapshot, signal: AbortSignal) {
  const maximum = maximumEvents(snapshot);
  let count = 0;
  await snapshot.query(`DECLARE crest_finance_events NO SCROLL CURSOR FOR
    SELECT e.business_id::text, e.id::text FROM ONLY crest.financial_events e ORDER BY e.business_id,e.id`);
  try {
    for (;;) {
      signal.throwIfAborted();
      const page = (
        await snapshot.query(
          usesRecoveryVolumes(snapshot)
            ? 'FETCH FORWARD 256 FROM crest_finance_events'
            : 'FETCH FORWARD 16 FROM crest_finance_events',
        )
      ).rows;
      if (!page.length) break;
      ensure(count + page.length <= maximum);
      for (let start = 0; start < page.length; ) {
        signal.throwIfAborted();
        const business = page[start]?.business_id;
        ensure(typeof business === 'string');
        const ids: string[] = [];
        while (start < page.length && page[start]?.business_id === business) {
          const id = page[start++]?.id;
          ensure(typeof id === 'string');
          ids.push(id);
        }
        await snapshot.query("SELECT set_config('crest.business_id',$1,true)", [business]);
        signal.throwIfAborted();
        const checked = (
          await snapshot.query(
            `SELECT e.id::text,crest_private.verify_finance_event_posting(e.business_id,e.id)
           FROM ONLY crest.financial_events e
           WHERE e.business_id=$1::uuid AND e.id=ANY($2::uuid[])
           ORDER BY e.id`,
            [business, ids],
          )
        ).rows;
        ensure(checked.length === ids.length && checked.every((row, i) => row.id === ids[i]));
        count += checked.length;
      }
    }
    return count;
  } finally {
    await snapshot.query('CLOSE crest_finance_events');
  }
}
