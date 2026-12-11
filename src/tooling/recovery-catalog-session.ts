// A catalog-only snapshot under an already-held installation lock. It is never
// a business backup lease or a credential/data-capture authority.
import pg from 'pg';
import {schemaMigrationLock} from '../security/schema-migration-lock.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';

export class RecoveryCatalogSessionError extends Error{constructor(){super('RECOVERY_CATALOG_SESSION_REVIEW_REQUIRED');this.name='RecoveryCatalogSessionError';}}
const live=new WeakMap<object,()=>boolean>();
export function isLiveRecoveryCatalogSnapshot(value:unknown):value is RecoveryBackupSnapshot{return !!value&&typeof value==='object'&&live.get(value)?.()===true;}
function require(value:unknown):asserts value{if(!value)throw new RecoveryCatalogSessionError();}

// Caller transfers exclusive use of the dedicated installer client, outside a
// transaction. The surrounding installation reservation owns client shutdown.
export async function withRecoveryCatalogSession<T>(client:pg.Client,signal:AbortSignal,work:(snapshot:RecoveryBackupSnapshot,signal:AbortSignal)=>Promise<T>){
 let transaction=false,active=false,lost=false;
 const ended=()=>{lost=true;},query:RecoveryBackupSnapshot['query']=async(sql,values=[])=>{signal.throwIfAborted();require(!lost);const result=await client.query(sql,values);signal.throwIfAborted();require(!lost);return result;};
 require(client instanceof pg.Client&&typeof work==='function');client.on('error',ended);client.once('end',ended);
 const held=async()=>require((await query("SELECT EXISTS(SELECT FROM pg_catalog.pg_locks WHERE locktype='advisory' AND pid=pg_backend_pid() AND classid=$1::oid AND objid=$2::oid AND objsubid=2 AND mode='ExclusiveLock' AND granted) AS held",[...schemaMigrationLock])).rows[0]?.held===true);
 try{
  await held();await query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');transaction=true;
  await query("SET LOCAL statement_timeout='5s'; SET LOCAL lock_timeout='2s'; SET LOCAL search_path=pg_catalog");
  const row=(await query("SELECT pg_export_snapshot() AS id,clock_timestamp()::text AS captured_at,current_database() AS database,current_user::text AS database_role,pg_backend_pid() AS backend_pid,current_setting('transaction_read_only') AS read_only,current_setting('transaction_isolation') AS isolation,current_setting('server_version_num') AS version")).rows[0];
  require(row&&typeof row.id==='string'&&/^[A-Fa-f0-9]{8}-[A-Fa-f0-9]{8}-[0-9]+$/.test(row.id)&&typeof row.captured_at==='string'&&row.captured_at.length<=128&&typeof row.database==='string'&&row.database.length<=128&&typeof row.database_role==='string'&&/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(row.database_role)&&Number.isSafeInteger(row.backend_pid)&&row.read_only==='on'&&row.isolation==='repeatable read'&&/^17[0-9]{4}$/.test(row.version));
  active=true;const snapshot=Object.freeze({id:row.id,capturedAt:row.captured_at,database:row.database,databaseRole:row.database_role,backendPid:row.backend_pid,query:async(sql:string,values:unknown[]=[])=>{require(active&&!lost&&!signal.aborted);await held();const result=await query(sql,values);require(active&&!lost&&!signal.aborted);return result;}});live.set(snapshot,()=>active&&!lost&&!signal.aborted);
  const value=await work(snapshot,signal);await held();active=false;await query('COMMIT');transaction=false;return value;
 }catch{throw new RecoveryCatalogSessionError();}
 finally{active=false;if(transaction&&!lost)await client.query('ROLLBACK').catch(()=>{});client.removeListener('error',ended);client.removeListener('end',ended);}
}
