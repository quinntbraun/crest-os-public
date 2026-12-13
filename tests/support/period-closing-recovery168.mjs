import {publishPeriodClose146Original} from './period-close146-originals.mjs';
import {exerciseClosingOriginals168} from './period-closing-originals168.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {readFile,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import pg from 'pg';
import {keyPair,privateWorkspace,postgresTool,recoveryCluster,run} from './recovery-drill.mjs';
import {createPeriodClosing168RecoveryCapture} from '../../src/tooling/period-closing168-recovery.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryDatabaseInventory} from '../../src/tooling/recovery-database-inventory.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {recoveryDatabaseEndpoint} from '../../src/tooling/recovery-database-endpoint.ts';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const withoutSnapshot=value=>Object.fromEntries(Object.entries(value).filter(([key])=>key!=='snapshotId'));
// Synthetic whole-database preservation only: no runtime activation, provider
// acceptance, original-file restore or off-laptop recovery claim.
export async function exercisePeriodClosingRecovery168({sandbox,finance,owner,admin,target,businessId,quiesceSource}){
 let stage='workspace',destination,restoreAdmin,workspace,replayPreserved=false;const containers=new Set(),logins=[];
 const signal=new AbortController().signal;
 try{
  workspace=await privateWorkspace();const keys=await keyPair(workspace),root=new URL('../../',import.meta.url),pins=JSON.parse(await readFile(new URL('release/toolchain.json',root),'utf8')),age=fileURLToPath(new URL('.local/tools/recovery/age/age'+(process.platform==='win32'?'.exe':''),root));
  async function reader(database,superuser){
   const role='closing_backup_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
   await superuser.query(`CREATE ROLE "${role}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);logins.push({superuser,role});
   await superuser.query(`GRANT crest_backup_reader TO "${role}" WITH INHERIT FALSE,SET TRUE`);
   const url=new URL(database);url.username=role;url.password=password;const client=new pg.Client({connectionString:url.toString()});await client.connect();await client.query('SET ROLE crest_backup_reader');return {client,url:url.toString()};
  }
  function launch(command,args,environment){
   if(command==='age')return spawn(age,args,{env:{...environment,NODE_ENV:'test'},stdio:['pipe','pipe','pipe'],windowsHide:true});
   assert.equal(command,'pg_dump');const name='crest-closing-dump-'+randomUUID();containers.add(name);const env={...environment,NODE_ENV:'test',...(process.platform==='win32'?{PGHOST:'host.docker.internal'}:{})};
   return spawn(process.env.CREST_TEST_DOCKER_EXECUTABLE??'docker',['run','--rm','--name',name,...(process.platform==='win32'?[]:['--network','host']),...Object.keys(env).filter(k=>k.startsWith('PG')).flatMap(k=>['--env',k]),pins.testDatabaseImage,'pg_dump',...args],{env,stdio:['pipe','pipe','pipe'],windowsHide:true});
  }
  stage='publishedOriginal';const current=(await admin.query('SELECT active_epoch FROM crest_private.business_recovery_authorities WHERE business_id=$1',[businessId])).rows[0],original=await publishPeriodClose146Original({sandbox,target,finance,owner:{...owner,epoch:current.active_epoch},pixelSize:1});
  stage='quiesce';const sourceRuntime=process.env.CREST_CLOSING_LINUX_EXCLUSION==='1'?await quiesceSource():undefined;stage='capture';const source=await reader(target,admin),migrations=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  const originalEndpoint=await recoveryDatabaseEndpoint(source.client,sql=>source.client.query(sql));
  const result=await createPeriodClosing168RecoveryCapture(launch)({environment:'test',client:source.client,businessId,connectionString:source.url,workspace,recipient:keys.recipient,migrations},signal),evidence=result.forRecoveryTools();assert.throws(()=>JSON.stringify(result));assert.equal(evidence.observation.profile,'crest.period-closing-recovery-observation.v3');assert.equal(evidence.observation.schemaRuntimeMemberships.excludedCount,0);assert.equal(evidence.observation.sourceEndpoint,originalEndpoint);
  async function decrypt(artifact){const encrypted=await readFile(artifact.path);assert.equal(encrypted.length,artifact.ciphertext.byteSize);assert.equal(sha(encrypted),artifact.ciphertext.sha256);const plain=await run(age,['--decrypt','--identity',keys.path],{input:encrypted});assert.equal(plain.length,artifact.plaintext.byteSize);assert.equal(sha(plain),artifact.plaintext.sha256);return plain;}
  stage='originalArchives';const originalProof=await exerciseClosingOriginals168({capture:result,original,workspace,keys,age,launch,signal,businessId,sourceRuntime});
  async function roundTrip(evidence){
  stage='authenticate';const metadata=await decrypt(evidence.bundle.encryptedInventory),observation=await decrypt(evidence.sealedObservation);
  try{assert.deepEqual(JSON.parse(metadata),{profile:'crest.private-database-recovery-metadata.v2',databaseInventory:evidence.bundle.inventory,originalInventory:evidence.bundle.originalInventory,financialControls:evidence.bundle.financialControls});assert.deepEqual(JSON.parse(observation),evidence.observation);assert.equal(sha(observation),evidence.observationSha256);}finally{metadata.fill(0);observation.fill(0);}
  stage='freshCluster';destination=await recoveryCluster();const restored=await destination.database();restoreAdmin=new pg.Client({connectionString:restored});await restoreAdmin.connect();
  stage='closedRoles';const inventory=evidence.bundle.inventory;assert.equal(new Set(inventory.roleCreationOrder).size,inventory.roles.length);
  for(const name of inventory.roleCreationOrder){assert.match(name,/^crest_[a-z_]+$/);const role=inventory.roles.find(r=>r.rolname===name);assert(role&&!role.rolsuper&&!role.rolinherit&&!role.rolcreaterole&&!role.rolcreatedb&&!role.rolcanlogin&&!role.rolreplication&&role.rolbypassrls===(name==='crest_backup_reader')&&role.rolconnlimit===-1&&role.rolconfig===null);await restoreAdmin.query(`CREATE ROLE "${name}" NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION ${name==='crest_backup_reader'?'BYPASSRLS':'NOBYPASSRLS'}`);}
  stage='restore';const dump=await decrypt(evidence.bundle.database);try{assert.equal(dump.subarray(0,5).toString(),'PGDMP');await postgresTool('pg_restore',restored,['--exit-on-error','--single-transaction'],dump);}finally{dump.fill(0);}
  stage='compare';const recovered=await reader(restored,restoreAdmin);
  await withRecoveryBackupLease(recovered.client,businessId,signal,lease=>lease.capture(async snapshot=>{
   stage='inventoryCapture';const actual=(await captureRecoveryDatabaseInventory(snapshot,signal)).forRecoveryTools();
   stage='tableComparison';assert.deepEqual(actual.tables,inventory.tables);stage='roleComparison';assert.deepEqual(actual.roles,inventory.roles);assert.deepEqual(actual.roleCreationOrder,inventory.roleCreationOrder);stage='extensionComparison';assert.deepEqual(actual.extensions,inventory.extensions);
   stage='routineComparison';assert.deepEqual(await captureRecoveryRoutineCatalog(snapshot,signal),evidence.observation.routines);stage='schemaComparison';assert.deepEqual(await captureRecoverySchemaCatalog(snapshot,signal),evidence.observation.schema);
   stage='financialComparison';
   assert.deepEqual(withoutSnapshot((await captureRecoveryFinancialControls(snapshot,signal,'workspace167')).forRecoveryTools()),withoutSnapshot(evidence.bundle.financialControls));
  }));
  await restoreAdmin.end();restoreAdmin=undefined;await destination.close();destination=undefined;
  }
  await roundTrip(evidence);let retiredCredentialBackupRestored=false;
  if(sourceRuntime){stage='retiredCapture';const retiredSource=await reader(target,admin),retiredCapture=await createPeriodClosing168RecoveryCapture(launch)({environment:'test',client:retiredSource.client,businessId,connectionString:retiredSource.url,workspace,recipient:keys.recipient,migrations},signal),retired=retiredCapture.forRecoveryTools();assert.equal(retired.observation.profile,'crest.period-closing-recovery-observation.v3');assert(retired.observation.schemaRuntimeMemberships.excludedCount>=3);assert.equal(retired.observation.sourceEndpoint,originalEndpoint);assert.equal(retired.observation.schemaRuntimeMemberships.unprojectedObjectCount-retired.observation.schemaRuntimeMemberships.excludedCount,retired.observation.schema.objectCount);await roundTrip(retired);retiredCredentialBackupRestored=true;}
  assert(BigInt(evidence.observation.closes.rows)>=8n);
  return {retiredCredentialBackupRestored,encryptedDatabaseAuthenticated:true,encryptedInventoryAuthenticated:true,independentClusterRestored:true,allTableRowsAndProtectionsPreserved:true,routineAndSchemaCatalogsPreserved:true,financialControlsPreserved:true,applicationSourceCount:243,retainedClosingCount:Number(evidence.observation.closes.rows),originalArchive:originalProof,originalFilesRestored:false,offLaptopRestore:false,normalRecoveryAdmission:false,realUseReady:false};
 // eslint-disable-next-line preserve-caught-error -- Assertion errors can contain private rows; retain only fixed stages.
 }catch(error){if(workspace&&stage==='originalArchives'&&process.env.CREST_CLOSING_POINT_REPLAY==='1'){await writeFile(new URL('../../.local/closing-point-replay168.json',import.meta.url),JSON.stringify({workspace,requestPath:workspace+'/cold-originals-request.json'})+'\n',{mode:0o600});replayPreserved=true;}const diagnostic=typeof error.message==='string'&&/^PERIOD_CLOSING_RECOVERY_REQUIRED(?::[a-z]+)?$/.test(error.message)?error.message:null;const sourceFrames=[...String(error.stack??'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.(?:ts|mjs):(\d+):/g)].map(m=>({module:m[1],line:Number(m[2])}));console.log(JSON.stringify({closingRecoveryStage:stage,diagnostic,sourceFrames}));throw Error('PERIOD_CLOSING_RECOVERY168_REVIEW_REQUIRED:'+stage,{cause:{stage,diagnostic}});}finally{
  for(const {superuser,role} of logins.reverse())await superuser.query(`DROP ROLE "${role}"`).catch(()=>{});
  await restoreAdmin?.end().catch(()=>{});await destination?.close();for(const name of containers)await run('docker',['rm','--force',name]).catch(()=>{});if(workspace&&!replayPreserved)await rm(workspace,{recursive:true,force:true});
 }
}
