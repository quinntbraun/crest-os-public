import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {assembleUnclassifiedInflowReturn} from '../../scripts/assemble-unclassified-inflow-return.mjs';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureUnclassifiedInflowReturnReferences,captureUnclassifiedInflowReturnInventory} from '../../src/tooling/recovery-unclassified-inflow-return-inventory.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';

assert.equal(process.env.CREST_ENV,'test');
test('held return inventory covers every source and FK through a restricted login before populated rehearsal',{timeout:180000},async()=>{
 let cluster,sandbox,admin,login;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database();admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);const assembly=await assembleUnclassifiedInflowReturn();await sandbox.applyHeldSql(admin,assembly.sql);
  const migrations=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  login='inflow_return_'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  const open=async()=>{const connection=new URL(target);connection.username=login;connection.password=password;const client=new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});await client.connect();return client;};
  const reader=await open();try{await verifyRecoveryBackupReader(reader,migrations);await assert.rejects(reader.query('DELETE FROM crest.unclassified_inflow_returns WHERE false'),{code:'42501'});await assert.rejects(reader.query('SET ROLE pg_read_all_data'),{code:'42501'});await assert.rejects(reader.query('CREATE TABLE public.forbidden_return_source(id uuid)'),{code:'42501'});
   let rawSchema;const originalQuery=reader.query.bind(reader);reader.query=async(...args)=>{const value=await originalQuery(...args);if(String(args[0]).startsWith('WITH namespaces AS'))rawSchema=structuredClone(value.rows);return value;};
   const result=(await withRecoveryBackupLease(reader,randomUUID(),AbortSignal.timeout(90000),lease=>lease.capture(async(snapshot,signal)=>{
    const references=await captureUnclassifiedInflowReturnReferences(snapshot,signal),capture=await captureUnclassifiedInflowReturnInventory(snapshot,signal),routines=await captureRecoveryRoutineCatalog(snapshot,signal);
    await assert.rejects(()=>captureRecoverySchemaCatalog(snapshot,signal),error=>error.name==='RecoverySchemaCatalogError'&&error.stage==='manifest');assert(Array.isArray(rawSchema)&&rawSchema.length>20803);
    return {references,capture,routines};
   }))).value;
   assert.equal(result.capture.sourceCount,253);assert.equal(result.capture.sources.find(source=>source.source==='crest.unclassified_inflow_returns').rows,0);assert.equal(result.references.filter(row=>row.source==='crest.unclassified_inflow_returns').length,10);assert.equal(result.references.length,1095);assert(result.references.filter(row=>row.source==='crest.unclassified_inflow_returns').every(row=>row.verification==='snapshot_no_orphans'));
   const tampered=await open();await admin.query("INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES('20270528185700','synthetic_unknown_future','{}'::text[])");
   await withRecoveryBackupLease(tampered,randomUUID(),AbortSignal.timeout(30000),lease=>lease.capture(async(snapshot,signal)=>{await assert.rejects(()=>captureUnclassifiedInflowReturnReferences(snapshot,signal),{message:'UNCLASSIFIED_INFLOW_RETURN_INVENTORY_REVIEW_REQUIRED'});await assert.rejects(()=>captureUnclassifiedInflowReturnInventory(snapshot,signal),{message:'UNCLASSIFIED_INFLOW_RETURN_INVENTORY_REVIEW_REQUIRED'});}));
   const evidenceDirectory='.local/inflow-return-catalog-'+randomUUID();await mkdir(evidenceDirectory);await writeFile(evidenceDirectory+'/raw-schema.json',JSON.stringify(rawSchema)+'\n',{flag:'wx'});await writeFile(evidenceDirectory+'/routines.json',JSON.stringify(result.routines)+'\n',{flag:'wx'});
   console.log(JSON.stringify({assemblySha256:assembly.sha256,sources:result.capture.sourceCount,foreignKeys:result.references.length,newSourceForeignKeys:10,csvRoundtrip:true,actualRestrictedLogin:true,unsafeAccessDenied:true,unknownFutureRefused:true,routines:result.routines.routineCount,schemaObjects:rawSchema.length,evidenceDirectory,normalSchemaCaptureRefused:true,populatedWorkflowExecuted:false,actualRestoreExecuted:false,normalRecoveryAdmission:false,completeBackup:false}));
  }finally{await reader.end().catch(()=>{});}
 }finally{if(login&&admin)await admin.query('DROP ROLE "'+login+'"');await sandbox?.close();await cluster?.close();}
});
