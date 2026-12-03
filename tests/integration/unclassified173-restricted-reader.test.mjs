import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomBytes,randomUUID} from 'node:crypto';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {captureInstanceSourceReferences} from '../../src/tooling/instance-source-references.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {unclassifiedSourceAdditions} from '../../src/bookkeeping/unclassified-source-columns.ts';

test('proposed173 retains strict backup-login restrictions and complete new-source relationship coverage',{timeout:180000},async()=>{
 let cluster,sandbox,reader,admin,login;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database();admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);
  const migrations=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  login='reader173_'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');
  await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');
  await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  const connection=new URL(target);connection.username=login;connection.password=password;
  const connect=async()=>{const client=new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});await client.connect();return client;};
  reader=await connect();assert.equal((await verifyRecoveryBackupReader(reader,migrations)).sourceSchemaVersion,173);
  for(const [unsafe,safe]of [['ADMIN TRUE','ADMIN FALSE'],['SET TRUE','SET FALSE'],['INHERIT FALSE','INHERIT TRUE']]){
   await admin.query('GRANT pg_read_all_data TO crest_backup_reader WITH '+unsafe);
   try{await assert.rejects(()=>verifyRecoveryBackupReader(reader,migrations),{name:'RecoveryBackupReaderError'});}
   finally{await admin.query('GRANT pg_read_all_data TO crest_backup_reader WITH '+safe);}
   await verifyRecoveryBackupReader(reader,migrations);
  }
  await assert.rejects(reader.query('CREATE TABLE public.forbidden173(id integer)'),{code:'42501'});
  await assert.rejects(reader.query('UPDATE auth.users SET updated_at=updated_at WHERE false'),{code:'42501'});
  await assert.rejects(reader.query('SET ROLE pg_read_all_data'),{code:'42501'});
  const result=(await withRecoveryBackupLease(reader,randomUUID(),AbortSignal.timeout(90000),lease=>lease.capture(async(snapshot,signal)=>{
   const references=await captureInstanceSourceReferences(snapshot,signal,'unclassified173');
   for(const source of unclassifiedSourceAdditions){const own=references.filter(row=>row.source===source.source);assert(own.length>0);assert(own.every(row=>row.verification==='snapshot_no_orphans'));}
   assert(references.some(row=>row.source==='crest.financial_events'&&row.columns.includes('unclassified_money_item_id')&&row.verification==='snapshot_no_orphans'));
   assert(references.some(row=>row.source==='crest.business_transfer_legs'&&row.columns.includes('unclassified_dispatch_resolution_id')&&row.verification==='snapshot_no_orphans'));
   return {foreignKeys:references.length,newSources:unclassifiedSourceAdditions.length};
  }))).value;
  const orphan=randomUUID();
  await admin.query('ALTER TABLE crest.unclassified_transfer_dispatch_resolutions DISABLE TRIGGER ALL');
  try{await admin.query("INSERT INTO crest.unclassified_transfer_dispatch_resolutions(id,business_id,transit_mapping_id,transfer_id,leg_id,request) VALUES($1,$2,$3,$4,$5,'{}'::jsonb)",[orphan,randomUUID(),randomUUID(),randomUUID(),randomUUID()]);}
  finally{await admin.query('ALTER TABLE crest.unclassified_transfer_dispatch_resolutions ENABLE TRIGGER ALL');}
  try{
   reader=await connect();await verifyRecoveryBackupReader(reader,migrations);
   await withRecoveryBackupLease(reader,randomUUID(),AbortSignal.timeout(90000),lease=>lease.capture(async(snapshot,signal)=>{
    await assert.rejects(()=>captureInstanceSourceReferences(snapshot,signal,'unclassified173'),{message:'INSTANCE_SOURCE_REFERENCES_REVIEW_REQUIRED'});
   }));
  }finally{
   await admin.query('ALTER TABLE crest.unclassified_transfer_dispatch_resolutions DISABLE TRIGGER ALL');
   try{await admin.query('DELETE FROM crest.unclassified_transfer_dispatch_resolutions WHERE id=$1',[orphan]);}
   finally{await admin.query('ALTER TABLE crest.unclassified_transfer_dispatch_resolutions ENABLE TRIGGER ALL');}
  }
  reader=await connect();await admin.query("INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES('20270528185700','synthetic_unknown_future','{}'::text[])");
  await assert.rejects(()=>verifyRecoveryBackupReader(reader,migrations),{name:'RecoveryBackupReaderError'});
  const future=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  await assert.rejects(()=>verifyRecoveryBackupReader(reader,future),{name:'RecoveryBackupReaderError'});
  await withRecoveryBackupLease(reader,randomUUID(),AbortSignal.timeout(30000),lease=>lease.capture(async(snapshot,signal)=>{
   await assert.rejects(()=>captureInstanceSourceReferences(snapshot,signal,'unclassified173'),{message:'INSTANCE_SOURCE_REFERENCES_REVIEW_REQUIRED'});
  }));
  console.log(JSON.stringify({...result,actualRestrictedLogin:true,unsafeMembershipsRefused:3,writesDenied:true,future174Refused:true,damagedSyntheticSourceRefused:true,populatedFinancialWorkflowExecuted:false,completeBackup:false}));
 }finally{await reader?.end().catch(()=>{});if(login&&admin)await admin.query('DROP ROLE "'+login+'"');await sandbox?.close();await cluster?.close();}
});
