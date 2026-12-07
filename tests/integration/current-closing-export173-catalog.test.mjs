import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageCurrentClosingExport173} from '../support/current-closing-export173-candidate.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {unclassified173RoutineIdentitySql} from '../../scripts/unclassified173-predecessor.mjs';
import {currentClosingExport173RecoveryCatalog as expected} from '../../src/tooling/current-closing-export173-catalog.ts';

test('current closing export core installs without Storage and observes its complete permission-bearing catalog',{timeout:180000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  assert.equal((await admin.query("SELECT to_regnamespace('storage') IS NULL AS absent")).rows[0].absent,true);
  const staged=await stageCurrentClosingExport173(sandbox);await sandbox.apply(target,staged.directory);
  assert.equal((await admin.query("SELECT to_regnamespace('storage') IS NULL AS absent")).rows[0].absent,true);
  const client=await sandbox.connect(target);
  const observation=(await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(30000),lease=>lease.capture(async(snapshot,signal)=>{
   assert.deepEqual((await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,staged.history);
   return {routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal),sqlIdentity:(await snapshot.query(unclassified173RoutineIdentitySql)).rows[0]};
  }))).value;
  assert.equal(staged.registrySha256,expected.migrationRegistrySha256);assert.equal(observation.routines.routineCount,expected.routineCount);assert.equal(observation.routines.sha256,expected.routineSha256);assert.equal(observation.schema.objectCount,expected.schemaObjectCount);assert.equal(observation.schema.sha256,expected.schemaSha256);
  const owners=(await admin.query("SELECT p.proname,r.rolname AS owner FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner WHERE p.proname LIKE 'native_export_%' AND n.nspname IN('crest_private','crest_commands') ORDER BY p.proname")).rows;
  assert.equal(owners.length,3);assert(owners.every(row=>['crest_auth_reader','crest_native_export_owner'].includes(row.owner)));
  assert.equal((await admin.query("SELECT has_schema_privilege('crest_auth_reader','auth','USAGE') OR has_schema_privilege('crest_native_export_owner','auth','USAGE') OR has_column_privilege('crest_auth_reader','auth.mfa_factors','secret','SELECT') OR has_column_privilege('crest_native_export_owner','crest_private.app_sessions','token_hash','SELECT') AS allowed")).rows[0].allowed,false);
  const proof={profile:'crest.closing-export173-core-observation.v1',migrationSha256:staged.assembly.sha256,migrationRegistrySha256:staged.registrySha256,history:staged.history,...observation,owners,registered:expected.registered,productionActivation:false};
  const directory='.local/current-closing-export173-catalog-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,migrationSha256:proof.migrationSha256,migrationRegistrySha256:proof.migrationRegistrySha256,routines:proof.routines,schema:proof.schema,sqlIdentity:proof.sqlIdentity,storageRequired:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
