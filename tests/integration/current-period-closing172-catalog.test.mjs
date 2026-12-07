import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageCurrentPeriodClosing172} from '../support/current-period-closing172-candidate.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {currentPeriodClosing172RecoveryCatalog as catalog} from '../../src/tooling/current-period-closing172-catalog.ts';

test('forward172 observes the unchanged routine count and exact permission-bearing catalog',{timeout:120000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(171));
  const frozen=JSON.parse(await readFile(new URL('../support/registered171-migration-checksums.json',import.meta.url))),beforeHistory=frozen.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
  async function observe(expected){
   const client=await sandbox.connect(target);
   return (await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(30000),lease=>lease.capture(async(snapshot,signal)=>{
    assert.deepEqual((await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,expected);
    return {routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)};
   }))).value;
  }
  const before=await observe(beforeHistory),staged=await stageCurrentPeriodClosing172(sandbox);await sandbox.apply(target,staged.directory);const after=await observe(staged.history);
  assert.equal(before.routines.routineCount,1960);assert.equal(after.routines.routineCount,before.routines.routineCount);assert.notEqual(after.routines.sha256,before.routines.sha256);
  assert.equal(before.schema.objectCount,19998);assert.equal(after.schema.objectCount,before.schema.objectCount);
  assert.equal(after.routines.sha256,catalog.routineSha256);assert.equal(after.schema.sha256,catalog.schemaSha256);assert.equal(staged.registrySha256,catalog.migrationRegistrySha256);assert.equal(catalog.registered,true);assert.equal(catalog.normalRecoveryAdmission,true);
  const proof={profile:'crest.period-closing172-observed-catalog.v1',migrationSha256:staged.assembly.sha256,migrationRegistrySha256:staged.registrySha256,before,after,registered:true,normalizedRecoveryCatalogAccepted:true,normalRecoveryAdmission:true,productionActivation:false};
  const directory='.local/current172-catalog-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,...proof}));
 }finally{await sandbox?.close();await cluster?.close();}
});
