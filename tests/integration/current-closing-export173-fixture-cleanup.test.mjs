import assert from 'node:assert/strict';
import {test} from 'node:test';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';

test('sequential current fixtures remove their owned native export role without adopting other operators roles',{timeout:120000},async()=>{
 let cluster,sandbox,probe;
 try{
  cluster=await recoveryCluster();probe=new pg.Client({connectionString:cluster.testDatabaseUrl,statement_timeout:5000});await probe.connect();
  for(let index=0;index<2;index++){
   sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
   await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target);
   assert.equal((await admin.query("SELECT count(*)::integer AS n FROM pg_roles WHERE rolname='crest_native_export_owner'")).rows[0].n,1);
   await sandbox.close();sandbox=undefined;
   assert.equal((await probe.query("SELECT count(*)::integer AS n FROM pg_roles WHERE rolname~'^crest_'")).rows[0].n,0);
  }
  // A pre-existing role belongs to a different operator and must be refused.
  await probe.query('CREATE ROLE crest_native_export_owner NOLOGIN');
  await assert.rejects(migrationSandbox(cluster.testDatabaseUrl),/refuse to adopt\/drop other operators' roles/);
  await probe.query('DROP ROLE crest_native_export_owner');
 }finally{try{await sandbox?.close();await probe?.end();}finally{await cluster?.close();}}
});
