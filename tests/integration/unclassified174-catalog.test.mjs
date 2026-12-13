import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified174} from '../support/unclassified174-candidate.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {currentClosingExport173RecoveryCatalog as predecessor} from '../../src/tooling/current-closing-export173-catalog.ts';
import {unclassified173RecoveryInventory as inventory} from '../../src/tooling/unclassified173-recovery-inventory.ts';
import {unclassified174History,unclassified174SourceProfile} from '../../src/tooling/unclassified174-identity.ts';
import {unclassified174RecoveryCatalog as expected} from '../../src/tooling/unclassified174-catalog.ts';

test('successor174 pins its complete catalog and preserves every prior source column and exclusion',{timeout:180000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(173));
  async function observe(){
   const client=await sandbox.connect(target);
   const query=client.query.bind(client);client.query=async(...args)=>{const result=await query(...args);if(String(args[0]).startsWith('WITH namespaces AS'))console.log(JSON.stringify({observedProtectionObjects:result.rows.length}));return result;};
   return (await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(60000),lease=>lease.capture(async(snapshot,signal)=>({
    history:(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,
    routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal).catch(error=>{console.log(JSON.stringify({schemaObservationStage:error.stage}));throw error;}),
    sources:(await snapshot.query(`SELECT n.nspname||'.'||c.relname AS source,array_agg(a.attname::text ORDER BY a.attname COLLATE "C") AS columns FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') GROUP BY n.nspname,c.relname ORDER BY (n.nspname||'.'||c.relname) COLLATE "C"`)).rows
   })))).value;
  }
  const before=await observe();assert.equal(before.routines.sha256,predecessor.routineSha256);assert.equal(before.schema.sha256,predecessor.schemaSha256);assert.equal(before.sources.length,243);
  const staged=await stageUnclassified174(sandbox);assert.equal(staged.registrySha256,unclassified174SourceProfile.migrationRegistrySha256);assert.equal(staged.assembly.sha256,unclassified174SourceProfile.migrationSha256);
  await sandbox.apply(target,staged.directory);const after=await observe();
  assert.equal(unclassified174History(after.history),true);assert.deepEqual(after.history.slice(0,173),before.history);
  assert.equal(after.routines.routineCount,2085);assert.equal(after.schema.objectCount,20813);
  console.log(JSON.stringify({observedCurrent174Routines:after.routines,observedCurrent174Schema:after.schema,candidateRevision:staged.assembly.candidateRevision}));
  assert.equal(after.routines.sha256,expected.routineSha256);assert.equal(after.schema.sha256,expected.schemaSha256);
  assert.equal(expected.registered,false);assert.equal(expected.normalRecoveryAdmission,false);
  const prior=new Map(before.sources.map(row=>[row.source,row.columns])),added=after.sources.filter(row=>!prior.has(row.source)),extended=after.sources.filter(row=>prior.has(row.source)&&JSON.stringify(prior.get(row.source))!==JSON.stringify(row.columns));
  assert.equal(added.length,9);assert.equal(extended.length,4);assert.equal(after.sources.length,252);
  for(const row of after.sources.filter(row=>prior.has(row.source)))assert(prior.get(row.source).every(column=>row.columns.includes(column)));
  assert.deepEqual(after.sources,inventory.map(row=>({source:row.source,columns:[...row.columns,...row.excluded].sort()})));
  const proof={profile:'crest.held-unclassified174-catalog.v1',assemblySha256:staged.assembly.sha256,registrySha256:staged.registrySha256,before,after,added,extended,registered:false,normalRecoveryAdmission:false,completeBackup:false,productionActivation:false};
  const directory='.local/unclassified174-catalog-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(proof,null,2)+'\n');
  console.log(JSON.stringify({directory,assemblySha256:staged.assembly.sha256,registrySha256:staged.registrySha256,routines:after.routines,schema:after.schema,addedSources:added.length,extendedSources:extended.length,registered:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
