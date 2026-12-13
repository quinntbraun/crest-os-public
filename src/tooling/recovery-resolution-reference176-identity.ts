import {isLiveRecoveryBackupSnapshot,type RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {resolutionReference176History} from './resolution-reference176-identity.ts';
import {resolutionReference176RecoveryCatalog} from './resolution-reference176-catalog.ts';
import {captureRecoveryRoutineCatalog} from './recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from './recovery-schema-catalog.ts';
const verified=new WeakMap<RecoveryBackupSnapshot,Promise<boolean>>();
export async function verifyRecoveryResolutionReference176Identity(snapshot:RecoveryBackupSnapshot,signal:AbortSignal):Promise<boolean>{
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_RESOLUTION_REFERENCE176_REQUIRED');signal.throwIfAborted();let pending=verified.get(snapshot);
 if(!pending){pending=(async()=>{
  const history=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 177')).rows;if(history.length!==176)return false;
  if(!resolutionReference176History(history))throw Error('RECOVERY_RESOLUTION_REFERENCE176_REQUIRED');
  const routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal),expected=resolutionReference176RecoveryCatalog;
  if(routines.routineCount!==expected.routineCount||routines.sha256!==expected.routineSha256||schema.objectCount!==expected.schemaObjectCount||schema.sha256!==expected.schemaSha256)throw Error('RECOVERY_RESOLUTION_REFERENCE176_REQUIRED');return true;
 })();verified.set(snapshot,pending);}
 try{const result=await pending;signal.throwIfAborted();if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_RESOLUTION_REFERENCE176_REQUIRED');return result;}
 catch{verified.delete(snapshot);throw Error('RECOVERY_RESOLUTION_REFERENCE176_REQUIRED');}
}
