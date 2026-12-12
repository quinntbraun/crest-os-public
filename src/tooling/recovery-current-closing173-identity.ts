import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {currentClosingExport173History} from './current-closing-export173-identity.ts';

export async function verifyCurrentClosing173RecoveryIdentity(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_CURRENT_CLOSING173_IDENTITY_REQUIRED');
 signal.throwIfAborted();
 const rows=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 174')).rows;
 signal.throwIfAborted();
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_CURRENT_CLOSING173_IDENTITY_REQUIRED');
 return currentClosingExport173History(rows);
}
