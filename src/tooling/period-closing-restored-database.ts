import 'server-only';
import pg from 'pg';
import {readFile,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {verifiedPeriodClosing168PreparedData} from './period-closing-data-restore.ts';
import {hashRecoveryReleaseFile} from './recovery-release-files.ts';
import {parseRecoveryJson} from './recovery-json.ts';
import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {withRecoveryBackupLease} from './recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from './recovery-backup-reader.ts';
import {captureRecoveryDatabaseInventory} from './recovery-database-inventory.ts';
import {captureRecoveryOriginalInventory} from './recovery-original-inventory.ts';
import {captureRecoveryFinancialControls} from './recovery-financial-controls.ts';
import {captureRecoveryRoutineCatalog} from './recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from './recovery-schema-catalog.ts';
import {recoveryDatabaseEndpoint} from './recovery-database-endpoint.ts';
import {periodClosingObservationSource} from './period-closing-observation-source.ts';

type Comparison=Readonly<{pointId:string;businessId:string;endpoint:string;sourceDatabase:string;sourceEndpoint:string|null;migrations:readonly Readonly<{version:string;name:string}>[];tables:ReturnType<Awaited<ReturnType<typeof captureRecoveryDatabaseInventory>>['forRecoveryTools']>['tables'];routines:Awaited<ReturnType<typeof captureRecoveryRoutineCatalog>>;schema:Awaited<ReturnType<typeof captureRecoverySchemaCatalog>>}>;
const comparisons=new WeakMap<object,Comparison>();
export function verifiedPeriodClosing168RestoredComparison(value:unknown){const result=value&&typeof value==='object'?comparisons.get(value):undefined;require(result);return result;}

function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_RESTORED_DATABASE_REQUIRED');}
function row(value:unknown){require(value&&typeof value==='object'&&!Array.isArray(value));return value as Record<string,unknown>;}
const withoutSnapshot=(value:Record<string,unknown>)=>Object.fromEntries(Object.entries(value).filter(([key])=>key!=='snapshotId'));
// Read-only verification after a separately authorized database application.
// Observed candidate catalogs are compared, never registered or approved here.
export async function verifyPeriodClosing168RestoredDatabase(input:Readonly<{prepared:unknown;client:pg.Client;registrySource:string}>,external:AbortSignal){
 const client=input.client,signal=AbortSignal.any([external,AbortSignal.timeout(900000)]);
 try{
  signal.throwIfAborted();require(client instanceof pg.Client);const source=verifiedPeriodClosing168PreparedData(input.prepared),registrySource=input.registrySource;
  require(typeof registrySource==='string'&&Buffer.byteLength(registrySource)<=1048576&&createHash('sha256').update(registrySource).digest('hex')===source.binding.baseMigrationRegistrySha256);
  const registry=parseRecoveryJson(registrySource,1048576);require(exact(registry,['schemaVersion','migrations'])&&registry.schemaVersion===1&&Array.isArray(registry.migrations)&&registry.migrations.length===167);
  const migrations=registry.migrations.map(value=>{require(exact(value,['version','file','sha256'])&&typeof value.version==='string'&&/^\d{14}$/.test(value.version)&&typeof value.file==='string'&&new RegExp('^'+value.version+'_[a-z0-9_]+\\.sql$').test(value.file)&&typeof value.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.sha256));return Object.freeze({version:value.version,name:value.file.slice(15,-4)});});
  const files=[{path:source.databasePath,...source.database},{path:source.metadataPath,...source.metadata},{path:source.observationPath,...source.observation}];
  async function checkFiles(){for(const file of files){const info=await lstat(file.path);require(info.isFile()&&!info.isSymbolicLink()&&(process.platform!=='linux'||((info.mode&0o077)===0&&(info.uid===0||info.uid===process.getuid!()))));const actual=await hashRecoveryReleaseFile(file.path,signal);require(actual.byteSize===file.byteSize&&actual.sha256===file.sha256);}}
  await checkFiles();
  async function json(file:typeof files[number]){const bytes=await readFile(file.path);try{require(bytes.length===file.byteSize&&createHash('sha256').update(bytes).digest('hex')===file.sha256);const text=bytes.toString('utf8');require(Buffer.from(text).equals(bytes));return row(parseRecoveryJson(text));}finally{bytes.fill(0);}}
  const metadata=await json(files[1]!),observation=await json(files[2]!),inventory=row(metadata.databaseInventory),originals=row(metadata.originalInventory),financial=row(metadata.financialControls);
  const sourceEndpoint=periodClosingObservationSource(observation),sourceDatabase=inventory.database;require(typeof sourceDatabase==='string'&&sourceDatabase.length>0&&sourceDatabase.length<=63&&!/[\p{Cc}\p{Cf}]/u.test(sourceDatabase));
  return await withRecoveryBackupLease(client,source.binding.businessId,signal,async lease=>{
   await verifyRecoveryBackupReader(client,migrations);
   const captured=await lease.capture(async snapshot=>({database:(await captureRecoveryDatabaseInventory(snapshot,lease.signal)).forRecoveryTools(),originals:(await captureRecoveryOriginalInventory(snapshot,lease.signal)).forRecoveryTools(),financial:(await captureRecoveryFinancialControls(snapshot,lease.signal,'workspace167')).forRecoveryTools(),routines:await captureRecoveryRoutineCatalog(snapshot,lease.signal),schema:await captureRecoverySchemaCatalog(snapshot,lease.signal),endpoint:await recoveryDatabaseEndpoint(client,sql=>snapshot.query(sql))})),current=captured.value;
   // Login memberships are references for credential rotation, not restored
   // state. Compare closed application roles; never require old logins back.
   for(const key of ['tables','roles','roleCreationOrder','extensions','rowCount','fingerprint','sequenceValuesTransactional'] as const)require(isDeepStrictEqual(current.database[key],inventory[key]));
   require(isDeepStrictEqual(withoutSnapshot(current.originals),withoutSnapshot(originals))&&isDeepStrictEqual(withoutSnapshot(current.financial),withoutSnapshot(financial))&&isDeepStrictEqual(current.routines,observation.routines)&&isDeepStrictEqual(current.schema,observation.schema));
   const closes=current.database.tables.find(table=>table.schema==='crest'&&table.name==='accounting_period_closes'),expectedCloses=row(observation.closes);require(closes&&closes.rowCount===expectedCloses.rows&&closes.rowMultisetSha256===expectedCloses.rowMultisetSha256);
   await checkFiles();await lease.assertHeld();
   const evidence=Object.freeze({profile:'crest.held-period-closing168-restored-database.v1' as const,tableCount:current.database.tables.length,applicationSourceCount:current.database.tables.filter(table=>table.schema==='crest'||table.schema==='crest_private').length,retainedClosingCount:closes.rowCount,exactTableContentsVerified:true as const,exactFinancialComparisonsVerified:true as const,originalInventoryVerified:true as const,routineAndSchemaCatalogsCompared:true as const,migrationNamesVerified:true as const,destinationIsolationVerified:false as const,normalRecoveryAdmission:false as const,runtimeActivated:false as const,completeBackup:false as const});
   const result=Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw Error('PERIOD_CLOSING_RESTORED_DATABASE_PRIVATE');}});comparisons.set(result,Object.freeze({pointId:source.binding.pointId,businessId:source.binding.businessId,endpoint:current.endpoint,sourceDatabase,sourceEndpoint,migrations:Object.freeze(migrations),tables:current.database.tables,routines:current.routines,schema:current.schema}));return result;
  });
 }catch{throw Error('PERIOD_CLOSING_RESTORED_DATABASE_REQUIRED');}finally{if(client instanceof pg.Client)await client.end().catch(()=>{});}
}
