import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recoveryCluster,inventory,postgresTool} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {normalizeUnclassified173SchemaPresentation} from '../../src/tooling/unclassified173-schema-normalization.ts';
import {unclassified173RecoveryCatalog as catalog} from '../../src/tooling/unclassified173-catalog.ts';

test('proposed173 preserves the exact post-CLI protections through database restoration',{timeout:180000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);
  async function observe(url,dump=false,rejectFuture=false){
   const client=await sandbox.connect(url);let rawSchema;const query=client.query.bind(client);
   client.query=async(...args)=>{const result=await query(...args);if(String(args[0]).startsWith('WITH namespaces AS'))rawSchema=structuredClone(result.rows);return result;};
   return (await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(90000),lease=>lease.capture(async(snapshot,signal)=>{
    const routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal);
    if(rejectFuture){await assert.rejects(()=>normalizeUnclassified173SchemaPresentation(snapshot,rawSchema,signal),{message:'UNCLASSIFIED173_SCHEMA_PRESENTATION_REQUIRED'});return {unknownFutureRefused:true};}
    const history=(await snapshot.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows,allTables=await inventory(snapshot);
    assert.equal(history.length,173);assert.equal(routines.routineCount,catalog.routineCount);assert.equal(routines.sha256,catalog.routineSha256);assert.equal(schema.objectCount,catalog.schemaObjectCount);assert.equal(schema.sha256,catalog.schemaSha256);
    return {routines,schema,history,allTables,dump:dump?await postgresTool('pg_dump',url,['--format=custom','--no-tablespaces','--snapshot',snapshot.id]):null};
   }))).value;
  }
  const before=await observe(target,true),destination=await sandbox.database();await postgresTool('pg_restore',destination,['--clean','--if-exists','--exit-on-error','--single-transaction'],before.dump);
  const after=await observe(destination);for(const key of ['routines','schema','history','allTables'])assert.deepEqual(after[key],before[key]);
  const restoredAdmin=await sandbox.connect(destination);await restoredAdmin.query("INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES('20270528185700','synthetic_unknown_future','{}'::text[])");
  try{assert.equal((await observe(destination,false,true)).unknownFutureRefused,true);}finally{await restoredAdmin.query("DELETE FROM supabase_migrations.schema_migrations WHERE version='20270528185700'");}
  assert.deepEqual(await observe(destination),after);
  const proof={profile:'crest.proposed173-post-cli-schema-restoration.v1',migrationRegistrySha256:staged.registrySha256,pristineRoutineCatalogPreserved:true,completeSchemaProtectionCatalogPreserved:true,allDatabaseTableFingerprintsPreserved:true,history173Preserved:true,unknown174Refused:true,postRestoreFinancialWorkflowExecuted:false,sameDatabaseCluster:true,sourceProfileRegistered:false,normalRecoveryAdmission:false,productionActivation:false,completeBackup:false};
  const directory='.local/unclassified173-post-cli-restore-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify({...proof,routines:after.routines,schema:after.schema},null,2)+'\n');console.log(JSON.stringify({directory,...proof}));
 }finally{await sandbox?.close();await cluster?.close();}
});
