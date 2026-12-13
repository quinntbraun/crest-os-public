import {statementCsv184RecoveryCatalog} from '../../src/tooling/statement-csv184-catalog.ts';
import {settlementClose183RecoveryCatalog} from '../../src/tooling/settlement-close183-catalog.ts';
import {physicalMoney182RecoveryCatalog} from '../../src/tooling/physical-money182-catalog.ts';
import {reviewedBooks181RecoveryCatalog} from '../../src/tooling/reviewed-books181-catalog.ts';
import {fieldService180RecoveryCatalog} from '../../src/tooling/field-service180-catalog.ts';
import {checkedReports179RecoveryCatalog} from '../../src/tooling/checked-reports179-catalog.ts';
import { operations178RecoveryCatalog } from '../../src/tooling/operations178-catalog.ts';
import { ownerOperations177RecoveryCatalog } from '../../src/tooling/owner-operations177-catalog.ts';
import {resolutionReference176RecoveryCatalog} from '../../src/tooling/resolution-reference176-catalog.ts';
import {currentClosingExport173RecoveryCatalog} from '../../src/tooling/current-closing-export173-catalog.ts';
import {currentPeriodClosing172RecoveryCatalog} from '../../src/tooling/current-period-closing172-catalog.ts';
import {currentPeriodClosing171RecoveryCatalog} from '../../src/tooling/current-period-closing171-catalog.ts';
// Independent-process registered152 recovery. Never a production apply command.
import assert from 'node:assert/strict';
import pg from 'pg';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {join} from 'node:path';
import {postgresTool} from './recovery-drill.mjs';
import {verifyRecoveryRestoredDatabase} from '../../src/tooling/recovery-restored-database.ts';
import {verifyRecoveryRestoredFinance} from '../../src/tooling/recovery-restored-finance.ts';
import {verifyRecoveryRestoredAccountControls} from '../../src/tooling/recovery-restored-account-controls.ts';
import {fenceRestoredDatabase} from '../../src/tooling/recovery-restored-fence.ts';
import {createRecoveryObjectDestination} from '../../src/tooling/recovery-object-destination.ts';
import {applyRecoveryObjects} from '../../src/tooling/recovery-object-apply.ts';
import {recoveryObjectJournalFixture} from './recovery-object-journal-fixture.mjs';
import {preparedRecoveryApplication,preparedRecoveryFileWorker} from '../../src/tooling/recovery-run-restore.ts';
import {verifiedRecoveryReleaseFile} from '../../src/tooling/recovery-database-capture.ts';
import {createRecoveryImageIdentityVerifier} from '../../src/tooling/recovery-image-identity.ts';
import {currentBusinessExport170RecoveryCatalog} from '../../src/tooling/current-business-export170-catalog.ts';
const signal=()=>new AbortController().signal;
export async function restoreRegisteredOwnerRun({input,result,prepared,target,destination,client}){
 assert.equal(process.env.CREST_ENV,'test');assert([152,153,154,155,156,157,161,162,163,164,165,166,167,170,171,172,173,176,177,178,179,180,181,182,183,184].includes(input.expected.sourceSchemaVersion));assert.equal(typeof input.actualImage,'boolean');
 const application=preparedRecoveryApplication(result),image=verifiedRecoveryReleaseFile(application.archive);
 assert.equal(image.kind,'image');assert.equal(image.release.appReleaseId,input.expected.appReleaseId);assert.equal(image.release.containerImageId,application.buildManifest.containerImageId);assert.throws(()=>preparedRecoveryApplication({...result}));
 let imageIdentityVerification=null;
 let fileWorkerRecoveryVerification=null;
 if(input.actualImage){
  // The restore result authenticates the exact archive before import. Inspection
  // verifies embedded compiled/file identity in an isolated probe, never a service.
  execFileSync('docker',['image','load','--input',image.path],{stdio:'pipe',timeout:120000,maxBuffer:1048576,windowsHide:true});
  const verified=await createRecoveryImageIdentityVerifier(args=>spawn('docker',args,{stdio:['pipe','pipe','pipe'],windowsHide:true}))({archive:application.archive,buildManifest:application.buildManifest},signal());
  imageIdentityVerification=verified.forRecoveryTools();assert.equal(imageIdentityVerification.compiledAndFileIdentityVerified,true);assert.equal(imageIdentityVerification.runtimeActivated,false);
 }
 if(input.fileWorker){
  assert.equal(input.actualImage,true);const owned=preparedRecoveryFileWorker(result),manifest=owned.manifest,workerImage=verifiedRecoveryReleaseFile(owned.imageArchive),workerSource=verifiedRecoveryReleaseFile(owned.sourceArchive);
  assert.throws(()=>preparedRecoveryFileWorker({...result}));assert.equal(workerImage.kind,'image');assert.equal(workerSource.kind,'source');assert.equal(workerImage.release.containerImageId,manifest.workerImageId);assert.equal(workerImage.sha256,manifest.archive.sha256);assert.equal(workerSource.sha256,manifest.sourceArchive.sha256);
  execFileSync('docker',['image','load','--input',workerImage.path],{stdio:'pipe',timeout:120000,maxBuffer:1048576,windowsHide:true});
  const workerBuild={...application.buildManifest,containerImageId:manifest.workerImageId,imageArchive:{...manifest.archive,file:'crest-os-image.tar'},distributionDigest:'sha256:'+manifest.archive.sha256};
  const identity=(await createRecoveryImageIdentityVerifier(args=>spawn('docker',args,{stdio:['pipe','pipe','pipe'],windowsHide:true}))({archive:owned.imageArchive,buildManifest:workerBuild},signal())).forRecoveryTools();assert.equal(identity.compiledAndFileIdentityVerified,true);
  const receipt=JSON.parse(execFileSync('docker',['run','--rm','--pull=never','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--user','node','--entrypoint','node',manifest.workerImageId,'-e',"process.stdout.write(require('node:fs').readFileSync('/opt/crest-file-worker/build-receipt.json'))"],{encoding:'utf8',timeout:30000,maxBuffer:65536,windowsHide:true}));assert.deepEqual(receipt,manifest.runtimeReceipt);
  const check=execFileSync(process.execPath,['--test','--test-concurrency=1','--test-reporter=tap','tests/integration/file-worker-runtime.test.mjs'],{env:{...process.env,CREST_TEST_DOCKER_EXECUTABLE:process.env.CREST_TEST_DOCKER_EXECUTABLE??'docker',CREST_FILE_WORKER_IMAGE_ID:manifest.workerImageId,CREST_IMAGE_ID:application.buildManifest.containerImageId},encoding:'utf8',timeout:120000,maxBuffer:65536,windowsHide:true});assert.match(check,/# tests 4\b/);assert.match(check,/# pass 4\b/);assert.match(check,/# fail 0\b/);assert.match(check,/# skipped 0\b/);
  fileWorkerRecoveryVerification={imageId:manifest.workerImageId,sourceArchiveSha256:workerSource.sha256,imageArchiveSha256:workerImage.sha256,archivesAuthenticated:true,compiledAndFileIdentityVerified:true,workerBuildReceiptVerified:true,actualImageLoadExecuted:true,nonrootRuntimeChecksPassed:4,productionEntrypointsRefused:4,actualIsolatedDecoderRemoved:true,independentHostVerified:false,runtimeActivated:false};
 }
 const readers=[];
 try{
  assert.equal((await target.query("SELECT count(*)::int AS n FROM pg_roles WHERE rolname~'^crest_'")).rows[0].n,0);
  assert.equal((await target.query("SELECT count(*)::int AS n FROM pg_namespace WHERE nspname IN('auth','crest','crest_private','crest_commands')")).rows[0].n,0);
  const metadata=prepared.inventory;assert.equal(metadata.roles.length,[178,179,180,181,182,183,184].includes(input.expected.sourceSchemaVersion)?75:[173,176,177].includes(input.expected.sourceSchemaVersion)?73:72);
  assert.equal(metadata.roles.some(role=>role.rolname==='crest_native_export_owner'),[173,176,177,178,179,180,181,182,183,184].includes(input.expected.sourceSchemaVersion));
  assert.deepEqual([...metadata.roleCreationOrder].sort(),metadata.roles.map(role=>role.rolname).sort());
  await target.query('BEGIN');
  for(const name of metadata.roleCreationOrder){
   assert.match(name,/^crest_[a-z_]+$/);const role=metadata.roles.find(role=>role.rolname===name);
   assert(role&&!role.rolsuper&&!role.rolinherit&&!role.rolcanlogin&&!role.rolcreatedb&&!role.rolcreaterole&&!role.rolreplication&&role.rolbypassrls===(name==='crest_backup_reader')&&role.rolconfig===null&&role.rolconnlimit===-1);
   await target.query('CREATE ROLE '+name+' NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION '+(role.rolbypassrls?'BYPASSRLS':'NOBYPASSRLS'));
  }
  // Database dumps omit global role memberships. Restore only the reviewed
  // managed-reader exception for the exact170 profile, as in the database drill.
  const managedProfile=input.expected.sourceSchemaVersion===184?statementCsv184RecoveryCatalog:input.expected.sourceSchemaVersion===183?settlementClose183RecoveryCatalog:input.expected.sourceSchemaVersion===182?physicalMoney182RecoveryCatalog:input.expected.sourceSchemaVersion===181?reviewedBooks181RecoveryCatalog:input.expected.sourceSchemaVersion===180?fieldService180RecoveryCatalog:input.expected.sourceSchemaVersion===179?checkedReports179RecoveryCatalog:input.expected.sourceSchemaVersion===178?operations178RecoveryCatalog:input.expected.sourceSchemaVersion===177?ownerOperations177RecoveryCatalog:input.expected.sourceSchemaVersion===176?resolutionReference176RecoveryCatalog:input.expected.sourceSchemaVersion===173?currentClosingExport173RecoveryCatalog:input.expected.sourceSchemaVersion===172?currentPeriodClosing172RecoveryCatalog:input.expected.sourceSchemaVersion===171?currentPeriodClosing171RecoveryCatalog:input.expected.sourceSchemaVersion===170?currentBusinessExport170RecoveryCatalog:undefined;
  if(managedProfile){assert.equal(input.expected.migrationRegistrySha256,managedProfile.migrationRegistrySha256);await target.query('GRANT pg_read_all_data TO crest_backup_reader WITH ADMIN FALSE,INHERIT TRUE,SET FALSE');}
  await target.query('COMMIT');
  const dump=await readFile(prepared.database.path);try{assert.equal(createHash('sha256').update(dump).digest('hex'),prepared.database.sha256);await postgresTool('pg_restore',destination,['--exit-on-error','--single-transaction'],dump);}finally{dump.fill(0);}
  async function roleReader(role,{ledger=false}={}){
   assert(['crest_backup_reader','crest_finance_integrity_owner','crest_finance_account_owner'].includes(role));const login='crest_restore_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
   await target.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
   await target.query('GRANT '+role+' TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
   if(ledger){await target.query('GRANT USAGE ON SCHEMA supabase_migrations TO "'+login+'"');await target.query('GRANT SELECT ON supabase_migrations.schema_migrations TO "'+login+'"');}
   const url=new URL(destination);url.username=login;url.password=password;
   const value=new pg.Client({connectionString:url.toString(),...(role==='crest_backup_reader'?{options:'-c role='+role}:{}),connectionTimeoutMillis:5000,query_timeout:30000});readers.push(value);await value.connect();return value;
  }
  const compared=await verifyRecoveryRestoredDatabase({prepared:result,client:await roleReader('crest_backup_reader'),registrySource:input.registrySource},signal());
  await assert.rejects(verifyRecoveryRestoredDatabase({prepared:{...result},client:await roleReader('crest_backup_reader'),registrySource:input.registrySource},signal()));
  const finance=await verifyRecoveryRestoredFinance({comparison:compared,client:await roleReader('crest_finance_integrity_owner',{ledger:true})},signal());
  assert.equal(finance.forRecoveryTools().checkedEventCount,input.expectedEventCount);
  const accounts=await verifyRecoveryRestoredAccountControls({comparison:compared,client:await roleReader('crest_finance_account_owner',{ledger:true})},signal());
  assert.equal(accounts.forRecoveryTools().checkedBusinessCount,input.expectedBusinessCount);assert.equal(accounts.forRecoveryTools().openingBalancesIncluded,true);
  if(input.expected.sourceSchemaVersion===157||input.expected.sourceSchemaVersion===161||input.expected.sourceSchemaVersion===162||input.expected.sourceSchemaVersion===163||input.expected.sourceSchemaVersion===164||(input.expected.sourceSchemaVersion===165||input.expected.sourceSchemaVersion===166||(input.expected.sourceSchemaVersion===167||input.expected.sourceSchemaVersion===170||(input.expected.sourceSchemaVersion===171||input.expected.sourceSchemaVersion===172||(input.expected.sourceSchemaVersion===173||[176,177,178,179,180,181,182,183,184].includes(input.expected.sourceSchemaVersion))))))for(const business of accounts.forRecoveryTools().businesses){
   assert.equal(business.controls.feeSourcesTie,true);assert.equal(business.controls.ownerSourcesTie,true);
  }
  const spool=join(input.workspace,'object-spool-'+input.expected.pointId);await mkdir(spool,{mode:0o700});
  const slots=['expense_receipt','supplier_document','condition_photo','quarantine'];
  const destinationsFor=prefix=>Object.fromEntries(slots.map(slot=>[slot,createRecoveryObjectDestination(client,'f'.repeat(32),'restore-'+prefix+slot.replaceAll('_','-')+'-'+input.expected.pointId.slice(0,8),slot,10000)]));
  const journalFor=destinations=>recoveryObjectJournalFixture(spool,{operationId:randomUUID(),pointId:input.expected.pointId,startedAt:new Date().toISOString(),destinations:Object.fromEntries(slots.map(slot=>[slot,destinations[slot].binding]))});
  const destinations=destinationsFor(''),journal=await journalFor(destinations),objects=await applyRecoveryObjects(result,{destinations,journal},signal());
  assert.equal(objects.forRecoveryTools().publishedCount,8);assert.equal(objects.forRecoveryTools().quarantineCount,2);
  const reused=destinationsFor('');await assert.rejects(applyRecoveryObjects(result,{destinations:reused,journal:await journalFor(reused)},signal()),{stage:'destinations'});
  const fault=destinationsFor('fault-'),faultJournal=await journalFor(fault);await assert.rejects(applyRecoveryObjects(result,{destinations:fault,journal:faultJournal},signal()),{stage:'dispatch'});assert.equal(faultJournal.view().reviewRequired,true);
  const before=(await target.query('SELECT business_id,active_epoch,version,writes_enabled FROM crest_private.business_recovery_authorities ORDER BY business_id')).rows;
  const administrator=async()=>{const value=new pg.Client({connectionString:destination,connectionTimeoutMillis:5000});readers.push(value);await value.connect();return value;};
  let intentCalls=0;
  await assert.rejects(fenceRestoredDatabase({comparison:compared,financialProof:finance,client:await administrator(),catalogClient:await roleReader('crest_backup_reader'),incidentId:randomUUID(),operationId:randomUUID(),journal:{async recordIntent(){intentCalls++;throw Error('SYNTHETIC_INTENT_UNAVAILABLE');},async recordCommitted(){throw Error('MUST_NOT_COMMIT');}}},signal()),{stage:'intent'});
  assert.equal(intentCalls,1);assert.deepEqual((await target.query('SELECT business_id,active_epoch,version,writes_enabled FROM crest_private.business_recovery_authorities ORDER BY business_id')).rows,before);
  let intent;
  const fence=await fenceRestoredDatabase({comparison:compared,financialProof:finance,client:await administrator(),catalogClient:await roleReader('crest_backup_reader'),incidentId:randomUUID(),operationId:randomUUID(),journal:{async recordIntent(value){intent=value;await writeFile(join(input.workspace,'owner152-fence-intent.json'),JSON.stringify(value)+'\n',{flag:'wx',mode:0o600});},async recordCommitted(value){await writeFile(join(input.workspace,'owner152-fence-committed.json'),JSON.stringify(value)+'\n',{flag:'wx',mode:0o600});}}},signal());
  const localWriteFence=fence.forRecoveryTools();assert.equal(localWriteFence.businessCount,input.expectedBusinessCount);assert.equal(localWriteFence.revokedSessionCount,input.expectedSessionCount??2);assert.equal(localWriteFence.reopenAuthorized,false);
  assert.equal((await target.query('SELECT count(*)::int AS n FROM crest_private.business_recovery_authorities WHERE writes_enabled')).rows[0].n,0);
  assert.equal((await target.query('SELECT count(*)::int AS n FROM crest_private.app_sessions WHERE revoked_at IS NULL OR provider_token_ciphertext IS NOT NULL OR key_id IS NOT NULL')).rows[0].n,0);
  assert.equal((await target.query('SELECT count(*)::int AS n FROM crest_private.session_events WHERE operation_id=$1',[intent.operationId])).rows[0].n,input.expectedSessionCount??2);
  await writeFile(input.output,JSON.stringify({prepared:result.forRecoveryTools(),imageIdentityVerification,fileWorkerRecoveryVerification,databaseComparison:compared.forRecoveryTools(),financialPostingComparison:finance.forRecoveryTools(),accountControlsComparison:accounts.forRecoveryTools(),localWriteFence,objectRestoration:objects.forRecoveryTools(),authenticatedApplicationCapabilityVerified:true,refusedExistingDestinations:true,uncertainObjectWriteRetained:true,isolatedDatabaseApplied:true,normalRegisteredRecoveryPathVerified:true,...input.actualImage?{actualImageRestored:true,applicationImageNotActivated:true}:{syntheticImageNotActivated:true},realUseReady:false,completeBackup:false})+'\n',{flag:'wx',mode:0o600});
 }finally{for(const reader of readers)await reader.end().catch(()=>{});}
}
