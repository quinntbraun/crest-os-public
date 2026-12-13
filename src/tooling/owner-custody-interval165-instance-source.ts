import {captureRecoveryFinancialControls} from './recovery-financial-controls.ts';
import {captureRecoveryDatabaseInventory} from './recovery-database-inventory.ts';
import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import pg from 'pg';
import {ownerCustodyInterval165InstanceSourceInventory as inventory} from './owner-custody-interval165-source-inventory.ts';
import {verifyRecoveryBackupReader} from './recovery-backup-reader.ts';
import {withRecoveryBackupLease} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {captureInstanceSourceReferences} from './instance-source-references.ts';
import {captureRecoveryRoutineCatalog} from './recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from './recovery-schema-catalog.ts';
type Row=Readonly<Record<string,string|null>>;
type Source=Readonly<{source:string;columns:readonly string[];excluded:readonly string[];types:Readonly<Record<string,string>>;primaryKey:readonly string[];rows:readonly Row[]}>;
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INTERVAL_INSTANCE_SOURCE_REQUIRED');}
const quote=(value:string)=>'"'+value.replaceAll('"','""')+'"';
// Private candidate observation, not a registered catalog or normal recovery
// admission. Capture every reviewed noncredential source in one leased snapshot;
// retain the routine/schema observation for independent restore comparison.
export async function captureCustodyInterval165InstanceSources(input:Readonly<{client:pg.Client;businessId:string;migrations:readonly Readonly<{version:string;name:string}>[];captureArtifact?:(snapshot:RecoveryBackupSnapshot,signal:AbortSignal)=>Promise<void>}>,signal:AbortSignal){
 require(input.migrations.length===164&&input.migrations.at(-1)?.version==='20270524185000'&&input.migrations.at(-1)?.name==='owner_custody_fee_report');
 await verifyRecoveryBackupReader(input.client,input.migrations);
 return withRecoveryBackupLease(input.client,input.businessId,signal,async lease=>{
  const captured=await lease.capture(async(snapshot,signal)=>{
   require(snapshot.databaseRole==='crest_backup_reader'&&inventory.length===238&&new Set(inventory.map(row=>row.source)).size===238);
   const tables=(await snapshot.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);require(isDeepStrictEqual(tables,inventory.map(row=>row.source)));
   for(const sql of ["SET LOCAL timezone='UTC'","SET LOCAL datestyle='ISO, YMD'",'SET LOCAL extra_float_digits=3',"SET LOCAL intervalstyle='postgres'","SET LOCAL bytea_output='hex'"])await snapshot.query(sql);
   const sources:Source[]=[];let recordCount=0,total=0;
   for(const expected of inventory){
    signal.throwIfAborted();const metadata=(await snapshot.query("SELECT a.attname AS name,pg_catalog.format_type(a.atttypid,a.atttypmod) AS type FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid WHERE a.attrelid=$1::regclass AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum",[expected.source])).rows;
    require(isDeepStrictEqual(metadata.map(row=>row.name).sort(),[...expected.columns,...expected.excluded].sort()));
    const types:Record<string,string>={};for(const column of expected.columns){const row=metadata.find(row=>row.name===column);require(row&&typeof row.type==='string');types[column]=row.type;}
    const keys=(await snapshot.query('SELECT a.attname AS name FROM pg_catalog.pg_index i JOIN pg_catalog.pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) WHERE i.indrelid=$1::regclass AND i.indisprimary ORDER BY array_position(i.indkey::smallint[],a.attnum)',[expected.source])).rows.map(row=>row.name as string);require(keys.length>0&&keys.every(key=>expected.columns.includes(key)));
    const rows:Row[]=[],projection=expected.columns.map(column=>quote(column)+'::text AS '+quote(column)).join(','),relation=expected.source.split('.').map(quote).join('.');
    await snapshot.query('DECLARE crest_interval_instance_source NO SCROLL CURSOR FOR SELECT '+projection+' FROM ONLY '+relation+' ORDER BY '+keys.map(quote).join(','));
    try{for(;;){signal.throwIfAborted();const page=(await snapshot.query('FETCH FORWARD 256 FROM crest_interval_instance_source')).rows;if(!page.length)break;require(page.length<=256);
     for(const raw of page){require(isDeepStrictEqual(Object.keys(raw),expected.columns));const row:Record<string,string|null>={};for(const column of expected.columns){const value=raw[column];require(value===null||typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value);row[column]=value;total+=value===null?1:Buffer.byteLength(value);require(total<=67108864);}rows.push(Object.freeze(row));recordCount++;require(recordCount<=100000);}
    }}finally{await snapshot.query('CLOSE crest_interval_instance_source');}
    sources.push(Object.freeze({...expected,types:Object.freeze(types),primaryKey:Object.freeze(keys),rows:Object.freeze(rows)}));
   }
   const references=await captureInstanceSourceReferences(snapshot,signal,'intervalReviews165'),routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal);
   const financial=(await captureRecoveryFinancialControls(snapshot,signal,'intervalReviews165')).forRecoveryTools(),database=(await captureRecoveryDatabaseInventory(snapshot,signal)).forRecoveryTools();await input.captureArtifact?.(snapshot,signal);signal.throwIfAborted();return Object.freeze({sources:Object.freeze(sources),recordCount,references,routines,schema,database,financial});
  });await lease.assertHeld();
  const data=Object.freeze({profile:'crest.private-custody-interval165-instance-candidate.v1' as const,baseSourceSchemaVersion:164 as const,registered:false as const,snapshot:captured.snapshot,...captured.value,normalRecoveryAdmission:false as const,completeBackup:false as const});
  return Object.freeze({forRecoveryTools:()=>data,toJSON:()=>{throw Error('PRIVATE_INSTANCE_SOURCE_NOT_SERIALIZABLE');}});
 });
}
