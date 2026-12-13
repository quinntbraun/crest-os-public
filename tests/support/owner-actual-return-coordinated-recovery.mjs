import {managedInstallEdition} from '../../src/tooling/managed-install-edition.ts';
import {currentClosingExport173RecoveryCatalog} from '../../src/tooling/current-closing-export173-catalog.ts';
import {currentPeriodClosing172RecoveryCatalog} from '../../src/tooling/current-period-closing172-catalog.ts';
import {currentPeriodClosing171RecoveryCatalog} from '../../src/tooling/current-period-closing171-catalog.ts';
import {currentBusinessExport170RecoveryCatalog} from '../../src/tooling/current-business-export170-catalog.ts';
import {ownerWorkspace167SourceProfile} from '../../src/tooling/owner-workspace167-catalog.ts';
import {ownerCustodyHistory166SourceProfile} from '../../src/tooling/owner-custody-history166-catalog.ts';
import {ownerCustodyInterval165SourceProfile} from '../../src/tooling/owner-custody-interval165-catalog.ts';
import {custodyFeeReport164SourceProfile} from '../../src/tooling/custody-fee-report164-catalog.ts';
// Full current registered recovery with real encrypted database/image archives.
// Synthetic SQL authority and loopback object storage; no production activation.
import assert from 'node:assert/strict';
import {ownerReference163SourceProfile} from '../../src/tooling/owner-reference163-catalog.ts';
import {feeOriginal162SourceProfile} from '../../src/tooling/fee-original162-catalog.ts';
import {ownerFee161SourceProfile} from '../../src/tooling/owner-fee161-catalog.ts';
import {spawn} from 'node:child_process';
import {createHash, randomBytes} from 'node:crypto';
import {readFile,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import pg from 'pg';
import {prepareCurrentOriginalSources} from './current-original-sources.mjs';
import {publishPeriodClose146Original} from './period-close146-originals.mjs';
import {exerciseRecoveryOriginalArchive} from './recovery-original-archive-fixture.mjs';
import {privateWorkspace,keyPair,run,recoveryCluster} from './recovery-drill.mjs';
import {createRecoveryFileEncryption} from '../../src/tooling/recovery-database-capture.ts';
import {startRecoveryPostgresTool} from './recovery-postgres-tool.mjs';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {ownerActualReturn157SourceProfile} from '../../src/tooling/owner-actual-return157-catalog.ts';

export async function exerciseRegisteredOwnerCoordinatedRecovery({sandbox,target,admin,web,finance,owner,registryBytes,directory,sourceSchemaVersion=157,preparedOriginals}){
 const registry = JSON.parse(registryBytes);
 assert.equal(registry.migrations.length, sourceSchemaVersion);
 const migrations = registry.migrations.map(row => ({version: row.version, name: row.file.slice(15, -4)}));
 // Retain exact historical fixtures. Current managed editions must also match
 // the approved registry digest, even if the number of migrations is unchanged.
 const legacyProfiles = {
   157: ownerActualReturn157SourceProfile,
   161: ownerFee161SourceProfile,
   162: feeOriginal162SourceProfile,
   163: ownerReference163SourceProfile,
   164: custodyFeeReport164SourceProfile,
   165: ownerCustodyInterval165SourceProfile,
   166: ownerCustodyHistory166SourceProfile,
   167: ownerWorkspace167SourceProfile,
   170: currentBusinessExport170RecoveryCatalog,
   171: currentPeriodClosing171RecoveryCatalog,
   172: currentPeriodClosing172RecoveryCatalog,
   173: currentClosingExport173RecoveryCatalog,
 };
 const profile = sourceSchemaVersion >= 176
   ? managedInstallEdition(createHash('sha256').update(registryBytes).digest('hex')).catalog
   : legacyProfiles[sourceSchemaVersion];
 assert(profile);
 if (sourceSchemaVersion >= 176) assert.equal(profile.sourceSchemaVersion, sourceSchemaVersion);
 const workspaceSource = sourceSchemaVersion >= 167;
 const actualImagesSelected = Boolean(process.env.CREST_TEST_RECOVERY_ACTUAL_DISTRIBUTION)
   && sourceSchemaVersion === JSON.parse(await readFile('supabase/migration-checksums.json','utf8')).migrations.length;
 // Browser recovery intentionally rotates the epoch. New fixture documents
 // must use the current authority; never restore the stale epoch or bypass it.
 if(sourceSchemaVersion===163||sourceSchemaVersion===164||(sourceSchemaVersion===165||sourceSchemaVersion===166||workspaceSource)){const authority=(await admin.query('SELECT active_epoch,writes_enabled FROM crest_private.business_recovery_authorities WHERE business_id=$1',[owner.business])).rows[0];assert.equal(authority.writes_enabled,true);owner={...owner,epoch:authority.active_epoch};}
 assert(!preparedOriginals||workspaceSource);const originals=preparedOriginals??await publishPeriodClose146Original({sandbox,target,finance,owner,pixelSize:1});
 if(!preparedOriginals)await prepareCurrentOriginalSources({sandbox,database:target,admin,web,owner,bytes:originals.bytes,preview:originals.preview,financeConfigured:true,retainPending:true});
 const login='crest_actual_run_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
 await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
 const url=new URL(target);url.username=login;url.password=password;
 const createReader=async()=>{
  const client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});
  await client.connect();return client;
 };
 const workspace=await privateWorkspace(),containers=new Set(),restoreClusters=[];
 try{
  const reader=await createReader();await verifyRecoveryBackupReader(reader,migrations);
  const captured=await withRecoveryBackupLease(reader,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({
   financial:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools(),
   originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools(),
   eventCount:(await snapshot.query('SELECT count(*)::int AS n FROM crest.financial_events')).rows[0].n,
   businessCount:(await snapshot.query('SELECT count(*)::int AS n FROM crest.businesses')).rows[0].n,
   sessionCount:(await snapshot.query('SELECT count(*)::int AS n FROM crest_private.app_sessions')).rows[0].n
  })),sourceSchemaVersion);
  const controls=captured.value;
  if(sourceSchemaVersion===163||sourceSchemaVersion===164||(sourceSchemaVersion===165||sourceSchemaVersion===166)){
   const latest=(await admin.query('SELECT effective_on::text AS day,time_zone FROM crest.financial_events WHERE business_id=$1 ORDER BY effective_on DESC,posted_at DESC,id DESC LIMIT 1',[owner.business])).rows[0];
   await admin.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   try{await admin.query('SET LOCAL ROLE crest_finance_account_owner');await admin.query("SELECT set_config('crest.business_id',$1,true)",[owner.business]);const report=(await admin.query('SELECT crest_private.owner_actual_return_report_context($1::uuid,$2::date,$3::text) AS report',[owner.business,latest.day,latest.time_zone])).rows[0].report;await writeFile(directory+'/registered-reference163-account-controls.json',JSON.stringify(report,null,2)+'\n');assert.equal(report.schemaVersion,15);for(const name of ['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie'])assert.equal(report.controls[name],true,name);}finally{await admin.query('ROLLBACK');}
  }
  assert.equal(controls.financial.journalBalanced,true);if(workspaceSource){assert.equal(controls.financial.ownerWorkspace167SourceConsistency.proofs[0].profile,'crest.supplied-owner-workspace167-records.v1');}else if(sourceSchemaVersion===163||sourceSchemaVersion===164||(sourceSchemaVersion===165||sourceSchemaVersion===166)){const interval=(sourceSchemaVersion===165||sourceSchemaVersion===166)?controls.financial.ownerIntervalReviewSourceConsistency.proofs[0]:undefined;if((sourceSchemaVersion===165||sourceSchemaVersion===166)){assert(interval);assert.equal(interval.reviews,1);assert.equal(interval.retirements,1);assert.equal(interval.retainedHistoricalSnapshotSourcesVerified,true);assert.equal(interval.historicalEvidenceMembershipCompletenessVerified,false);assert.equal(interval.fullHistoricalSnapshotSourceVerified,false);}const proof=interval?interval.baselineOwnerSourceProof:controls.financial.ownerAliasSourceConsistency.proofs[0];assert.equal(proof.fullOwnerSourceConsistencyVerified,true);assert.equal(proof.globalCustodyAndPersonalCapacityVerified,true);assert.equal(proof.aliases.actions,2);assert.equal(proof.aliases.retirements,1);}else if(sourceSchemaVersion===161||sourceSchemaVersion===162){assert.equal(controls.financial.ownerMixedFeeSourceConsistency.proofs[0].feeSources.ledger.mixedStandaloneFees,3);}else{assert(controls.financial.ownerActualReturnSourceConsistency);assert.equal(controls.financial.ownerActualReturnSourceConsistency.proofs[0].actualReceipts.actualReceipts,2);}
  assert.equal(controls.originals.objects.length,8);assert.equal(controls.originals.pendingCount,1);
  assert.equal(controls.businessCount,1);if(workspaceSource)assert(controls.sessionCount>=1);else assert.equal(controls.sessionCount,1);assert(controls.eventCount>2);
  const keys=await keyPair(workspace),age=fileURLToPath(new URL('../../.local/tools/recovery/age/age'+(process.platform==='win32'?'.exe':''),import.meta.url));
  const postgresTool=await startRecoveryPostgresTool(containers);
  const launch=(name,args,environment)=>{
   if(name==='age')return spawn(age,args,{env:environment,stdio:['pipe','pipe','pipe'],windowsHide:true});
   return postgresTool.launch(name,args,environment);
  };
  const proof=await exerciseRecoveryOriginalArchive({
   inventory:controls.originals,workspace,recipient:keys.recipient,bytes:originals.bytes,preview:originals.preview,
   encrypt:createRecoveryFileEncryption(launch),decrypt:cipher=>run(age,['--decrypt','--identity',keys.path],{input:cipher}),
   mode:'run',identityFile:keys.path,dataConfiguration:{
    launch,age,admin,registeredSource:true,sourceSchemaVersion,registrySource:registryBytes.toString('utf8'),
    migrationRegistrySha256:profile.migrationRegistrySha256,migrations,
    expectedJournalDebitCents:controls.financial.journalDebitCents,expectedEventCount:controls.eventCount,
    expectedBusinessCount:controls.businessCount,expectedSessionCount:controls.sessionCount,
    connectionString:url.toString(),createReader,async createRestoreDestination(){
     const cluster=await recoveryCluster();restoreClusters.push(cluster);return cluster.database();
    }
   }
  });
  assert.equal(proof.normalRegisteredRecoveryPathVerified,true);
  if(actualImagesSelected){
   assert.equal(proof.actualImageRestored,true);assert.equal(proof.imageIdentityVerification.compiledAndFileIdentityVerified,true);
  }
  assert.equal(proof.realUseReady,false);assert.equal(proof.completeBackup,false);
  if(actualImagesSelected&&process.env.CREST_TEST_RECOVERY_ACTUAL_FILE_WORKER_DISTRIBUTION){assert.equal(proof.fileWorkerRecoveryVerification.archivesAuthenticated,true);assert.equal(proof.fileWorkerRecoveryVerification.compiledAndFileIdentityVerified,true);assert.equal(proof.fileWorkerRecoveryVerification.workerBuildReceiptVerified,true);assert.equal(proof.fileWorkerRecoveryVerification.actualIsolatedDecoderRemoved,true);assert.equal(proof.fileWorkerRecoveryVerification.runtimeActivated,false);}
  await writeFile(directory+'/registered-coordinated-run-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }finally{
  for(const cluster of restoreClusters)await cluster.close();
  for(const name of containers)await run('docker',['rm','--force',name]).catch(()=>{});
  await rm(workspace,{recursive:true,force:true,maxRetries:10,retryDelay:100});
  await admin.query('DROP ROLE "'+login+'"');
 }
}

export const exerciseActualReturnCoordinatedRecovery=exerciseRegisteredOwnerCoordinatedRecovery;
