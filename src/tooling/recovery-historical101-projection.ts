// Exact historical funding projection only. This is not normal backup admission.
import {createHash} from 'node:crypto';
import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
export function historical101FundingHistory(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined){
 return rows?.length===101&&createHash('sha256').update(JSON.stringify(rows.map(row=>({version:row.version,name:row.name})))).digest('hex')==='d70b6138ffc8296d59fe836c1c924f437e7a96e7bbaf7a54e319641e235f9902';
}
export async function verifyHistorical101FundingProjection(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error('RECOVERY_HISTORICAL101_PROJECTION_REQUIRED');signal.throwIfAborted();
 const rows=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 102')).rows;
 signal.throwIfAborted();if(!isLiveRecoveryBackupSnapshot(snapshot)||!historical101FundingHistory(rows))throw Error('RECOVERY_HISTORICAL101_PROJECTION_REQUIRED');
 return false;
}
