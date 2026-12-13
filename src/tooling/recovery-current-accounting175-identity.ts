import { verifyRecoveryOwnerEdition } from './recovery-owner-operations177-identity.ts';
import { isLiveRecoveryBackupSnapshot, type RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { currentAccounting175History } from './current-accounting175-identity.ts';
import { currentAccounting175RecoveryCatalog } from './current-accounting175-catalog.ts';
import { captureRecoveryRoutineCatalog } from './recovery-routine-catalog.ts';
import { captureRecoverySchemaCatalog } from './recovery-schema-catalog.ts';
import { verifyRecoveryUnclassified174Identity } from './recovery-unclassified174-identity.ts';
import { verifyRecoveryResolutionReference176Identity } from './recovery-resolution-reference176-identity.ts';

const verified = new WeakMap<RecoveryBackupSnapshot, Promise<boolean>>();
// Explicit read-only candidate recognition; no global registration or restore grant.
export async function verifyRecoveryCurrentAccounting175Identity(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
): Promise<boolean> {
  if (!isLiveRecoveryBackupSnapshot(snapshot))
    throw Error('RECOVERY_CURRENT_ACCOUNTING175_IDENTITY_REQUIRED');
  signal.throwIfAborted();
  let pending = verified.get(snapshot);
  if (!pending) {
    pending = (async () => {
      const rows = (
        await snapshot.query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 176',
        )
      ).rows;
      if (rows.length !== 175) return false;
      if (!currentAccounting175History(rows)) throw Error('RECOVERY_CURRENT_ACCOUNTING175_IDENTITY_REQUIRED');
      const routines = await captureRecoveryRoutineCatalog(snapshot, signal),
        schema = await captureRecoverySchemaCatalog(snapshot, signal),
        expected = currentAccounting175RecoveryCatalog;
      if (
        routines.routineCount !== expected.routineCount ||
        routines.sha256 !== expected.routineSha256 ||
        schema.objectCount !== expected.schemaObjectCount ||
        schema.sha256 !== expected.schemaSha256
      )
        throw Error('RECOVERY_CURRENT_ACCOUNTING175_IDENTITY_REQUIRED');
      return true;
    })();
    verified.set(snapshot, pending);
  }
  try {
    const result = await pending;
    signal.throwIfAborted();
    if (!isLiveRecoveryBackupSnapshot(snapshot))
      throw Error('RECOVERY_CURRENT_ACCOUNTING175_IDENTITY_REQUIRED');
    return result;
  } catch {
    verified.delete(snapshot);
    throw Error('RECOVERY_CURRENT_ACCOUNTING175_IDENTITY_REQUIRED');
  }
}
export async function verifyRecoveryCurrentUnclassifiedIdentity(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
): Promise<boolean> {
  return (
    (await verifyRecoveryUnclassified174Identity(snapshot, signal)) ||
    (await verifyRecoveryCurrentAccounting175Identity(snapshot, signal)) ||
    (await verifyRecoveryResolutionReference176Identity(snapshot, signal)) ||
    (await verifyRecoveryOwnerEdition(snapshot, signal))
  );
}
