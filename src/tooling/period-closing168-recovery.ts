import 'server-only';
import pg from 'pg';
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
import {recoveryDatabaseEndpoint} from './recovery-database-endpoint.ts';
import {verifyRecoveryBackupReader} from './recovery-backup-reader.ts';
import {withRecoveryBackupLease} from './recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from './recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from './recovery-schema-catalog.ts';
import {captureInactiveRecoverySchemaRuntimeMemberships,recoverySchemaRuntimeMembershipNames} from './recovery-schema-runtime-memberships.ts';
import {createRecoveryDatabaseBundle,createRecoveryFileEncryption} from './recovery-database-capture.ts';
import type {RecoveryCaptureLauncher} from './recovery-database-capture.ts';
import {periodClosing168RecoveryInventory as inventory} from './period-closing168-recovery-inventory.ts';
import type {captureRecoveryOriginalInventory} from './recovery-original-inventory.ts';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_RECOVERY_REQUIRED');}
type Originals=ReturnType<Awaited<ReturnType<typeof captureRecoveryOriginalInventory>>['forRecoveryTools']>;
type OriginalContext=Readonly<{kind:'periodClosing168';businessId:string;snapshotId:string;originals:Originals;databaseCiphertextSha256:string;inventoryCiphertextSha256:string}>;
const originalContexts=new WeakMap<object,OriginalContext>();
// Only a successful canonical capture can mint this binding; copied evidence
// and arbitrary inventories cannot authorize original/retained file archives.
export function periodClosing168OriginalContext(value:unknown){return value&&typeof value==='object'?originalContexts.get(value):undefined;}
type Input=Readonly<{environment:'test';client:pg.Client;businessId:string;connectionString:string;workspace:string;recipient:string;migrations:readonly Readonly<{version:string;name:string}>[]}>;
// Held, synthetic-only capture. Observe the complete candidate without changing
// registered167 identities, accepting an observed catalog, or activating168.
export function createPeriodClosing168RecoveryCapture(launch:RecoveryCaptureLauncher){
 const capture=createRecoveryDatabaseBundle(launch),encrypt=createRecoveryFileEncryption(launch);
 return async(input:Input,external:AbortSignal)=>{
  let stage='input';
  try{
   require(input.environment==='test'&&input.client instanceof pg.Client&&input.migrations.length===167&&input.migrations.at(-1)?.version==='20270527185000'&&input.migrations.at(-1)?.name==='owner_workspace');
   const request=Object.freeze({...input,migrations:Object.freeze(input.migrations.map(row=>Object.freeze({...row})))});stage='reader';await verifyRecoveryBackupReader(request.client,request.migrations);
   return await withRecoveryBackupLease(request.client,request.businessId,external,async lease=>{
    const captured=await lease.capture(async(snapshot,signal)=>{
     stage='inventory';const tables=(await snapshot.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(r=>r.source);
     require(inventory.length===243&&isDeepStrictEqual(tables,inventory.map(s=>s.source)));
     for(const source of inventory){signal.throwIfAborted();const columns=(await snapshot.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attname COLLATE "C"',[source.source])).rows.map(r=>r.attname);require(isDeepStrictEqual(columns,[...source.columns,...source.excluded].sort()));}
     stage='catalogs';const routines=await captureRecoveryRoutineCatalog(snapshot,signal),unprojected=await captureRecoverySchemaCatalog(snapshot,signal),projection=await captureInactiveRecoverySchemaRuntimeMemberships(snapshot,signal),schema=projection?await captureRecoverySchemaCatalog(snapshot,signal,undefined,projection):unprojected;
     const schemaRuntimeMemberships=Object.freeze({profile:'crest.inactive-runtime-schema-memberships.v1' as const,excludedCount:projection?recoverySchemaRuntimeMembershipNames(projection,snapshot).length:0,unprojectedObjectCount:unprojected.objectCount,unprojectedSha256:unprojected.sha256});require(unprojected.objectCount-schemaRuntimeMemberships.excludedCount===schema.objectCount);
     stage='bundle';const bundle=await capture({environment:'test',connectionString:request.connectionString,rootCertificate:null,workspace:request.workspace,recipient:request.recipient,snapshot},signal),data=bundle.forRecoveryTools();
     require(data.database.profile==='crest.encrypted-database-capture.v1'&&data.database.snapshotId===snapshot.id&&data.inventory.snapshotId===snapshot.id&&data.financialControls.snapshotId===snapshot.id&&data.originalInventory.snapshotId===snapshot.id);
     const closes=data.inventory.tables.find(t=>t.schema==='crest'&&t.name==='accounting_period_closes');require(closes&&closes.rls&&closes.forced_rls&&closes.owner==='crest_schema_owner');
     const sourceEndpoint=await recoveryDatabaseEndpoint(request.client,sql=>snapshot.query(sql));
     const observation=Object.freeze({profile:'crest.period-closing-recovery-observation.v3' as const,sourceEndpoint,candidateVersion:168 as const,registeredSourceSchemaVersion:167 as const,snapshotId:snapshot.id,declaredApplicationSources:243,businessSources:221,routines,schema,schemaRuntimeMemberships,closes:Object.freeze({rows:closes.rowCount,rowMultisetSha256:closes.rowMultisetSha256}),databaseCiphertext:data.database.ciphertext,inventoryCiphertext:data.encryptedInventory.ciphertext,catalogRegistered:false as const,normalRecoveryAdmission:false as const,completeBackup:false as const});
     const bytes=Buffer.from(JSON.stringify(observation)+'\n');let sealed;try{sealed=await encrypt({workspace:request.workspace,recipient:request.recipient,bytes},signal);}finally{bytes.fill(0);}
     const evidence=Object.freeze({observationSha256:createHash('sha256').update(JSON.stringify(observation)+'\n').digest('hex'),observation,sealedObservation:sealed.forRecoveryTools(),bundle:Object.freeze({...data,database:data.database}),normalRecoveryAdmission:false as const,completeBackup:false as const});
     require(data.originalInventory.heldCandidate==='periodClosing168');const envelope=Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw Error('PERIOD_CLOSING_RECOVERY_PRIVATE');}});originalContexts.set(envelope,Object.freeze({kind:'periodClosing168',businessId:request.businessId,snapshotId:snapshot.id,originals:data.originalInventory,databaseCiphertextSha256:data.database.ciphertext.sha256,inventoryCiphertextSha256:data.encryptedInventory.ciphertext.sha256}));return envelope;
    });await lease.assertHeld();return captured.value;
   });
  }catch{await input.client?.end().catch(()=>{});throw Error('PERIOD_CLOSING_RECOVERY_REQUIRED:'+stage);}
 };
}
