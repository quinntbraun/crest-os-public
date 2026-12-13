import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isLiveRecoveryBackupSnapshot} from '../../src/tooling/recovery-backup-lease.ts';
import {unclassified174History} from '../../src/tooling/unclassified174-identity.ts';
import {unclassifiedBusinessSourceInventory} from '../../src/bookkeeping/unclassified-source-columns.ts';
const quote=value=>'"'+value.replaceAll('"','""')+'"';

// Synthetic test fixture only; read the same immutable text vocabulary through
// the actual restricted snapshot for fast independent source mutation checks.
export async function captureUnclassified174TestSource(snapshot,businessId,signal){
 let stage='identity';
 try{
 assert.equal(process.env.CREST_ENV,'test');assert(isLiveRecoveryBackupSnapshot(snapshot));
 assert.equal(unclassified174History((await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows),true);
 const state=(await snapshot.query("SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS read_only,to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') AS observed_at")).rows[0];assert.equal(state.isolation,'repeatable read');assert.equal(state.read_only,'on');
 const sources=[];let recordCount=0,bytes=0;
 for(const descriptor of unclassifiedBusinessSourceInventory){
  stage=descriptor.source+':metadata';
  signal.throwIfAborted();assert(isLiveRecoveryBackupSnapshot(snapshot));
  const columns=(await snapshot.query('SELECT attname AS name,format_type(atttypid,atttypmod) AS type FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',[descriptor.source])).rows;
  const types=Object.fromEntries(descriptor.columns.map(name=>{const column=columns.find(column=>column.name===name);assert(column);return[name,column.type];}));
  const primaryKey=(await snapshot.query('SELECT a.attname AS name FROM pg_index i CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(num,pos) JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.num WHERE i.indrelid=$1::regclass AND i.indisprimary ORDER BY k.pos',[descriptor.source])).rows.map(row=>row.name);assert(primaryKey.length>0&&primaryKey.every(name=>descriptor.columns.includes(name)));
  const projection=descriptor.columns.map(name=>(types[name]==='timestamp with time zone'?"to_char("+quote(name)+" AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')":quote(name)+'::text')+' AS '+quote(name)).join(','),relation=descriptor.source.split('.').map(quote).join('.'),scope=descriptor.source==='crest.businesses'?'id':'business_id';
  stage=descriptor.source+':rows';const rows=(await snapshot.query('SELECT '+projection+' FROM ONLY '+relation+' WHERE '+quote(scope)+'=$1::uuid ORDER BY '+primaryKey.map(name=>quote(name)+'::text COLLATE "C"').join(',')+' LIMIT 100001',[businessId])).rows;
  recordCount+=rows.length;bytes+=Buffer.byteLength(JSON.stringify(rows));assert(recordCount<=100000&&bytes<=33554432);
  sources.push({...descriptor,types,primaryKey,rows});
 }
 return{schemaVersion:1,profile:'crest.unclassified-business-candidate.v1',businessId,snapshotToken:createHash('sha256').update(snapshot.id+businessId).digest('hex'),observedAt:state.observed_at,sources,recordCount,completePortableExport:false,completeBackup:false};
 }catch(error){console.log(JSON.stringify({syntheticSourceStage:stage,failure:error.name,code:/^[A-Z0-9]{5}$/.test(error.code??'')?error.code:null}));throw error;}
}
