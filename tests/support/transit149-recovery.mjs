import {exerciseTransit149InstanceSources} from './transit149-instance-sources.mjs';
// Limited backup login and independent encrypted restore; no application reopen.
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
import {transit149Parts} from './transit149-candidate.mjs';
export async function exerciseTransit149Recovery({sandbox,target,admin,owner,candidate,directory}){
 const login='crest_opening_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let client;
 await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 const migrations=candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 try{
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=login;url.password=password;
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();await verifyRecoveryBackupReader(client,migrations);
  const observe=async(snapshot,signal)=>{try{return {routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal),finance:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools()};}catch(error){await writeFile(directory+'/recovery-control-failure.json',JSON.stringify({name:error.name??null,stage:typeof error.stage==='string'&&/^[a-z_]+$/.test(error.stage)?error.stage:null,frames:typeof error.stack==='string'?error.stack.split('\n').filter(line=>line.trimStart().startsWith('at ')).slice(0,5):[]},null,2)+'\n');throw error;}};
  const captured=await withRecoveryBackupLease(client,owner.business,new AbortController().signal,lease=>lease.capture(observe));client=undefined;
  const catalog={sourceSchemaVersion:149,registered:candidate.registered,migrationRegistrySha256:createHash('sha256').update(JSON.stringify(candidate.registry,null,2)+'\n').digest('hex'),migrationSha256:candidate.sha256,routineCount:captured.value.routines.routineCount,routineSha256:captured.value.routines.sha256,schemaObjectCount:captured.value.schema.objectCount,schemaSha256:captured.value.schema.sha256};
  await writeFile(directory+'/catalog-proof.json',JSON.stringify(catalog,null,2)+'\n');
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();
  const privateSources=await exerciseTransit149InstanceSources({sandbox,client,owner,candidate,directory});client=undefined;
  const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async destination=>{
   await destination.query('SET ROLE crest_backup_reader');
   const observed=await withRecoveryBackupLease(destination,owner.business,new AbortController().signal,lease=>lease.capture(observe));
   assert.equal(observed.value.routines.sha256,captured.value.routines.sha256);assert.equal(observed.value.schema.sha256,captured.value.schema.sha256);
   for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents'])assert.deepEqual(observed.value.finance[key],captured.value.finance[key]);
  },{schemaVersion:149,openingBalanceDetails:true,additionalProposals:transit149Parts,diagnosticDirectory:directory});
  const result={...restored,privateSources,profile:'crest.registered-transfer-report149-restore-rehearsal.v1',actualLimitedBackupLogin:true,independentOpeningAndOrdinaryTransferKernelsVerified:true,financialControlRowsEqual:true,exactRoutineAndSchemaCatalogsEqual:true,applicationReopenAccepted:false};
  await writeFile(directory+'/recovery-proof.json',JSON.stringify(result,null,2)+'\n');return result;
 }finally{await client?.end();await sandbox.admin.query('DROP ROLE "'+login+'"');}
}
