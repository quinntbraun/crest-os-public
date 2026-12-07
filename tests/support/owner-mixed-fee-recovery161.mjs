import assert from 'node:assert/strict';
import {captureInstanceSources161,formatInstanceSourceExport161,captureInstanceSources162,formatInstanceSourceExport162} from '../../src/tooling/operator-source-export.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory.ts';
import {captureInstanceSourceReferences} from '../../src/tooling/instance-source-references.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {ownerExternalMatch160SourceProfile} from '../../src/tooling/owner-external-match160-catalog.ts';

export async function captureMixedFeeRecovery161({admin,target,business,sandbox,catalogObservationPath,sourceSchemaVersion=160,expectedMixedFees=4,expectedRetirements=1}){
 assert([160,161,162].includes(sourceSchemaVersion));const registry=JSON.parse(await readFile(sourceSchemaVersion===162?'tests/support/registered162-migration-checksums.json':sourceSchemaVersion===161?'tests/support/registered161-migration-checksums.json':'tests/support/registered160-migration-checksums.json')),migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));assert.equal(migrations.length,sourceSchemaVersion);
 const login='crest_mixed_fee_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
 await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
 const url=new URL(target);url.username=login;url.password=password;let client;
 try{
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:10000});await client.connect();await verifyRecoveryBackupReader(client,migrations);
  const capture=await withRecoveryBackupLease(client,business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>{
   try{
   for(const mode of (sourceSchemaVersion===161||sourceSchemaVersion===162)?['ownerCustodyFees']:[undefined,'ownerCustodyFees'])await assert.rejects(captureRecoveryFinancialControls(snapshot,signal,mode),error=>error.name==='RecoveryFinancialControlsError'&&error.stage===((sourceSchemaVersion===161||sourceSchemaVersion===162)?'snapshot':'source_events'));
   return {financial:(await captureRecoveryFinancialControls(snapshot,signal,(sourceSchemaVersion===161||sourceSchemaVersion===162)?undefined:'ownerMixedFees')).forRecoveryTools(),originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools(),foreignKeys:await captureInstanceSourceReferences(snapshot,signal,'ownerMixedFees'),routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)};
   }catch(error){await writeFile('.local/owner-fee161-recovery-failure.json',JSON.stringify({name:error.name,stage:error.stage,checkStage:error.checkStage,code:error.code,...(error.name==='AssertionError'?{actual:error.actual instanceof Error?{name:error.actual.name,stage:error.actual.stage,code:error.actual.code}:error.actual,expected:String(error.expected)}:{})},null,2));throw error;}
  }));client=undefined;
  if(catalogObservationPath)await writeFile(catalogObservationPath,JSON.stringify({routines:capture.value.routines,schema:capture.value.schema},null,2));
  let registeredInstanceProof;
  if((sourceSchemaVersion===161||sourceSchemaVersion===162)){
   client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000});await client.connect();const instance=await(sourceSchemaVersion===162?captureInstanceSources162:captureInstanceSources161)({client,leaseBusinessId:business,migrations},new AbortController().signal);client=undefined;const data=instance.forRecoveryTools(),files=(sourceSchemaVersion===162?formatInstanceSourceExport162:formatInstanceSourceExport161)(instance);assert.equal(data.sources.length,236);assert.equal(data.profile,'crest.private-instance-source'+sourceSchemaVersion+'.v1');assert.equal(JSON.parse(Buffer.from(files['instance_manifest.json']).toString()).sourceSchemaVersion,sourceSchemaVersion);
   const neutral=await sandbox.connect(await sandbox.database());try{await neutral.query(Buffer.from(files['instance_reimport.sql']).toString());for(const source of data.sources){const rows=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows);}}finally{await neutral.end();}
   registeredInstanceProof={sources:236,allCsvAndNeutralReimportRowsExact:true,typedFeeFkRetained:true};
  }
  const {snapshotId,...financial}=capture.value.financial,{snapshotId:originalSnapshotId,...originals}=capture.value.originals;assert(snapshotId);assert.equal(originalSnapshotId,snapshotId);assert.equal(financial.journalBalanced,true);assert.equal(financial.fullBusinessReconciliationVerified,false);assert.equal(financial.completeBackup,false);
  const proof=financial.ownerMixedFeeSourceConsistency;assert.equal(proof.businesses,1);const ownerProof=proof.proofs[0];assert.equal(ownerProof.businessId,business);assert.equal(ownerProof.fullOwnerSourceConsistencyVerified,true);assert.equal(ownerProof.globalCustodyAndPersonalCapacityVerified,true);assert.equal(ownerProof.feeSources.ledger.mixedStandaloneFees,expectedMixedFees);assert.equal(ownerProof.feeSources.ledger.retirements,expectedRetirements);assert.equal(ownerProof.ownerSources.baseline.evidenceAndFinance.financial.ownerCapacity.journalControlBalancesMatched,true);
  assert.notEqual(capture.value.routines.sha256,ownerExternalMatch160SourceProfile.routineSha256);assert.notEqual(capture.value.schema.sha256,ownerExternalMatch160SourceProfile.schemaSha256);
  const feeReference=capture.value.foreignKeys.find(key=>key.source==='crest.owner_funding_splits'&&key.name==='owner_funding_fee_fk');assert(feeReference);assert.deepEqual(feeReference.columns,['business_id','money_account_fee_id']);assert.equal(feeReference.target,'crest.money_account_fees');assert.equal(feeReference.verification,'snapshot_no_orphans');assert.equal(feeReference.constraintValidated,true);
  assert(capture.value.foreignKeys.every(key=>['snapshot_no_orphans','excluded_column','external_source'].includes(key.verification)));
  return {registeredInstanceProof,financial,originals,foreignKeys:capture.value.foreignKeys,routines:capture.value.routines,schema:capture.value.schema,restrictedBackupReader:true,olderRecoveryCannotOmitTypedFeeSource:true,registered161DefaultFinancialControls:sourceSchemaVersion===161,registeredDefaultFinancialControls:sourceSchemaVersion===161||sourceSchemaVersion===162,registered:false,normalRecoveryAdmission:false,completeBackup:false};
 }finally{await client?.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
}
