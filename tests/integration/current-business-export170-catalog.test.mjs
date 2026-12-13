// Synthetic held-proposal evidence only; does not register or activate 170.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageCurrentBusinessExport170} from '../support/current-business-export170-candidate.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {currentBusinessExport170HeldRecoveryCatalog as profile} from '../../src/tooling/current-business-export170-catalog.ts';

async function catalog(client){
 const observations={},query=client.query.bind(client);
 client.query=async(...args)=>{const result=await query(...args),sql=String(args[0]);
  if(sql.startsWith('SELECT n.nspname AS schema,p.proname AS name'))observations.routines=result.rows;
  if(sql.startsWith('WITH namespaces AS'))observations.schema=result.rows;
  return result;
 };
 try{
  const captured=(await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(30000),lease=>lease.capture(async(snapshot,signal)=>{
   try{return {routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)};}
   catch(error){console.error(JSON.stringify({catalogFailure:error.name,stage:error.stage??null}));throw error;}
  }))).value;
  return {captured,observations};
 }finally{client.query=query;}
}
const routineKey=row=>row.schema+'.'+row.name+'('+row.arguments+')';
function changed(before,after,key){
 const originals=new Map(before.map(row=>[key(row),row])),current=new Map(after.map(row=>[key(row),row]));
 assert.equal(current.size,after.length,'catalog identities must be unique');
 assert(before.every(row=>current.has(key(row))),'held export must not remove catalog identities');
 return after.filter(row=>!isDeepStrictEqual(originals.get(key(row)),row)).map(key).sort();
}
function structuralChanges(before,after){
 // The existing structural catalog deliberately retains repeated observations.
 // Compare the complete multiset; a map by name would lose those protections.
 const count=rows=>{const result=new Map();for(const row of rows){const key=JSON.stringify(row);result.set(key,(result.get(key)??0)+1);}return result;};
 const old=count(before),current=count(after),removed=[],added=[];
 for(const [key,n] of old)for(let i=current.get(key)??0;i<n;i++)removed.push(JSON.parse(key));
 for(const [key,n] of current)for(let i=old.get(key)??0;i<n;i++)added.push(JSON.parse(key));
 const identities=rows=>rows.map(row=>row.kind+':'+row.name).sort();
 return {removed:identities(removed),added:identities(added)};
}
test('held170 recovery catalogs bind only the declared export routines and constraints',{timeout:180000},async t=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(169));
  const before=await catalog(await sandbox.connect(target));assert.equal(before.captured.routines.routineCount,1931);
  const staged=await stageCurrentBusinessExport170(sandbox);await sandbox.apply(target,staged.directory);
  const after=await catalog(await sandbox.connect(target));
  await t.test('all undeclared function definitions, owners and execution grants are identical',()=>{
   const names=changed(before.observations.routines,after.observations.routines,routineKey).map(key=>key.slice(0,key.indexOf('(')));
   assert.deepEqual(names.sort(),['crest_commands.read_source_export_original','crest_commands.request_current_source_export_v16_for_execution','crest_private.source_export_receipt','crest_private.source_export_request_reference_valid','crest_private.source_export_snapshot_plan'].sort());
   assert.equal(after.captured.routines.routineCount,1932);
  });
  await t.test('only three export constraints change in the complete structural catalog',()=>{
   // The retained catalog's UNION has PostgreSQL's 63-byte name type. Keep its
   // exact representation and compare all repeated definitions, not name alone.
   const expected=[
    'crest_private.export_job_snapshots.export_job_snapshots_request_text_check',
    'crest_private.export_job_snapshots.export_job_snapshots_source_schema_version_check',
    'crest_private.export_jobs.export_jobs_profile_schema_check'
   ].map(name=>'constraint:'+name.slice(0,63)).sort(),changes=structuralChanges(before.observations.schema,after.observations.schema);
   assert.deepEqual(changes.removed,expected);assert.deepEqual(changes.added,expected);
   assert.equal(after.captured.schema.objectCount,before.captured.schema.objectCount);
   assert.notEqual(after.captured.routines.sha256,before.captured.routines.sha256);
   assert.notEqual(after.captured.schema.sha256,before.captured.schema.sha256);
   assert.equal(after.captured.schema.completeBackup,false);
  });
  await t.test('held recovery profile matches the complete observed catalogs without granting admission',()=>{
   assert.equal(after.captured.routines.routineCount,profile.routineCount);assert.equal(after.captured.routines.sha256,profile.routineSha256);
   assert.equal(after.captured.schema.objectCount,profile.schemaObjectCount);assert.equal(after.captured.schema.sha256,profile.schemaSha256);
   assert.equal(profile.registered,false);assert.equal(profile.normalRecoveryAdmission,false);assert.equal(profile.completeBackup,false);
  });
  t.diagnostic(JSON.stringify({held:true,registered:false,sourceSchemaVersion:170,routines:after.captured.routines,schema:after.captured.schema,productionTouched:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
