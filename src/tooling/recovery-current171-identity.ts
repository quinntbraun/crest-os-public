import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {currentPeriodClosing171History} from './current-period-closing171-identity.ts';

export async function verifyCurrent171RecoveryIdentity(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_CURRENT171_IDENTITY_REQUIRED');
 signal.throwIfAborted();
 const rows=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 172')).rows;
 signal.throwIfAborted();
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_CURRENT171_IDENTITY_REQUIRED');
 if(rows.length!==171)return false;
 if(!currentPeriodClosing171History(rows))throw Error('RECOVERY_CURRENT171_IDENTITY_REQUIRED');
 return true;
}
