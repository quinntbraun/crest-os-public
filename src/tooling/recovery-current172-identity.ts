import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {currentPeriodClosing172History} from './current-period-closing172-identity.ts';

export async function verifyCurrent172RecoveryIdentity(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_CURRENT172_IDENTITY_REQUIRED');
 signal.throwIfAborted();
 const rows=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 173')).rows;
 signal.throwIfAborted();
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_CURRENT172_IDENTITY_REQUIRED');
 if(rows.length!==172)return false;
 if(!currentPeriodClosing172History(rows))throw Error('RECOVERY_CURRENT172_IDENTITY_REQUIRED');
 return true;
}
