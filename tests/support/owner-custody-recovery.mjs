import {captureOwnerMoneyPrivateCandidate} from '../../src/tooling/owner-money-private-source.ts';
import {ownerMoneyPrivateCandidateCatalog,ownerMoneyPrivateCandidateProposals} from '../../src/tooling/owner-money-catalog.ts';
import {compareOwnerMoneyRestoredDatabase} from '../../src/tooling/owner-money-restored-comparison.ts';
import {fenceOwnerMoneyCandidateDatabase} from '../../src/tooling/recovery-restored-fence.ts';
import {captureOwnerOpeningPrivateCandidate} from '../../src/tooling/owner-opening-private-source.ts';
import {ownerOpeningPrivateCandidateCatalog,ownerOpeningPrivateCandidateProposals} from '../../src/tooling/owner-opening-catalog.ts';
import {compareOwnerOpeningRestoredDatabase} from '../../src/tooling/owner-opening-restored-comparison.ts';
import {fenceOwnerOpeningCandidateDatabase} from '../../src/tooling/recovery-restored-fence.ts';
import {ownerFundingPrivateCandidateCatalog} from '../../src/tooling/owner-funding-catalog.ts';
import {captureOwnerFundingPrivateCandidate} from '../../src/tooling/owner-funding-private-source.ts';
import {compareOwnerFundingRestoredDatabase} from '../../src/tooling/owner-funding-restored-comparison.ts';
// Disposable held-cohort recovery rehearsal. Never admits normal recovery or traffic.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {readFile,writeFile,realpath,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import pg from 'pg';
import {captureOwnerCustodyPrivateCandidate} from '../../src/tooling/owner-custody-private-source.ts';
import {observeOwnerOpeningPrivateSources} from '../../src/tooling/owner-custody-private-source.ts';
import {captureFee150CandidateSources} from '../../src/tooling/operator-source-export.ts';
import {verifyExportCoverage} from '../../src/tooling/export-coverage.ts';
import {ownerCustodyInstanceSourceInventory} from '../../src/tooling/owner-custody-source-inventory.ts';
import {exerciseOpeningFundsCandidateRestore} from './opening-funds-candidate-restore.mjs';
import {fee150Parts} from './fee150-candidate.mjs';
import {compareOwnerCustodyRestoredDatabase} from '../../src/tooling/owner-custody-restored-comparison.ts';
import {fenceOwnerCustodyCandidateDatabase,fenceOwnerFundingCandidateDatabase,fenceRestoredDatabase} from '../../src/tooling/recovery-restored-fence.ts';
import {createRecoveryFileEncryption} from '../../src/tooling/recovery-database-capture.ts';
import {privateWorkspace,keyPair,run} from './recovery-drill.mjs';
import {exerciseRecoveryOriginalArchive} from './recovery-original-archive-fixture.mjs';
import {ownerCustodyPrivateCandidateCatalog} from '../../src/tooling/owner-custody-catalog.ts';

