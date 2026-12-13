import {exerciseBusinessTransfer147InstanceSources} from './business-transfer147-instance-sources.mjs';
// Actual limited backup reader and independent encrypted PostgreSQL rehearsal.
// This does not activate a recovery profile or reopen an application.
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import pg from 'pg';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {exerciseOpeningFundsCandidateRestore} from './opening-funds-candidate-restore.mjs';
import {businessTransfer147Parts} from './business-transfer147-candidate.mjs';
export async function exerciseBusinessTransfer147Recovery({sandbox,target,admin,owner,candidate,directory}){
 // Observe the migration's real runtime ACLs. No fixture grant/revoke may
 // fabricate the normal application's execution surface before capture.
 assert.equal((await admin.query("SELECT has_function_privilege('crest_finance_preview', 'crest_commands.read_fictional_business_transfer_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)', 'EXECUTE') AS allowed")).rows[0].allowed,true);
 const login='crest_transfer_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let client;
 await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 try{
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=login;url.password=password;
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();
  await verifyRecoveryBackupReader(client,candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})));
  const captured=await withRecoveryBackupLease(client,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>{
   const routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal),finance=(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools();return {routines,schema,finance};
  }));client=undefined;
  const registrySha256=createHash('sha256').update(JSON.stringify(candidate.registry,null,2)+'\n').digest('hex');
  const catalog={sourceSchemaVersion:147,registered:false,migrationRegistrySha256:registrySha256,migrationSha256:candidate.sha256,routineCount:captured.value.routines.routineCount,routineSha256:captured.value.routines.sha256,schemaObjectCount:captured.value.schema.objectCount,schemaSha256:captured.value.schema.sha256};
  await writeFile(directory+'/catalog-proof.json',JSON.stringify(catalog,null,2)+'\n');
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();
  const privateSources=await exerciseBusinessTransfer147InstanceSources({sandbox,client,owner,candidate,directory});client=undefined;
  const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async destination=>{
   await destination.query('SET ROLE crest_backup_reader');
   const observed=await withRecoveryBackupLease(destination,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>{
    const routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal),finance=(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools();return {routines,schema,finance};
   }));
   assert.equal(observed.value.routines.sha256,captured.value.routines.sha256);assert.equal(observed.value.schema.sha256,captured.value.schema.sha256);
   for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents'])assert.deepEqual(observed.value.finance[key],captured.value.finance[key]);
  },{schemaVersion:147,openingBalanceDetails:true,additionalProposals:businessTransfer147Parts,diagnosticDirectory:directory});
  const result={...restored,privateSources,profile:'crest.held-business-transfer147-restore-rehearsal.v1',actualLimitedBackupLogin:true,independentTransferSourceKernelVerified:true,financialControlRowsEqual:true,exactRoutineAndSchemaCatalogsEqual:true,applicationReopenAccepted:false};
  await writeFile(directory+'/recovery-proof.json',JSON.stringify(result,null,2)+'\n');return result;
 }finally{await client?.end();await sandbox.admin.query('DROP ROLE "'+login+'"');}
}
