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
export async function captureExternalMatchRecoveryControls159({admin,target,business,registered=false,expectedActions=29}){
 const permissions=JSON.parse(await readFile('planning/OWNER_EXTERNAL_MATCH159_RUNTIME_ROUTINES.json'));
 for(const definition of permissions.functions){
  const owner=(await admin.query('SELECT r.rolname AS owner FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner WHERE p.oid=$1::regprocedure',[definition.signature])).rows[0];assert.equal(owner.owner,definition.owner);
  for(const role of['crest_finance_preview','crest_web','crest_export','crest_backup_reader'])assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',[role,definition.signature,'EXECUTE'])).rows[0].allowed,permissions.grants.some(grant=>grant.signature===definition.signature&&grant.role===role));
 }
 const registry=JSON.parse(await readFile(registered?'tests/support/registered159-migration-checksums.json':'tests/support/registered158-migration-checksums.json')),migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),login='crest_matching_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');assert.equal(migrations.length,registered?159:158);
 await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
 const url=new URL(target);url.username=login;url.password=password;let client;
 try{
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:10000});await client.connect();await verifyRecoveryBackupReader(client,migrations);
  const captured=await withRecoveryBackupLease(client,business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>{
   if(!registered)await assert.rejects(captureRecoveryFinancialControls(snapshot,signal),error=>error.name==='RecoveryFinancialControlsError'&&error.stage==='snapshot');
   return {financial:(await captureRecoveryFinancialControls(snapshot,signal,registered?undefined:'ownerExternalMatch')).forRecoveryTools(),originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools(),foreignKeys:await captureInstanceSourceReferences(snapshot,signal,'ownerExternalMatch'),routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)};
  }));client=undefined;
  const {snapshotId,...financial}=captured.value.financial,{snapshotId:originalSnapshotId,...originals}=captured.value.originals;assert(snapshotId);assert.equal(originalSnapshotId,snapshotId);assert.equal(financial.journalBalanced,true);assert.equal(financial.fullBusinessReconciliationVerified,false);assert.equal(financial.completeBackup,false);
  const proof=financial.ownerExternalMatchSourceConsistency;assert.equal(proof.businesses,1);assert.equal(proof.proofs[0].businessId,business);assert.equal(proof.proofs[0].matching.actions,expectedActions);assert.equal(proof.proofs[0].matching.retirements,expectedActions===0?0:2);assert.equal(proof.proofs[0].sourceConsistencyVerified,true);assert.equal(proof.proofs[0].externalCoverageVerified,false);assert.equal(proof.proofs[0].closeAuthorized,false);
  const matching=captured.value.foreignKeys.filter(key=>key.source==='crest.owner_external_match_actions');assert.equal(matching.length,5);assert(matching.every(foreignKey=>foreignKey.verification==='snapshot_no_orphans'&&foreignKey.constraintValidated));
  return {financial,originals,foreignKeys:captured.value.foreignKeys,routines:captured.value.routines,schema:captured.value.schema,restrictedBackupReader:true,olderDefaultCannotSkipMatching:!registered,registeredSource:registered,normalRecoveryAdmission:false,completeBackup:false};
 }finally{await client?.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
}