export const ownerCustodyParts=Object.freeze([
 'planning/proposals/20270508170000_owner_custody_source_storage.sql',
 'planning/proposals/20270508180000_owner_custody_receipts.sql',
 'planning/proposals/20270508190000_owner_custody_receipt_fees.sql',
 'planning/proposals/20270508200000_owner_custody_expenses.sql',
 'planning/proposals/20270508210000_owner_mixed_funding.sql',
 'planning/proposals/20270508220000_owner_reimbursements.sql',
 'planning/proposals/20270508230000_owner_capital_returns.sql',
 'planning/proposals/20270509000000_owner_custody_source_vocabulary.sql',
]);
const normalize=source=>source.rows.map(row=>JSON.stringify(source.columns.map(column=>row[column]))).sort();
async function limitedReader({roleAdmin,target},work){
 const login='crest_custody_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let client;
 await roleAdmin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 try{
  await roleAdmin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
  const url=new URL(target);url.username=login;url.password=password;
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();
  return await work(client);
 }finally{await client?.end().catch(()=>{});await roleAdmin.query('DROP ROLE "'+login+'"');}
}
async function limitedCapture({business,migrations,capture=captureOwnerCustodyPrivateCandidate,...connection}){
 return limitedReader(connection,async client=>{const envelope=await capture({client,leaseBusinessId:business,migrations},new AbortController().signal);assert.throws(()=>JSON.stringify(envelope));return envelope;});
}
export async function observePostOwnerRepaymentSources({sandbox,target,business,registry,directory,expected,prefix='post-repayment'}){
 const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 const data=(await limitedCapture({roleAdmin:sandbox.admin,target,business,migrations,capture:observeOwnerOpeningPrivateSources})).forRecoveryTools();
 const controls=data.financial.ownerOpeningSourceConsistency,primary=controls.proofs.find(proof=>proof.businessId===business);
 assert.equal(data.sources.length,232);assert.equal(controls.businesses,2);assert.equal(data.financial.journalBalanced,true);
 assert.equal(primary.ownerCapacity.funding.unpaidObligationCents,expected.owedToOwnerCents);assert.equal(primary.ownerCapacity.custodyAvailableCents,expected.businessCustodyCents);assert.equal(primary.ownerCapacity.funding.availableContributionCents,expected.contributionCents);
 for(const proof of controls.proofs){assert.equal(proof.sourceConsistencyVerified,true);assert.equal(proof.ownerCapacity.journalControlBalancesMatched,true);}
 await writeFile(directory+'/'+prefix+'-private-source-capture.json',JSON.stringify(data));
 await writeFile(directory+'/'+prefix+'-source-observation.json',JSON.stringify({sources:232,recordCount:data.recordCount,businesses:controls.businesses,routines:data.routines,schema:data.schema,financial:data.financial,allCurrentOwnerSourcesAndCapacityVerified:true,catalogPinned:false,encryptedCurrentRecoveryAccepted:false,completeBackup:false,realUseReady:false},null,2)+'\n');
}
export async function exerciseOwnerOpeningPrivateObservation({sandbox,target,admin,business,registry,directory,onStage}){
 onStage('owner-opening-private-observation');
 const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 const envelope=await limitedCapture({roleAdmin:sandbox.admin,target,business,migrations,capture:observeOwnerOpeningPrivateSources}),data=envelope.forRecoveryTools();
 assert.equal(data.profile,'crest.private-owner-opening-observation.v1');
 assert.equal(data.sources.length,232);assert.equal(data.financial.journalBalanced,true);
 const controls=data.financial.ownerOpeningSourceConsistency;
 const businesses=data.sources.find(source=>source.source==='crest.businesses').rows.map(row=>row.id).sort();
 assert.equal(businesses.length,2);assert.equal(controls.businesses,businesses.length);
 assert.deepEqual(controls.proofs.map(proof=>proof.businessId).sort(),businesses);
 for(const proof of controls.proofs){assert.equal(proof.sourceConsistencyVerified,true);assert.equal(proof.completeBackup,false);}
 await writeFile(directory+'/opening-private-observation.json',JSON.stringify({profile:data.profile,sourceCount:data.sources.length,recordCount:data.recordCount,routines:data.routines,schema:data.schema,businesses:controls.businesses,businessRecords:controls.records,allBusinessSourcesVerified:true,journalBalanced:true,completeBackup:false,realUseReady:false},null,2)+'\n');
 // Frozen recovery profiles cannot gain authority over this enlarged cohort.
 await assert.rejects(limitedCapture({roleAdmin:sandbox.admin,target,business,migrations,capture:captureOwnerFundingPrivateCandidate}));
 assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.businesses')).rows[0].count,controls.businesses);
}
export async function assertPriorCustodyProfileRefusesNewSources({sandbox,target,admin,business,registry}){
 const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 await assert.rejects(limitedCapture({roleAdmin:sandbox.admin,target,business,migrations}),error=>error.message==='CUSTODY_PINNED_PRIVATE_SOURCE_REQUIRED'&&error.stage==='reader');
 // Isolated test only: even supplying the additional read permission cannot
 // make the old pinned profile accept an undeclared source table.
 await admin.query('GRANT SELECT ON crest.owner_contribution_movements TO crest_backup_reader');
 try{await assert.rejects(limitedCapture({roleAdmin:sandbox.admin,target,business,migrations}),error=>error.message==='CUSTODY_PINNED_PRIVATE_SOURCE_REQUIRED'&&error.stage==='catalog');}
 finally{await admin.query('REVOKE SELECT ON crest.owner_contribution_movements FROM crest_backup_reader');}
}
async function exerciseRestoredFence({admin,target,comparison,directory,mode='ownerCustody'}){
 const prefix=mode==='ownerMoney'?'money':mode==='ownerOpening'?'opening':mode==='ownerFunding'?'funding':'custody',candidateFence=mode==='ownerMoney'?fenceOwnerMoneyCandidateDatabase:mode==='ownerOpening'?fenceOwnerOpeningCandidateDatabase:mode==='ownerFunding'?fenceOwnerFundingCandidateDatabase:fenceOwnerCustodyCandidateDatabase;
 try{
 const authorities=()=>admin.query('SELECT business_id::text,active_epoch::text,version::text,writes_enabled FROM crest_private.business_recovery_authorities ORDER BY business_id').then(result=>result.rows);
 const original=await authorities(),sessions=(await admin.query('SELECT id::text,issued_security_epoch::text FROM crest_private.app_sessions WHERE revoked_at IS NULL ORDER BY id')).rows;
 assert(original.length>0&&sessions.length>0);
 async function run(proof,journal,normal=false,crossed=false){return limitedReader({roleAdmin:admin,target},async catalogClient=>{
  // Each isolated cluster has its own synthetic administrator password. Reuse
  // the restored cluster's owned configuration, never the source URL credential.
  const client=new pg.Client({host:admin.host,port:admin.port,database:admin.database,user:admin.user,password:admin.password,connectionTimeoutMillis:5000});await client.connect();
  const input={comparison:proof,client,catalogClient,incidentId:randomUUID(),operationId:randomUUID(),journal};
  return normal?fenceRestoredDatabase({...input,financialProof:proof},new AbortController().signal):(crossed?(mode==='ownerFunding'?fenceOwnerCustodyCandidateDatabase:fenceOwnerFundingCandidateDatabase):candidateFence)(input,new AbortController().signal);
 });}
 const never={async recordIntent(){throw Error('MUST_NOT_REACH_JOURNAL');},async recordCommitted(){throw Error('MUST_NOT_COMMIT');}};
 await assert.rejects(run(comparison.forRecoveryTools(),never),{stage:'proof'});
 await assert.rejects(run(comparison,never,true),{stage:'proof'});
 await assert.rejects(run(comparison,never,false,true),{stage:'proof'});
 let intentCalls=0;await assert.rejects(run(comparison,{async recordIntent(){intentCalls++;throw Error('SYNTHETIC_JOURNAL_UNAVAILABLE');},async recordCommitted(){throw Error('MUST_NOT_COMMIT');}}),{stage:'intent'});
 assert.equal(intentCalls,1);assert.deepEqual(await authorities(),original);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.app_sessions WHERE revoked_at IS NULL')).rows[0].n,sessions.length);
 let intent;const result=await run(comparison,{async recordIntent(value){intent=value;assert.deepEqual(await authorities(),original);await writeFile(directory+'/'+prefix+'-fence-intent.json',JSON.stringify(value)+'\n',{flag:'wx',mode:0o600});},async recordCommitted(value){await writeFile(directory+'/'+prefix+'-fence-committed.json',JSON.stringify(value)+'\n',{flag:'wx',mode:0o600});}});
 assert.throws(()=>JSON.stringify(result));const proof=result.forRecoveryTools();assert.equal(proof.businessWritesDisabled,true);assert.equal(proof.normalRecoveryAdmitted,false);assert.equal(proof.reopenAuthorized,false);assert.equal(proof.revokedSessionCount,sessions.length);
 const after=await authorities();for(const old of original){const now=after.find(row=>row.business_id===old.business_id);assert.notEqual(now.active_epoch,old.active_epoch);assert.equal(now.active_epoch,intent.authorities.find(row=>row.businessId===old.business_id).newEpoch);assert.equal(now.writes_enabled,false);assert.equal(BigInt(now.version),BigInt(old.version)+1n);}
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.app_sessions WHERE revoked_at IS NULL OR provider_token_ciphertext IS NOT NULL OR key_id IS NOT NULL')).rows[0].n,0);
 for(const old of sessions)assert.equal((await admin.query('SELECT a.current_security_epoch<>s.issued_security_epoch AS invalidated FROM crest_private.app_sessions s JOIN crest_private.actors a ON a.id=s.actor_id WHERE s.id=$1',[old.id])).rows[0].invalidated,true);
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.session_events WHERE operation_id=$1',[intent.operationId])).rows[0].n,sessions.length);
 assert.equal((await admin.query("SELECT count(*)::int AS n FROM crest_private.identity_events WHERE operation_id=$1 AND entity_kind='business_recovery_authorities'",[intent.operationId])).rows[0].n,original.length);
 await writeFile(directory+'/'+prefix+'-restored-fence-proof.json',JSON.stringify({...proof,failedIntentLeftDatabaseUnchanged:true,forgedComparisonRefused:true,normalRecoveryRefusedCandidate:true,retainedSessionAndAuthorityEventsVerified:true},null,2)+'\n');return proof;
 }catch(error){const line=error?.stack?.match(/owner-custody-recovery[.]mjs:(\d+):\d+/)?.[1];await writeFile(directory+'/'+prefix+'-fence-failure.json',JSON.stringify({line:line?Number(line):null,stage:typeof error?.stage==='string'?error.stage:null,assertionOperator:error?.code==='ERR_ASSERTION'?error.operator:null,actualStage:error?.code==='ERR_ASSERTION'&&typeof error.actual?.stage==='string'?error.actual.stage:null})+'\n');throw error;}
}
async function verifyPostedSources(client,business){
 const events=(await client.query('SELECT id FROM crest.financial_events WHERE business_id=$1 ORDER BY id',[business])).rows;
 for(const event of events)await client.query('SELECT crest_private.verify_finance_event_posting($1,$2)',[business,event.id]);
 await client.query('SELECT crest_private.verify_owner_custody_sources($1)',[business]);
 const fees=(await client.query('SELECT c.source_sha256,crest_private.embedded_fee_line(c.business_id,c.event_id,c.journal_line_id) AS source FROM crest.fee_components c WHERE c.business_id=$1',[business])).rows;
 for(const fee of fees)assert.equal(fee.source?.sourceSha256,fee.source_sha256);
 assert.equal(fees.length,2);return {events:events.length,feeComponents:fees.length};
}
async function recoverPublishedOriginals({capture,originalFiles,directory,mode='ownerCustody',pointId}){
 const money=mode==='ownerMoney',opening=mode==='ownerOpening',funding=mode==='ownerFunding',prefix=money?'money':opening?'opening':funding?'funding':'custody',catalog=money?ownerMoneyPrivateCandidateCatalog:opening?ownerOpeningPrivateCandidateCatalog:funding?ownerFundingPrivateCandidateCatalog:ownerCustodyPrivateCandidateCatalog;
 const inventory=capture.forRecoveryTools().originals;assert.equal(inventory.objects.length,8);
 assert.deepEqual([...new Set(inventory.objects.map(object=>object.domain))].sort(),['condition_photo','expense_receipt','supplier_document']);
 assert(inventory.objects.some(object=>object.sourceTable.includes('opening_document')));
 const workspace=await privateWorkspace(),age=fileURLToPath(new URL('../../.local/tools/recovery/age/age'+(process.platform==='win32'?'.exe':''),import.meta.url));
 try{
  const keys=await keyPair(workspace),launch=(name,args,env)=>{assert.equal(name,'age');return spawn(age,args,{env,stdio:['pipe','pipe','pipe'],windowsHide:true});};
  const input={inventory,workspace,recipient:keys.recipient,bytes:originalFiles.bytes,preview:originalFiles.preview,encrypt:createRecoveryFileEncryption(launch),decrypt:cipher=>run(age,['--decrypt','--identity',keys.path],{input:cipher}),identityFile:keys.path,dataConfiguration:{sourceSchemaVersion:150,migrationRegistrySha256:catalog.baseMigrationRegistrySha256,pointId,candidateCapture:capture,restorePublishedFiles:true,launch}};
  await exerciseRecoveryOriginalArchive({...input,mode:'normal'});await exerciseRecoveryOriginalArchive({...input,mode:'corrupt'});
  assert.equal(inventory.pendingCount,1);
  const objectApplication=await exerciseRecoveryOriginalArchive({...input,mode:'retained-apply'});
  await writeFile(directory+'/'+prefix+'-object-application-proof.json',JSON.stringify(objectApplication,null,2)+'\n');
  await exerciseRecoveryOriginalArchive({...input,mode:'retained-drift'});
  const proof={profile:money?'crest.held-owner-money-published-original-recovery.v1':opening?'crest.held-opening-published-original-recovery.v1':funding?'crest.held-funding-published-original-recovery.v1':'crest.held-custody-published-original-recovery.v1',pointId:objectApplication.pointId,snapshotId:inventory.snapshotId,publishedObjects:8,originals:4,previews:4,allThreeDomains:true,openingDocumentIncluded:true,actualAgeEncryption:true,versionPinnedSdkReadback:true,authenticatedIndependentFilesRestored:true,allRecoveredBytesExact:true,corruptSourceRefusedBeforePublication:true,temporaryPlaintextCleared:true,allThreeRetainedStoresRecovered:true,quarantineObjects:6,emptyQuarantineObjects:3,pendingReservationRetained:true,quarantineRendered:false,changedStoreListingRefused:true,destinationObjectStoreApplied:objectApplication?.allExactDestinationBytes===true,productionStorageAcceptance:false,normalRecoveryAdmitted:false,realUseReady:false};
  await writeFile(directory+'/'+prefix+'-published-original-recovery-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }finally{assert.equal(await realpath(workspace),workspace);await rm(workspace,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
}
export async function exerciseOwnerCustodyRecovery({sandbox,target,admin,business,registry,directory,originalFiles,onStage}){
 onStage('custody-private-capture');const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 await assert.rejects(limitedCapture({roleAdmin:sandbox.admin,target,business,migrations,capture:captureFee150CandidateSources}),error=>error.name==='OperatorSourceExportError'&&error.stage==='catalog');
 const beforeEnvelope=await limitedCapture({roleAdmin:sandbox.admin,target,business,migrations}),before=beforeEnvelope.forRecoveryTools();assert.equal(before.sources.length,227);assert.equal(ownerCustodyInstanceSourceInventory.length,227);
 onStage('custody-published-original-recovery');const originalRecovery=await recoverPublishedOriginals({capture:beforeEnvelope,originalFiles,directory});
 assert.equal(before.financial.journalBalanced,true);assert.equal(before.financial.ownerCustody?.recordedSourceGeometryVerified,true);assert.equal(before.financial.ownerCustody?.controlTotalsVerified,true);assert.equal(before.financial.fullBusinessReconciliationVerified,false);
 const coverage=JSON.parse(await readFile('planning/proposals/OWNER_CUSTODY_SECURITY_EXPORT_COVERAGE.json','utf8')),coverageProof=verifyExportCoverage(coverage,before.physicalColumns,150);assert.equal(coverageProof.tables,227);
 const sourceEvents=await verifyPostedSources(admin,business);
 const keys=before.foreignKeys.filter(key=>key.source.includes('owner_')||key.columns.some(column=>['custody_movement_id','owner_settlement_id'].includes(column)));
 assert(keys.length>=30&&keys.every(foreignKey=>foreignKey.verification==='snapshot_no_orphans'&&foreignKey.constraintValidated));
 let ownerRows=0;for(const source of before.sources.filter(source=>source.source.includes('owner_custody')||source.source.startsWith('crest.owner_'))){assert(source.rows.length>0);ownerRows+=source.rows.length;}
 const profile={profile:'crest.private-owner-custody-catalog-observation.v1',sourceSchemaVersion:150,registered:false,sourceCount:227,recordCount:before.recordCount,routineCount:before.routines.routineCount,routineSha256:before.routines.sha256,schemaObjectCount:before.schema.objectCount,schemaSha256:before.schema.sha256};
 await writeFile(directory+'/custody-private-catalog.json',JSON.stringify(profile,null,2)+'\n');
 onStage('custody-encrypted-restore');
 let fence;const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async client=>{
  onStage('custody-restored-private-capture');const url=new URL(target);url.hostname=client.host;url.port=String(client.port);url.pathname='/'+client.database;
  const afterEnvelope=await limitedCapture({roleAdmin:client,target:url.toString(),business,migrations}),after=afterEnvelope.forRecoveryTools();
  assert.equal(after.sources.length,227);assert.equal(after.recordCount,before.recordCount);assert.deepEqual(after.routines,before.routines);assert.deepEqual(after.schema,before.schema);assert.deepEqual(after.foreignKeys,before.foreignKeys);
  for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents','journalBalanced','ownerCustody','ownerFundingSourceConsistency','fullBusinessReconciliationVerified'])assert.deepEqual(after.financial[key],before.financial[key]);
  assert.deepEqual(verifyExportCoverage(coverage,after.physicalColumns,150),coverageProof);
  for(const source of before.sources){const actual=after.sources.find(row=>row.source===source.source);assert(actual);assert.deepEqual(actual.columns,source.columns);assert.deepEqual(actual.excluded,source.excluded);assert.deepEqual(actual.types,source.types);assert.deepEqual(actual.primaryKey,source.primaryKey);assert.deepEqual(normalize(actual),normalize(source));}
  assert.deepEqual(await verifyPostedSources(client,business),sourceEvents);
  onStage('custody-restored-write-fence');assert.throws(()=>compareOwnerCustodyRestoredDatabase({source:beforeEnvelope,restored:beforeEnvelope,pointId:randomUUID()}));
  const comparison=compareOwnerCustodyRestoredDatabase({source:beforeEnvelope,restored:afterEnvelope,pointId:randomUUID()});
  fence=await exerciseRestoredFence({admin:client,target:url.toString(),comparison,directory});
 },{schemaVersion:150,openingBalanceDetails:true,additionalProposals:[...fee150Parts,...ownerCustodyParts],diagnosticDirectory:directory});
 const result={...restored,profile:'crest.held-owner-custody-encrypted-restore.v1',privateSources:227,privateRows:before.recordCount,newOwnerRows:ownerRows,ownerForeignKeysVerified:keys.length,postedSourcesVerifiedBeforeAndAfter:sourceEvents.events,embeddedFeeHashesVerifiedBeforeAndAfter:sourceEvents.feeComponents,pinnedPrivateCatalogAccepted:true,oldFee150PrivateCatalogRefused:true,actualLimitedBackupLogins:true,allPrivateDeclaredRowsExact:true,exactRoutineAndSchemaCatalogsEqual:true,sourceCatalog:profile,wrongKeyAndCipherCorruptionRefused:true,recoveryEpochRotationAccepted:fence?.securityAndRecoveryEpochsRotated===true,heldPrivateObjectApplicationAccepted:originalRecovery.destinationObjectStoreApplied===true,privateObjectRestoreAccepted:false,normalRecoveryAdmitted:false,realUseReady:false};
 await writeFile(directory+'/custody-encrypted-recovery-proof.json',JSON.stringify(result,null,2)+'\n');
 await writeFile(directory+'/custody-private-column-proof.json',JSON.stringify(coverageProof,null,2)+'\n');
 await writeFile(directory+'/custody-recovery-financial-proof.json',JSON.stringify({profile:'crest.held-custody-recovery-financial-proof.v1',journalBalanced:true,allCentTotalsEqual:true,allJournalEntriesEqual:true,allTrialBalanceAccountsEqual:true,ownerCustody:before.financial.ownerCustody,fullBusinessReconciliationVerified:false,normalRecoveryAdmitted:false},null,2)+'\n');
 await writeFile(directory+'/custody-private-row-digests.json',JSON.stringify(before.sources.map(source=>({source:source.source,records:source.rows.length,sha256:createHash('sha256').update(JSON.stringify(normalize(source))).digest('hex')})),null,2)+'\n');return result;
}

export async function exerciseOwnerFundingPrivateObservation({sandbox,target,admin,business,registry,directory,originalFiles,onStage}){
 onStage('funding-private-observation');const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 const envelope=await limitedCapture({roleAdmin:sandbox.admin,target,business,migrations,capture:captureOwnerFundingPrivateCandidate}),data=envelope.forRecoveryTools();
 assert.equal(data.profile,'crest.private-owner-funding-instance-candidate.v1');assert.equal(data.sources.length,230);assert.equal(data.financial.journalBalanced,true);
 assert.equal(data.financial.ownerCustody?.ownerFundingCapacity.correctionCapacityReplayed,true);assert.equal(data.financial.ownerCustody?.corrections?.derivedMovementGeometryVerified,true);
 assert.equal(data.financial.ownerCustody?.controlTotalsVerified,true);
 assert(data.financial.ownerFundingSourceConsistency?.proofs.length>0);for(const proof of data.financial.ownerFundingSourceConsistency.proofs){assert.equal(proof.ownerFundingCorrections?.correctionPostingSourcesVerified,true);assert.equal(proof.ownerSettlements?.settlementPostingSourcesVerified,true);}assert.equal(data.financial.fullBusinessReconciliationVerified,false);
 const keys=data.foreignKeys.filter(key=>['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions'].includes(key.source));
 assert(keys.length>0&&keys.every(foreignKey=>foreignKey.verification==='snapshot_no_orphans'&&foreignKey.constraintValidated));
 for(const name of ['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions'])assert(data.sources.find(source=>source.source===name).rows.length>0);
 onStage('funding-original-file-recovery');const pointId=randomUUID(),originalRecovery=await recoverPublishedOriginals({capture:envelope,originalFiles,directory,mode:'ownerFunding',pointId});assert.equal(originalRecovery.pointId,pointId);assert.equal(originalRecovery.snapshotId,data.snapshotId);
 onStage('funding-encrypted-restore');
 const extra=[
  'planning/proposals/20270509170000_owner_contribution_movements.sql',
  'planning/proposals/20270509180000_owner_funding_conversion.sql',
  'planning/proposals/20270509190000_owner_funding_restoration.sql',
  'planning/proposals/20270509200000_owner_funding_retirement.sql',
  'planning/proposals/20270509210000_owner_funding_source_vocabulary.sql',
 ];
 let fundingFence;const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async restoredAdmin=>{
  onStage('funding-restored-private-observation');const url=new URL(target);url.hostname=restoredAdmin.host;url.port=String(restoredAdmin.port);url.pathname='/'+restoredAdmin.database;
  const afterEnvelope=await limitedCapture({roleAdmin:restoredAdmin,target:url.toString(),business,migrations,capture:captureOwnerFundingPrivateCandidate}),after=afterEnvelope.forRecoveryTools();
  assert.equal(after.sources.length,230);assert.equal(after.recordCount,data.recordCount);assert.deepEqual(after.routines,data.routines);assert.deepEqual(after.schema,data.schema);assert.deepEqual(after.foreignKeys,data.foreignKeys);
  for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents','journalBalanced','ownerCustody','ownerFundingSourceConsistency','fullBusinessReconciliationVerified'])assert.deepEqual(after.financial[key],data.financial[key]);
  for(const source of data.sources){const actual=after.sources.find(row=>row.source===source.source);assert(actual);assert.deepEqual(actual.columns,source.columns);assert.deepEqual(actual.excluded,source.excluded);assert.deepEqual(actual.types,source.types);assert.deepEqual(actual.primaryKey,source.primaryKey);assert.deepEqual(normalize(actual),normalize(source));}
  assert.throws(()=>compareOwnerFundingRestoredDatabase({source:envelope,restored:envelope,pointId:randomUUID()}));
  assert.throws(()=>compareOwnerCustodyRestoredDatabase({source:envelope,restored:afterEnvelope,pointId:randomUUID()}));
  const comparison=compareOwnerFundingRestoredDatabase({source:envelope,restored:afterEnvelope,pointId});
  onStage('funding-restored-write-fence');fundingFence=await exerciseRestoredFence({admin:restoredAdmin,target:url.toString(),comparison,directory,mode:'ownerFunding'});
 },{schemaVersion:150,openingBalanceDetails:true,additionalProposals:[...fee150Parts,...ownerCustodyParts,...extra],diagnosticDirectory:directory});
 assert.equal(fundingFence?.pointId,pointId);assert.equal(originalRecovery.destinationObjectStoreApplied,true);
 const proof={...restored,profile:'crest.held-owner-funding-private-observation.v1',sourceCount:230,recordCount:data.recordCount,routineCount:data.routines.routineCount,routineSha256:data.routines.sha256,schemaObjectCount:data.schema.objectCount,schemaCatalogSha256:data.schema.sha256,limitedBackupLogin:true,independentEncryptedDatabaseRestore:true,wrongKeyAndCorruptionRefused:true,allPrivateRowsAndFinancialControlsEqualAfterRestore:true,currentPointOriginalObjectsApplied:originalRecovery.destinationObjectStoreApplied===true,originalFilePointMatchesDatabaseFence:fundingFence?.pointId===originalRecovery.pointId,catalogPinned:true,recoveryEpochRotationAccepted:fundingFence?.securityAndRecoveryEpochsRotated===true,limitedRestoredBackupLogin:true,allDeclaredPrivateRowsCaptured:true,exactPhysicalColumns:true,addedForeignKeysChecked:keys.length,journalBalanced:true,ownerFundingSourceConsistency:data.financial.ownerFundingSourceConsistency,ownerCustody:data.financial.ownerCustody,fullBusinessReconciliationVerified:false,completeBackup:false,normalRecoveryAdmitted:false,realUseReady:false};
 await writeFile(directory+'/funding-private-observation.json',JSON.stringify(proof,null,2)+'\n');
 await writeFile(directory+'/funding-private-row-digests.json',JSON.stringify(data.sources.map(source=>({source:source.source,records:source.rows.length,sha256:createHash('sha256').update(JSON.stringify(normalize(source))).digest('hex')})),null,2)+'\n');
 return proof;
}

