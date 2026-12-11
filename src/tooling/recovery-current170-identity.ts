import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {currentBusinessExport170History} from './current-business-export170-identity.ts';

// Extends the unchanged financial/original projection to one exact successor.
// Counts alone never admit170, and the actual source version is never relabelled.
export async function verifyCurrent170RecoveryIdentity(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_CURRENT170_IDENTITY_REQUIRED');
 signal.throwIfAborted();
 const rows=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 171')).rows;
 signal.throwIfAborted();if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_CURRENT170_IDENTITY_REQUIRED');
 if(rows.length!==170)return false;
 if(!currentBusinessExport170History(rows))throw Error('RECOVERY_CURRENT170_IDENTITY_REQUIRED');
 return true;
}
