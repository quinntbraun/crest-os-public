// Observations only. Raw171 schema presentation is not registered recovery admission.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {join} from 'node:path';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageCurrentPeriodClosing171} from '../support/current-period-closing171-candidate.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';

test('held171 observes full routine and raw schema catalogs under exact migration-history snapshots',{timeout:120000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(170));
  const root=JSON.parse(await readFile('tests/support/current170-frozen-migration-checksums.json','utf8')),history=root.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));assert.equal(history.length,170);
  async function observe(expected){
   const client=await sandbox.connect(target);
   return (await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(30000),lease=>lease.capture(async(snapshot,signal)=>{
    assert.deepEqual((await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,expected);
    return {routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)};
   }))).value;
  }
  const before=await observe(history),staged=await stageCurrentPeriodClosing171(sandbox);await sandbox.apply(target,staged.directory);
  const after=await observe([...history,{version:staged.assembly.migrationVersion,name:staged.assembly.migrationName}]);
  assert.equal(before.routines.routineCount,1932);assert(after.routines.routineCount>before.routines.routineCount);assert(after.schema.objectCount>before.schema.objectCount);
  const registryBytes=await readFile(join(staged.directory,'supabase/migration-checksums.json'));
  const proof={profile:'crest.current-period-closing171-observed-catalog.v1',sourceSchemaVersion:171,migrationSha256:staged.assembly.sha256,migrationRegistrySha256:createHash('sha256').update(registryBytes).digest('hex'),before,after,registered:false,normalizedRecoveryCatalog:false,normalRecoveryAdmission:false,completeBackup:false,productionActivation:false};
  const directory='.local/current171-catalog-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,...proof}));
 }finally{await sandbox?.close();await cluster?.close();}
});
