import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {unclassified173History} from './unclassified173-identity.ts';
import {unclassifiedInflowReturnRecoveryInventory as inventory} from './unclassified-inflow-return-inventory.ts';
import {isLiveRecoveryBackupSnapshot,type RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {InstanceSourceForeignKey} from './instance-source-references.ts';
import {formatSourceCsvRows,readCurrentBusinessCsv} from '../security/current-business-source-csv.ts';

const quote=(value:string)=>'"'+value.replaceAll('"','""')+'"',relation=(value:string)=>value.split('.').map(quote).join('.');
const hash=(value:Uint8Array|string)=>createHash('sha256').update(value).digest('hex');
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_INFLOW_RETURN_INVENTORY_REVIEW_REQUIRED');}

// Adapted narrowly from captureInstanceSourceReferences. Every predecessor FK
// remains checked; the new source participates in the same complete catalog.
export async function captureUnclassifiedInflowReturnReferences(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 require(isLiveRecoveryBackupSnapshot(snapshot)&&snapshot.databaseRole==='crest_backup_reader');signal.throwIfAborted();
 require(unclassified173History((await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 174')).rows));
 const sources=new Map(inventory.map(source=>[source.source,source]));
 const definitions=(await snapshot.query(`SELECT n.nspname||'.'||c.relname AS source,f.conname AS name,
  ARRAY(SELECT a.attname::text FROM unnest(f.conkey) WITH ORDINALITY k(num,pos) JOIN pg_attribute a ON a.attrelid=f.conrelid AND a.attnum=k.num ORDER BY k.pos) AS local_columns,
  pn.nspname||'.'||p.relname AS target,
  ARRAY(SELECT a.attname::text FROM unnest(f.confkey) WITH ORDINALITY k(num,pos) JOIN pg_attribute a ON a.attrelid=f.confrelid AND a.attnum=k.num ORDER BY k.pos) AS target_columns,
  f.confmatchtype::text AS match,f.convalidated AS validated
  FROM pg_constraint f JOIN pg_class c ON c.oid=f.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
  JOIN pg_class p ON p.oid=f.confrelid JOIN pg_namespace pn ON pn.oid=p.relnamespace
  WHERE f.contype='f' AND n.nspname IN('crest','crest_private')
  ORDER BY (n.nspname||'.'||c.relname) COLLATE "C",f.conname COLLATE "C"`)).rows;
 require(definitions.length>0&&definitions.length<=4096);const references:InstanceSourceForeignKey[]=[],seen=new Set<string>();
 for(const row of definitions){
  signal.throwIfAborted();require(isLiveRecoveryBackupSnapshot(snapshot));const source=sources.get(row.source),target=sources.get(row.target);
  require(source&&typeof row.target==='string'&&typeof row.name==='string'&&row.name.length>0&&Array.isArray(row.local_columns)&&row.local_columns.length>0&&row.local_columns.length<=32&&row.local_columns.every((column:unknown)=>typeof column==='string')&&Array.isArray(row.target_columns)&&row.target_columns.length===row.local_columns.length&&row.target_columns.every((column:unknown)=>typeof column==='string')&&['s','f'].includes(row.match)&&row.validated===true);
  const key=row.source+':'+row.name;require(!seen.has(key));seen.add(key);const columns=row.local_columns as string[],targetColumns=row.target_columns as string[];let verification:InstanceSourceForeignKey['verification'];
  if(!target)verification='external_source';
  else if(!columns.every(column=>source.columns.includes(column))||!targetColumns.every(column=>target.columns.includes(column)))verification='excluded_column';
  else{
   const notNull=columns.map(column=>'c.'+quote(column)+' IS NOT NULL'),all=notNull.join(' AND '),partial=row.match==='f'?'(('+notNull.join(' OR ')+') AND NOT ('+all+')) OR ':'';
   const equal=columns.map((column,index)=>'p.'+quote(targetColumns[index]!)+'=c.'+quote(column)).join(' AND ');
   const absent=(await snapshot.query('SELECT count(*)::text AS missing FROM ONLY '+relation(row.source)+' c WHERE '+partial+'(('+all+') AND NOT EXISTS(SELECT FROM ONLY '+relation(row.target)+' p WHERE '+equal+'))')).rows;
   require(absent.length===1&&absent[0]?.missing==='0');verification='snapshot_no_orphans';
  }
  references.push(Object.freeze({source:row.source,name:row.name,columns:Object.freeze([...columns]),target:row.target,targetColumns:Object.freeze([...targetColumns]),match:row.match==='s'?'simple':'full',constraintValidated:true,verification}));
 }
 require(references.some(reference=>reference.source==='crest.unclassified_inflow_returns'));
 return Object.freeze(references);
}

export async function captureUnclassifiedInflowReturnInventory(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 require(isLiveRecoveryBackupSnapshot(snapshot)&&snapshot.databaseRole==='crest_backup_reader');signal.throwIfAborted();
 await snapshot.query("SET LOCAL timezone='UTC'");await snapshot.query("SET LOCAL datestyle='ISO, YMD'");await snapshot.query("SET LOCAL bytea_output='hex'");
 const state=(await snapshot.query("SELECT current_setting('transaction_read_only') AS read_only,current_setting('transaction_isolation') AS isolation")).rows[0];require(state?.read_only==='on'&&state.isolation==='repeatable read');
 require(unclassified173History((await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 174')).rows));
 const actual=(await snapshot.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);
 require(isDeepStrictEqual(actual,inventory.map(source=>source.source)));let totalRows=0,totalBytes=0;
 const sources=[];
 for(const descriptor of inventory){
  signal.throwIfAborted();require(isLiveRecoveryBackupSnapshot(snapshot));
  const columns=(await snapshot.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attname COLLATE "C"',[descriptor.source])).rows.map(row=>row.attname);
  require(isDeepStrictEqual(columns,[...descriptor.columns,...descriptor.excluded].sort()));
  const primary=(await snapshot.query('SELECT a.attname FROM pg_index i CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(num,pos) JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.num WHERE i.indrelid=$1::regclass AND i.indisprimary ORDER BY k.pos',[descriptor.source])).rows.map(row=>row.attname as string);
  require(primary.length>0&&primary.length<=16&&primary.every(column=>descriptor.columns.includes(column)));
  const projection=descriptor.columns.map(column=>quote(column)+'::text AS '+quote(column)).join(','),order=primary.map(column=>quote(column)+'::text COLLATE "C"').join(',');
  const rows=(await snapshot.query('SELECT '+projection+' FROM ONLY '+relation(descriptor.source)+' ORDER BY '+order+' LIMIT 10001')).rows as Record<string,string|null>[];
  require(rows.length<=10000);totalRows+=rows.length;require(totalRows<=100000);
  const csv=formatSourceCsvRows(descriptor.columns,rows);totalBytes+=csv.bytes.byteLength;require(totalBytes<=67108864);
  require(isDeepStrictEqual(readCurrentBusinessCsv(csv.bytes.toString('utf8'),descriptor.columns,csv.escapes),rows));
  sources.push(Object.freeze({source:descriptor.source,columns:descriptor.columns,excluded:descriptor.excluded,primaryKey:Object.freeze(primary),rows:rows.length,csvSha256:hash(csv.bytes),escapeMapSha256:hash(JSON.stringify(csv.escapes)),csvBytes:csv.bytes.byteLength}));
 }
 signal.throwIfAborted();require(isLiveRecoveryBackupSnapshot(snapshot));
 return Object.freeze({profile:'crest.held-inflow-return-inventory.v1' as const,sources:Object.freeze(sources),sourceCount:sources.length,rowCount:totalRows,csvBytes:totalBytes,allDeclaredColumnsCovered:true as const,csvRoundtripVerified:true as const,normalRecoveryAdmission:false as const,completeBackup:false as const});
}