export async function assertPriorFundingProfileRefusesCustodyRanges({sandbox,target,admin,business,registry}){
 const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 const capture=()=>limitedCapture({roleAdmin:sandbox.admin,target,business,migrations,capture:captureOwnerFundingPrivateCandidate});
 await assert.rejects(capture(),error=>error.stage==='reader');
 await admin.query('GRANT SELECT ON crest.owner_custody_range_movements TO crest_backup_reader');
 try{await assert.rejects(capture(),error=>error.stage==='catalog');}finally{await admin.query('REVOKE SELECT ON crest.owner_custody_range_movements FROM crest_backup_reader');}
}
export async function exerciseOwnerOpeningPrivateObservationRecovery({sandbox,target,admin,business,registry,directory,originalFiles,onStage}){
 for(const proposal of ownerOpeningPrivateCandidateProposals)assert.equal(createHash('sha256').update(await readFile(proposal.file)).digest('hex'),proposal.sha256);
 assert.equal(createHash('sha256').update(JSON.stringify(ownerOpeningPrivateCandidateProposals)).digest('hex'),ownerOpeningPrivateCandidateCatalog.cohortDefinitionSha256);
 onStage('opening-private-observation');const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 const envelope=await limitedCapture({roleAdmin:sandbox.admin,target,business,migrations,capture:captureOwnerOpeningPrivateCandidate}),data=envelope.forRecoveryTools();
 assert.equal(data.profile,'crest.private-owner-opening-instance-candidate.v1');assert.equal(data.sources.length,232);assert.equal(data.financial.journalBalanced,true);
 const controls=data.financial.ownerOpeningSourceConsistency;assert.equal(controls.businesses,2);for(const proof of controls.proofs){assert.equal(proof.sourceConsistencyVerified,true);assert.equal(proof.ownerCapacity.journalControlBalancesMatched,true);assert.equal(proof.ownerCapacity.ownerFundingAndCustodyCapacityReplayed,true);}assert.equal(data.financial.fullBusinessReconciliationVerified,false);
 const keys=data.foreignKeys.filter(key=>['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions'].includes(key.source));
 assert(keys.length>0&&keys.every(foreignKey=>foreignKey.verification==='snapshot_no_orphans'&&foreignKey.constraintValidated));
 for(const name of ['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions'])assert(data.sources.find(source=>source.source===name).rows.length>0);
 onStage('opening-original-file-recovery');const pointId=randomUUID(),originalRecovery=await recoverPublishedOriginals({capture:envelope,originalFiles,directory,mode:'ownerOpening',pointId});assert.equal(originalRecovery.pointId,pointId);assert.equal(originalRecovery.snapshotId,data.snapshotId);
 onStage('opening-encrypted-restore');
 const schemaQuery=(await readFile('src/tooling/recovery-schema-catalog.ts','utf8')).match(/snapshot[.]query\(\x60([\s\S]*?)\x60\)/)[1].replaceAll('\\"','"');
 const diagnostic=async client=>{await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');try{await client.query('SET LOCAL search_path=pg_catalog');return (await client.query(schemaQuery)).rows;}finally{await client.query('ROLLBACK');}};
 const sourceSchemaRows=await diagnostic(admin);
 const extra=ownerOpeningPrivateCandidateProposals.slice(ownerCustodyParts.length).map(row=>row.file);
 let openingFence;const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async restoredAdmin=>{
  onStage('opening-restored-private-observation');const url=new URL(target);url.hostname=restoredAdmin.host;url.port=String(restoredAdmin.port);url.pathname='/'+restoredAdmin.database;
  const observed=(await limitedCapture({roleAdmin:restoredAdmin,target:url.toString(),business,migrations,capture:observeOwnerOpeningPrivateSources})).forRecoveryTools();
  await writeFile(directory+'/opening-restored-catalog-observation.json',JSON.stringify({routines:observed.routines,schema:observed.schema,sourceRoutines:data.routines,sourceSchema:data.schema},null,2)+'\n');
  const restoredSchemaRows=await diagnostic(restoredAdmin);
  if(observed.schema.sha256!==data.schema.sha256){await writeFile(directory+'/opening-source-schema-catalog.json',JSON.stringify(sourceSchemaRows));await writeFile(directory+'/opening-restored-schema-catalog.json',JSON.stringify(restoredSchemaRows));}
  const afterEnvelope=await limitedCapture({roleAdmin:restoredAdmin,target:url.toString(),business,migrations,capture:captureOwnerOpeningPrivateCandidate}),after=afterEnvelope.forRecoveryTools();
  assert.equal(after.sources.length,232);assert.equal(after.recordCount,data.recordCount);assert.deepEqual(after.routines,data.routines);assert.deepEqual(after.schema,data.schema);assert.deepEqual(after.foreignKeys,data.foreignKeys);
  for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents','journalBalanced','ownerCustody','ownerOpeningSourceConsistency','fullBusinessReconciliationVerified'])assert.deepEqual(after.financial[key],data.financial[key]);
  for(const source of data.sources){const actual=after.sources.find(row=>row.source===source.source);assert(actual);assert.deepEqual(actual.columns,source.columns);assert.deepEqual(actual.excluded,source.excluded);assert.deepEqual(actual.types,source.types);assert.deepEqual(actual.primaryKey,source.primaryKey);assert.deepEqual(normalize(actual),normalize(source));}
  assert.throws(()=>compareOwnerOpeningRestoredDatabase({source:envelope,restored:envelope,pointId:randomUUID()}));
  assert.throws(()=>compareOwnerCustodyRestoredDatabase({source:envelope,restored:afterEnvelope,pointId:randomUUID()}));
  const comparison=compareOwnerOpeningRestoredDatabase({source:envelope,restored:afterEnvelope,pointId});
  onStage('opening-restored-write-fence');openingFence=await exerciseRestoredFence({admin:restoredAdmin,target:url.toString(),comparison,directory,mode:'ownerOpening'});
 },{schemaVersion:150,openingBalanceDetails:true,additionalProposals:[...fee150Parts,...ownerCustodyParts,...extra],diagnosticDirectory:directory});
 assert.equal(openingFence?.businessCount,2);assert.equal(openingFence?.ownerCount,2);assert.equal(openingFence?.revokedSessionCount,2);
 assert.equal(openingFence?.pointId,pointId);assert.equal(originalRecovery.destinationObjectStoreApplied,true);
 const proof={...restored,profile:'crest.held-owner-opening-private-observation.v1',sourceCount:232,recordCount:data.recordCount,routineCount:data.routines.routineCount,routineSha256:data.routines.sha256,schemaObjectCount:data.schema.objectCount,schemaCatalogSha256:data.schema.sha256,limitedBackupLogin:true,independentEncryptedDatabaseRestore:true,wrongKeyAndCorruptionRefused:true,allPrivateRowsAndFinancialControlsEqualAfterRestore:true,currentPointOriginalObjectsApplied:originalRecovery.destinationObjectStoreApplied===true,originalFilePointMatchesDatabaseFence:openingFence?.pointId===originalRecovery.pointId,catalogPinned:true,recoveryEpochRotationAccepted:openingFence?.securityAndRecoveryEpochsRotated===true,limitedRestoredBackupLogin:true,allDeclaredPrivateRowsCaptured:true,exactPhysicalColumns:true,addedForeignKeysChecked:keys.length,journalBalanced:true,ownerOpeningSourceConsistency:data.financial.ownerOpeningSourceConsistency,allBusinessesVerified:controls.businesses,fullBusinessReconciliationVerified:false,completeBackup:false,normalRecoveryAdmitted:false,realUseReady:false};
 await writeFile(directory+'/opening-private-observation.json',JSON.stringify(proof,null,2)+'\n');
 await writeFile(directory+'/opening-private-row-digests.json',JSON.stringify(data.sources.map(source=>({source:source.source,records:source.rows.length,sha256:createHash('sha256').update(JSON.stringify(normalize(source))).digest('hex')})),null,2)+'\n');
 return proof;
}

