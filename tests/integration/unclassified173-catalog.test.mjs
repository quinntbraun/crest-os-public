import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {assembleUnclassified173} from '../../scripts/assemble-unclassified173.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {currentPeriodClosing172RecoveryCatalog as predecessor} from '../../src/tooling/current-period-closing172-catalog.ts';
import {unclassified173RecoveryInventory} from '../../src/tooling/unclassified173-recovery-inventory.ts';
import {periodClosing168RecoveryInventory} from '../../src/tooling/period-closing168-recovery-inventory.ts';

test('held173 records its complete protection catalog and exact source-column delta',{timeout:180000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  async function observe(){
   const client=await sandbox.connect(target);
   return (await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(60000),lease=>lease.capture(async(snapshot,signal)=>({
    history:(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,
    routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal),
    sources:(await snapshot.query(`SELECT n.nspname||'.'||c.relname AS source,array_agg(a.attname::text ORDER BY a.attname COLLATE "C") AS columns FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') GROUP BY n.nspname,c.relname ORDER BY (n.nspname||'.'||c.relname) COLLATE "C"`)).rows
   })))).value;
  }
  const before=await observe();assert.equal(before.routines.sha256,predecessor.routineSha256);assert.equal(before.schema.sha256,predecessor.schemaSha256);assert.equal(before.sources.length,243);
  const assembly=await assembleUnclassified173();await sandbox.applyHeldSql(admin,assembly.sql);const after=await observe();
  assert.deepEqual(after.history,before.history);assert.equal(after.history.length,172);
  assert(after.routines.routineCount>before.routines.routineCount);assert(after.schema.objectCount>before.schema.objectCount);
  const prior=new Map(before.sources.map(row=>[row.source,row.columns])),added=after.sources.filter(row=>!prior.has(row.source)),extended=after.sources.filter(row=>prior.has(row.source)&&JSON.stringify(prior.get(row.source))!==JSON.stringify(row.columns));
  assert.equal(added.length,9);assert.equal(extended.length,4);assert.equal(after.sources.length,252);
  for(const row of after.sources.filter(row=>prior.has(row.source)))assert(prior.get(row.source).every(column=>row.columns.includes(column)),'Existing export columns must remain present');
  assert.deepEqual(after.sources,unclassified173RecoveryInventory.map(row=>({source:row.source,columns:[...row.columns,...row.excluded].sort()})));
  for(const original of periodClosing168RecoveryInventory){
   const current=unclassified173RecoveryInventory.find(row=>row.source===original.source);
   assert(current);assert.deepEqual(current.excluded,original.excluded);
   assert(original.columns.every(column=>current.columns.includes(column)));
  }
  const proof={profile:'crest.held-unclassified173-catalog.v1',assemblySha256:assembly.sha256,before,after,added,extended,registered:false,normalRecoveryAdmission:false,completeBackup:false,productionActivation:false};
  const directory='.local/unclassified173-catalog-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(proof,null,2)+'\n');
  console.log(JSON.stringify({directory,assemblySha256:assembly.sha256,routines:after.routines,schema:after.schema,addedSources:added.length,extendedSources:extended.length,registered:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
