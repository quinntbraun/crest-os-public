import {unclassified174History} from './unclassified174-identity.ts';
import {unclassified174RecoveryCatalog} from './unclassified174-catalog.ts';
import {currentAccounting175History} from './current-accounting175-identity.ts';
import {currentAccounting175RecoveryCatalog} from './current-accounting175-catalog.ts';
import {resolutionReference176History} from './resolution-reference176-identity.ts';
import {resolutionReference176RecoveryCatalog} from './resolution-reference176-catalog.ts';
import {unclassified173RecoveryInventory} from './unclassified173-recovery-inventory.ts';
import {currentClosingExport173History} from './current-closing-export173-identity.ts';
import {currentClosingExport173RecoveryCatalog} from './current-closing-export173-catalog.ts';
import {currentPeriodClosing172History} from './current-period-closing172-identity.ts';
import {currentPeriodClosing172RecoveryCatalog} from './current-period-closing172-catalog.ts';
import {currentPeriodClosing171History} from './current-period-closing171-identity.ts';
import {currentPeriodClosing171RecoveryCatalog} from './current-period-closing171-catalog.ts';
import {periodClosing168RecoveryInventory} from './period-closing168-recovery-inventory.ts';
import {managedBackup169SourceProfile} from './managed-backup169-catalog.ts';
import {managedBackup169History} from './managed-backup169-identity.ts';
import {currentBusinessExport170History} from './current-business-export170-identity.ts';
import {currentBusinessExport170RecoveryCatalog,currentBusinessExport170HeldRecoveryCatalog} from './current-business-export170-catalog.ts';
import {captureRecoveryOriginalInventory} from './recovery-original-inventory.ts';
import {captureRecoveryFinancialControls} from './recovery-financial-controls.ts';
import {captureRecoveryDatabaseInventory} from './recovery-database-inventory.ts';
import 'server-only';
import {managedProvider168SourceProfile,managedProvider168History} from './managed-provider168-catalog.ts';
import {isDeepStrictEqual} from 'node:util';
import pg from 'pg';
import {ownerWorkspace167InstanceSourceInventory as inventory} from './owner-workspace167-source-inventory.ts';
import {verifyRecoveryBackupReader} from './recovery-backup-reader.ts';
import {withRecoveryBackupLease} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {captureInstanceSourceReferences} from './instance-source-references.ts';
import {captureRecoveryRoutineCatalog} from './recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from './recovery-schema-catalog.ts';
type Row=Readonly<Record<string,string|null>>;
type Source=Readonly<{source:string;columns:readonly string[];excluded:readonly string[];types:Readonly<Record<string,string>>;primaryKey:readonly string[];rows:readonly Row[]}>;
function require(value:unknown):asserts value{if(!value)throw Error('MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED');}
const quote=(value:string)=>'"'+value.replaceAll('"','""')+'"';
// Capture the unchanged reviewed business projection under the exact new source
// identity. Registration does not authorize a restore or production reopening.
// Provider account recovery and completed-backup acceptance remain separate.
export async function captureManagedProviderInstanceSources(input:Readonly<{client:pg.Client;businessId:string;migrations:readonly Readonly<{version:string;name:string}>[];captureArtifact?:(snapshot:RecoveryBackupSnapshot,signal:AbortSignal)=>Promise<void>}>,signal:AbortSignal,expectedSourceVersion:168|169|170|171|172|173|174|175|176,mode:'registered'|'candidate'='registered'){
 const selectedInventory=(expectedSourceVersion===174||expectedSourceVersion===175||expectedSourceVersion===176)?unclassified173RecoveryInventory:(expectedSourceVersion===171||expectedSourceVersion===172||expectedSourceVersion===173)?periodClosing168RecoveryInventory:inventory;
 let stage='identity',checkStage:string|null=null,observedCatalog:Readonly<{routines:Awaited<ReturnType<typeof captureRecoveryRoutineCatalog>>;schema:Awaited<ReturnType<typeof captureRecoverySchemaCatalog>>}>|undefined;try{const sourceProfile=expectedSourceVersion===176&&resolutionReference176History(input.migrations)&&(mode==='candidate'?process.env.CREST_ENV==='test':resolutionReference176RecoveryCatalog.registered)?resolutionReference176RecoveryCatalog:expectedSourceVersion===175&&currentAccounting175History(input.migrations)&&(mode==='candidate'?process.env.CREST_ENV==='test':currentAccounting175RecoveryCatalog.registered)?currentAccounting175RecoveryCatalog:expectedSourceVersion===174&&unclassified174History(input.migrations)&&(mode==='candidate'?process.env.CREST_ENV==='test':unclassified174RecoveryCatalog.registered)?unclassified174RecoveryCatalog:expectedSourceVersion===173&&currentClosingExport173History(input.migrations)&&(mode==='candidate'?process.env.CREST_ENV==='test':currentClosingExport173RecoveryCatalog.registered)?currentClosingExport173RecoveryCatalog:expectedSourceVersion===172&&currentPeriodClosing172History(input.migrations)&&(mode==='candidate'?process.env.CREST_ENV==='test':currentPeriodClosing172RecoveryCatalog.registered)?currentPeriodClosing172RecoveryCatalog:expectedSourceVersion===171&&currentPeriodClosing171History(input.migrations)&&currentPeriodClosing171RecoveryCatalog.registered?currentPeriodClosing171RecoveryCatalog:expectedSourceVersion===170&&currentBusinessExport170History(input.migrations)&&(mode==='candidate'?process.env.CREST_ENV==='test':currentBusinessExport170RecoveryCatalog.registered)?(mode==='candidate'?currentBusinessExport170HeldRecoveryCatalog:currentBusinessExport170RecoveryCatalog):managedBackup169History(input.migrations)?managedBackup169SourceProfile:managedProvider168History(input.migrations)?managedProvider168SourceProfile:undefined;require(sourceProfile&&sourceProfile.sourceSchemaVersion===expectedSourceVersion);
 stage='reader';await verifyRecoveryBackupReader(input.client,input.migrations);
 return await withRecoveryBackupLease(input.client,input.businessId,signal,async lease=>{
  const captured=await lease.capture(async(snapshot,signal)=>{
   stage='inventory';require(snapshot.databaseRole==='crest_backup_reader'&&selectedInventory.length===((expectedSourceVersion===174||expectedSourceVersion===175||expectedSourceVersion===176)?252:(expectedSourceVersion===171||expectedSourceVersion===172||expectedSourceVersion===173)?243:242)&&new Set(selectedInventory.map(row=>row.source)).size===selectedInventory.length);
   const tables=(await snapshot.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);require(isDeepStrictEqual(tables,selectedInventory.map(row=>row.source)));
   for(const sql of ["SET LOCAL timezone='UTC'","SET LOCAL datestyle='ISO, YMD'",'SET LOCAL extra_float_digits=3',"SET LOCAL intervalstyle='postgres'","SET LOCAL bytea_output='hex'"])await snapshot.query(sql);
   const sources:Source[]=[];let recordCount=0,total=0;
   for(const expected of selectedInventory){
    stage='columns';signal.throwIfAborted();const metadata=(await snapshot.query("SELECT a.attname AS name,pg_catalog.format_type(a.atttypid,a.atttypmod) AS type FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid WHERE a.attrelid=$1::regclass AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum",[expected.source])).rows;
    require(isDeepStrictEqual(metadata.map(row=>row.name).sort(),[...expected.columns,...expected.excluded].sort()));
    const types:Record<string,string>={};for(const column of expected.columns){const row=metadata.find(row=>row.name===column);require(row&&typeof row.type==='string');types[column]=row.type;}
    const keys=(await snapshot.query('SELECT a.attname AS name FROM pg_catalog.pg_index i JOIN pg_catalog.pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) WHERE i.indrelid=$1::regclass AND i.indisprimary ORDER BY array_position(i.indkey::smallint[],a.attnum)',[expected.source])).rows.map(row=>row.name as string);require(keys.length>0&&keys.every(key=>expected.columns.includes(key)));
    stage='rows';const rows:Row[]=[],projection=expected.columns.map(column=>quote(column)+'::text AS '+quote(column)).join(','),relation=expected.source.split('.').map(quote).join('.');
    await snapshot.query('DECLARE crest_workspace167_instance_source NO SCROLL CURSOR FOR SELECT '+projection+' FROM ONLY '+relation+' ORDER BY '+keys.map(quote).join(','));
    try{for(;;){signal.throwIfAborted();const page=(await snapshot.query('FETCH FORWARD 256 FROM crest_workspace167_instance_source')).rows;if(!page.length)break;require(page.length<=256);
     for(const raw of page){require(isDeepStrictEqual(Object.keys(raw),expected.columns));const row:Record<string,string|null>={};for(const column of expected.columns){const value=raw[column];require(value===null||typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value);row[column]=value;total+=value===null?1:Buffer.byteLength(value);require(total<=67108864);}rows.push(Object.freeze(row));recordCount++;require(recordCount<=100000);}
    }}finally{await snapshot.query('CLOSE crest_workspace167_instance_source');}
    sources.push(Object.freeze({...expected,types:Object.freeze(types),primaryKey:Object.freeze(keys),rows:Object.freeze(rows)}));
   }
   stage='references';const references=await captureInstanceSourceReferences(snapshot,signal,expectedSourceVersion===176?'resolution176':expectedSourceVersion===175?'accounting175':expectedSourceVersion===174?'unclassified174':(expectedSourceVersion===171||expectedSourceVersion===172||expectedSourceVersion===173)?'closing171':'workspace167');stage='catalog';const routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal);
   observedCatalog={routines,schema};require(routines.routineCount===sourceProfile.routineCount&&routines.sha256===sourceProfile.routineSha256&&schema.objectCount===sourceProfile.schemaObjectCount&&schema.sha256===sourceProfile.schemaSha256);
   stage='financial';const financial=(await captureRecoveryFinancialControls(snapshot,signal,'workspace167').catch(error=>{checkStage=typeof error.stage==='string'&&['snapshot','amount_columns','cent_totals','source_events','funding_roots','funding_ranges','journal_lines','journal_entries','trial_balance','manifest'].includes(error.stage)?error.stage:null;throw error;})).forRecoveryTools();stage='database';const database=(await captureRecoveryDatabaseInventory(snapshot,signal)).forRecoveryTools();stage='originals';const originals=(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools();stage='artifact';await input.captureArtifact?.(snapshot,signal);signal.throwIfAborted();return Object.freeze({sources:Object.freeze(sources),recordCount,references,routines,schema,database,financial,originals});
  });await lease.assertHeld();
  const data=Object.freeze({profile:'crest.private-managed-provider-instance.v1' as const,sourceSchemaVersion:sourceProfile.sourceSchemaVersion,registered:mode==='registered'&&sourceProfile.registered,snapshot:captured.snapshot,...captured.value,normalRecoveryAdmission:mode==='registered'&&sourceProfile.registered,completeBackup:false as const});
  return Object.freeze({forRecoveryTools:()=>data,toJSON:()=>{throw Error('PRIVATE_INSTANCE_SOURCE_NOT_SERIALIZABLE');}});
 });}catch(error){throw Object.assign(Error('MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED'),{stage,observedCatalog,checkStage:checkStage??(typeof error==='object'&&error!==null&&'stage' in error&&typeof error.stage==='string'&&['snapshot','amount_columns','cent_totals','source_events','funding_roots','funding_ranges','journal_lines','journal_entries','trial_balance','manifest'].includes(error.stage)?error.stage:null)});}finally{await input.client.end().catch(()=>{});}
}
