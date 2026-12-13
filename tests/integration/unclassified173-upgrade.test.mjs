import assert from 'node:assert/strict';
import {test} from 'node:test';
import {appendFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {unclassified173RecoveryCatalog as catalog} from '../../src/tooling/unclassified173-catalog.ts';

test('proposed173 upgrades through the pinned CLI and refuses changed migration bytes',{timeout:180000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const predecessor=(await admin.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);
  async function observe(){
   const client=await sandbox.connect(target);return (await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(60000),lease=>lease.capture(async(snapshot,signal)=>({history:(await snapshot.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows,routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})))).value;
  }
  const after=await observe();assert.deepEqual(after.history.slice(0,172),predecessor);assert.equal(after.history.length,173);
  assert.deepEqual(after.history.map(({version,name})=>({version,name})),staged.history);
  assert.equal(after.routines.routineCount,catalog.routineCount);assert.equal(after.routines.sha256,catalog.routineSha256);assert.equal(after.schema.objectCount,catalog.schemaObjectCount);assert.equal(after.schema.sha256,catalog.schemaSha256);
  await sandbox.apply(target,staged.directory);assert.deepEqual(await observe(),after,'A repeated matching install must leave history and protections unchanged');
  await appendFile(join(staged.directory,'supabase/migrations',staged.file),'\n-- Deliberately altered synthetic proposal bytes.\n');
  await assert.rejects(sandbox.apply(target,staged.directory));assert.deepEqual(await observe(),after,'Rejected changed bytes must not affect the database');
  const directory='.local/unclassified173-upgrade-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify({profile:'crest.proposed-unclassified173-cli-upgrade.v1',migrationSha256:staged.assembly.sha256,migrationRegistrySha256:staged.registrySha256,predecessorHistoryPreserved:true,pinnedCliUpgradeVerified:true,repeatedInstallIdempotent:true,changedBytesRefused:true,catalog:after,globalRegistryUpdated:false,sourceProfileRegistered:false,normalRecoveryAdmission:false,productionActivation:false,completeBackup:false},null,2)+'\n');console.log(JSON.stringify({directory,routines:after.routines,schema:after.schema,sourceProfileRegistered:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
