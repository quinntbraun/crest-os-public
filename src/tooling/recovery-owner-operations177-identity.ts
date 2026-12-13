import {statementCsv184History} from './statement-csv184-identity.ts';
import { statementCsv184RecoveryCatalog } from './statement-csv184-catalog.ts';
import {settlementClose183History} from './settlement-close183-identity.ts';
import { settlementClose183RecoveryCatalog } from './settlement-close183-catalog.ts';
import {physicalMoney182History} from './physical-money182-identity.ts';
import { physicalMoney182RecoveryCatalog } from './physical-money182-catalog.ts';
import {reviewedBooks181History} from './reviewed-books181-identity.ts';
import { reviewedBooks181RecoveryCatalog } from './reviewed-books181-catalog.ts';
import {fieldService180History} from './field-service180-identity.ts';
import { fieldService180RecoveryCatalog } from './field-service180-catalog.ts';
import {checkedReports179History} from './checked-reports179-identity.ts';
import {checkedReports179RecoveryCatalog} from './checked-reports179-catalog.ts';
import { operations178History } from './operations178-identity.ts';
import { operations178RecoveryCatalog } from './operations178-catalog.ts';
import { isLiveRecoveryBackupSnapshot, type RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { ownerOperations177History } from './owner-operations177-identity.ts';
import { ownerOperations177RecoveryCatalog } from './owner-operations177-catalog.ts';
import { captureRecoveryRoutineCatalog } from './recovery-routine-catalog.ts';
import { captureRecoverySchemaCatalog } from './recovery-schema-catalog.ts';

const verified = new WeakMap<RecoveryBackupSnapshot, Promise<177 | 178 | 179 | 180 | 181 | 182 | 183 | 184 | false>>();

function refusal() {
  return Error('RECOVERY_OWNER_OPERATIONS177_REQUIRED');
}

async function identify(snapshot: RecoveryBackupSnapshot, signal: AbortSignal) {
  const { rows } = await snapshot.query(
    'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 185',
  );
  if(rows.length!==177&&rows.length!==178&&rows.length!==179&&rows.length!==180&&rows.length!==181&&rows.length!==182&&rows.length!==183&&rows.length!==184)return false;
  const expected=statementCsv184History(rows)?statementCsv184RecoveryCatalog:
    settlementClose183History(rows)?settlementClose183RecoveryCatalog:
    physicalMoney182History(rows)?physicalMoney182RecoveryCatalog:
    reviewedBooks181History(rows)?reviewedBooks181RecoveryCatalog:
    fieldService180History(rows)?fieldService180RecoveryCatalog:
    checkedReports179History(rows)?checkedReports179RecoveryCatalog:
    operations178History(rows)?operations178RecoveryCatalog:
    ownerOperations177History(rows)?ownerOperations177RecoveryCatalog:null;
  if(!expected)throw refusal();
  const routines = await captureRecoveryRoutineCatalog(snapshot, signal);
  if (routines.routineCount !== expected.routineCount || routines.sha256 !== expected.routineSha256)
    throw refusal();
  const schema = await captureRecoverySchemaCatalog(snapshot, signal);
  if (schema.objectCount !== expected.schemaObjectCount || schema.sha256 !== expected.schemaSha256)
    throw refusal();
  return expected.sourceSchemaVersion;
}

// A lease owns one read-only snapshot. Never reuse a catalog from another
// connection, a closed snapshot, or a failed preflight.
async function verifiedEdition(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
) {
  if (!isLiveRecoveryBackupSnapshot(snapshot)) throw refusal();
  signal.throwIfAborted();
  const pending = verified.get(snapshot) ?? identify(snapshot, signal);
  verified.set(snapshot, pending);
  try {
    const result = await pending;
    signal.throwIfAborted();
    if (!isLiveRecoveryBackupSnapshot(snapshot)) throw refusal();
    return result;
  } catch {
    verified.delete(snapshot);
    throw refusal();
  }
}

export {verifiedEdition as recoveryOwnerSourceVersion};
export async function verifyRecoveryOwnerOperations177Identity(snapshot:RecoveryBackupSnapshot,signal:AbortSignal) {
  return await verifiedEdition(snapshot,signal)===177;
}
export async function verifyRecoveryOwnerEdition(snapshot:RecoveryBackupSnapshot,signal:AbortSignal) {
  return await verifiedEdition(snapshot,signal)!==false;
}