export async function exerciseOwnerMoneyPrivateRecovery({sandbox,target,admin,business,registry,directory,originalFiles,onStage}){
 for(const proposal of ownerMoneyPrivateCandidateProposals)assert.equal(createHash('sha256').update(await readFile(proposal.file)).digest('hex'),proposal.sha256);
 assert.equal(createHash('sha256').update(JSON.stringify(ownerMoneyPrivateCandidateProposals)).digest('hex'),ownerMoneyPrivateCandidateCatalog.cohortDefinitionSha256);
 await assert.rejects(limitedCapture({roleAdmin:sandbox.admin,target,business,migrations:registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),capture:captureOwnerOpeningPrivateCandidate}));
 onStage('money-private-observation');const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 const envelope=await limitedCapture({roleAdmin:sandbox.admin,target,business,migrations,capture:captureOwnerMoneyPrivateCandidate}),data=envelope.forRecoveryTools();
 const signature='crest_commands.read_fictional_owner_return_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid)';await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_finance_preview');
 try{await assert.rejects(limitedCapture({roleAdmin:sandbox.admin,target,business,migrations,capture:captureOwnerMoneyPrivateCandidate}));}finally{await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');}
 assert.equal(data.profile,'crest.private-owner-money-instance-candidate.v1');assert.equal(data.sources.length,232);assert.equal(data.financial.journalBalanced,true);
 const controls=data.financial.ownerOpeningSourceConsistency;assert.equal(controls.businesses,2);for(const proof of controls.proofs){assert.equal(proof.sourceConsistencyVerified,true);assert.equal(proof.ownerCapacity.journalControlBalancesMatched,true);assert.equal(proof.ownerCapacity.ownerFundingAndCustodyCapacityReplayed,true);}assert.equal(data.financial.fullBusinessReconciliationVerified,false);
 const keys=data.foreignKeys.filter(key=>['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions'].includes(key.source));
 assert(keys.length>0&&keys.every(foreignKey=>foreignKey.verification==='snapshot_no_orphans'&&foreignKey.constraintValidated));
 for(const name of ['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions'])assert(data.sources.find(source=>source.source===name).rows.length>0);
 onStage('money-original-file-recovery');const pointId=randomUUID(),originalRecovery=await recoverPublishedOriginals({capture:envelope,originalFiles,directory,mode:'ownerMoney',pointId});assert.equal(originalRecovery.pointId,pointId);assert.equal(originalRecovery.snapshotId,data.snapshotId);
 onStage('money-encrypted-restore');
 const schemaQuery=(await readFile('src/tooling/recovery-schema-catalog.ts','utf8')).match(/snapshot[.]query\(\x60([\s\S]*?)\x60\)/)[1].replaceAll('\\"','"');
 const diagnostic=async client=>{await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');try{await client.query('SET LOCAL search_path=pg_catalog');return (await client.query(schemaQuery)).rows;}finally{await client.query('ROLLBACK');}};
 const sourceSchemaRows=await diagnostic(admin);
 const extra=ownerMoneyPrivateCandidateProposals.slice(ownerCustodyParts.length).map(row=>row.file);
 let openingFence;const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async restoredAdmin=>{
  onStage('money-restored-private-observation');const url=new URL(target);url.hostname=restoredAdmin.host;url.port=String(restoredAdmin.port);url.pathname='/'+restoredAdmin.database;
  const observed=(await limitedCapture({roleAdmin:restoredAdmin,target:url.toString(),business,migrations,capture:observeOwnerOpeningPrivateSources})).forRecoveryTools();
  await writeFile(directory+'/money-restored-catalog-observation.json',JSON.stringify({routines:observed.routines,schema:observed.schema,sourceRoutines:data.routines,sourceSchema:data.schema},null,2)+'\n');
  const restoredSchemaRows=await diagnostic(restoredAdmin);
  if(observed.schema.sha256!==data.schema.sha256){await writeFile(directory+'/money-source-schema-catalog.json',JSON.stringify(sourceSchemaRows));await writeFile(directory+'/money-restored-schema-catalog.json',JSON.stringify(restoredSchemaRows));}
  const afterEnvelope=await limitedCapture({roleAdmin:restoredAdmin,target:url.toString(),business,migrations,capture:captureOwnerMoneyPrivateCandidate}),after=afterEnvelope.forRecoveryTools();
  assert.equal(after.sources.length,232);assert.equal(after.recordCount,data.recordCount);assert.deepEqual(after.routines,data.routines);assert.deepEqual(after.schema,data.schema);assert.deepEqual(after.foreignKeys,data.foreignKeys);
  for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents','journalBalanced','ownerCustody','ownerOpeningSourceConsistency','fullBusinessReconciliationVerified'])assert.deepEqual(after.financial[key],data.financial[key]);
  for(const source of data.sources){const actual=after.sources.find(row=>row.source===source.source);assert(actual);assert.deepEqual(actual.columns,source.columns);assert.deepEqual(actual.excluded,source.excluded);assert.deepEqual(actual.types,source.types);assert.deepEqual(actual.primaryKey,source.primaryKey);assert.deepEqual(normalize(actual),normalize(source));}
  assert.throws(()=>compareOwnerMoneyRestoredDatabase({source:envelope,restored:envelope,pointId:randomUUID()}));
  assert.throws(()=>compareOwnerCustodyRestoredDatabase({source:envelope,restored:afterEnvelope,pointId:randomUUID()}));
  assert.throws(()=>compareOwnerOpeningRestoredDatabase({source:envelope,restored:afterEnvelope,pointId:randomUUID()}));
  const comparison=compareOwnerMoneyRestoredDatabase({source:envelope,restored:afterEnvelope,pointId});
  onStage('money-restored-write-fence');openingFence=await exerciseRestoredFence({admin:restoredAdmin,target:url.toString(),comparison,directory,mode:'ownerMoney'});
 },{schemaVersion:150,openingBalanceDetails:true,additionalProposals:[...fee150Parts,...ownerCustodyParts,...extra],diagnosticDirectory:directory});
 assert.equal(openingFence?.businessCount,2);assert.equal(openingFence?.ownerCount,2);assert.equal(openingFence?.revokedSessionCount,2);
 assert.equal(openingFence?.pointId,pointId);assert.equal(originalRecovery.destinationObjectStoreApplied,true);
 const proof={...restored,profile:'crest.held-owner-money-private-observation.v1',sourceCount:232,recordCount:data.recordCount,routineCount:data.routines.routineCount,routineSha256:data.routines.sha256,schemaObjectCount:data.schema.objectCount,schemaCatalogSha256:data.schema.sha256,limitedBackupLogin:true,independentEncryptedDatabaseRestore:true,wrongKeyAndCorruptionRefused:true,allPrivateRowsAndFinancialControlsEqualAfterRestore:true,currentPointOriginalObjectsApplied:originalRecovery.destinationObjectStoreApplied===true,originalFilePointMatchesDatabaseFence:openingFence?.pointId===originalRecovery.pointId,catalogPinned:true,recoveryEpochRotationAccepted:openingFence?.securityAndRecoveryEpochsRotated===true,limitedRestoredBackupLogin:true,allDeclaredPrivateRowsCaptured:true,exactPhysicalColumns:true,addedForeignKeysChecked:keys.length,journalBalanced:true,ownerOpeningSourceConsistency:data.financial.ownerOpeningSourceConsistency,allBusinessesVerified:controls.businesses,fullBusinessReconciliationVerified:false,completeBackup:false,normalRecoveryAdmitted:false,realUseReady:false};
 await writeFile(directory+'/money-private-observation.json',JSON.stringify(proof,null,2)+'\n');
 await writeFile(directory+'/money-private-row-digests.json',JSON.stringify(data.sources.map(source=>({source:source.source,records:source.rows.length,sha256:createHash('sha256').update(JSON.stringify(normalize(source))).digest('hex')})),null,2)+'\n');
 return proof;
}
