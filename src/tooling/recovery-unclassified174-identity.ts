import {isLiveRecoveryBackupSnapshot,type RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {unclassified174History} from './unclassified174-identity.ts';
import {unclassified174RecoveryCatalog} from './unclassified174-catalog.ts';
import {captureRecoveryRoutineCatalog} from './recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from './recovery-schema-catalog.ts';

const verified=new WeakMap<RecoveryBackupSnapshot,Promise<boolean>>();
// Exact recognition for read-only qualification, not global source registration.
export async function verifyRecoveryUnclassified174Identity(snapshot:RecoveryBackupSnapshot,signal:AbortSignal):Promise<boolean>{
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_UNCLASSIFIED174_IDENTITY_REQUIRED');
 signal.throwIfAborted();
 let pending=verified.get(snapshot);
 if(!pending){
  pending=(async()=>{
   const rows=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 175')).rows;
   if(rows.length!==174)return false;
   if(!unclassified174History(rows))throw Error('RECOVERY_UNCLASSIFIED174_IDENTITY_REQUIRED');
   const routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal),expected=unclassified174RecoveryCatalog;
   if(routines.routineCount!==expected.routineCount||routines.sha256!==expected.routineSha256||schema.objectCount!==expected.schemaObjectCount||schema.sha256!==expected.schemaSha256)throw Error('RECOVERY_UNCLASSIFIED174_IDENTITY_REQUIRED');
   return true;
  })();
  verified.set(snapshot,pending);
 }
 try{const result=await pending;signal.throwIfAborted();if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_UNCLASSIFIED174_IDENTITY_REQUIRED');return result;}
 catch{verified.delete(snapshot);throw Error('RECOVERY_UNCLASSIFIED174_IDENTITY_REQUIRED');}
}
