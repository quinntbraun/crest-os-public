import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory.ts';
import {captureInstanceSourceReferences} from '../../src/tooling/instance-source-references.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {ownerExternalMatch160SourceProfile} from '../../src/tooling/owner-external-match160-catalog.ts';

export async function captureCustodyFeeRecovery161({admin,target,business}){
 const registry=JSON.parse(await readFile('tests/support/registered160-migration-checksums.json')),migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));assert.equal(migrations.length,160);
 const login='crest_fee_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
 await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
 const url=new URL(target);url.username=login;url.password=password;let client;
 try{
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:10000});await client.connect();await verifyRecoveryBackupReader(client,migrations);
  const capture=await withRecoveryBackupLease(client,business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>{
   await assert.rejects(captureRecoveryFinancialControls(snapshot,signal),error=>error.name==='RecoveryFinancialControlsError'&&error.stage==='source_events');
   return {financial:(await captureRecoveryFinancialControls(snapshot,signal,'ownerCustodyFees')).forRecoveryTools(),originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools(),foreignKeys:await captureInstanceSourceReferences(snapshot,signal,'ownerExternalMatch'),routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)};
  }));client=undefined;
  const {snapshotId,...financial}=capture.value.financial,{snapshotId:originalSnapshotId,...originals}=capture.value.originals;assert(snapshotId);assert.equal(originalSnapshotId,snapshotId);assert.equal(financial.journalBalanced,true);assert.equal(financial.fullBusinessReconciliationVerified,false);assert.equal(financial.completeBackup,false);
  const proof=financial.ownerCustodyFeeSourceConsistency;assert.equal(proof.businesses,1);assert.equal(proof.proofs[0].businessId,business);assert.equal(proof.proofs[0].baseline.evidenceAndFinance.financial.ledger.custodyStandaloneFees,1);assert.equal(proof.proofs[0].baseline.evidenceAndFinance.financial.ledger.retirements,1);assert.equal(proof.proofs[0].baseline.evidenceAndFinance.financial.ownerCapacity.journalControlBalancesMatched,true);assert.equal(proof.proofs[0].closeAuthorized,false);
  assert.notEqual(capture.value.routines.sha256,ownerExternalMatch160SourceProfile.routineSha256);assert.notEqual(capture.value.schema.sha256,ownerExternalMatch160SourceProfile.schemaSha256);
  assert(capture.value.foreignKeys.every(foreignKey=>foreignKey.verification==='snapshot_no_orphans'||foreignKey.verification==='excluded_column'||foreignKey.verification==='external_source'));
  return {financial,originals,foreignKeys:capture.value.foreignKeys,routines:capture.value.routines,schema:capture.value.schema,restrictedBackupReader:true,normal160CannotOmitHeldFee:true,registered:false,normalRecoveryAdmission:false,completeBackup:false};
 }finally{await client?.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
}
