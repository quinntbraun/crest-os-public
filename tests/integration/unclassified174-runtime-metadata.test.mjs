import assert from 'node:assert/strict';
import {test} from 'node:test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified174} from '../support/unclassified174-candidate.mjs';
import {unclassifiedOutflowsAvailable,unclassifiedOutflowSignatures} from '../../src/bookkeeping/unclassified-outflow-capability.ts';

test('current runtime reads only bounded migration names through its private metadata function and refuses altered/future identity',{timeout:180000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(173));
  const staged=await stageUnclassified174(sandbox);await sandbox.apply(target,staged.directory);
  const finance=await sandbox.connect(target);await finance.query('SET ROLE crest_finance_preview');
  async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
  const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
  const capability=()=>tx(finance,()=>unclassifiedOutflowsAvailable(query));
  assert.equal(await capability(),false);
  assert.deepEqual(await tx(finance,()=>query('SELECT crest_commands.read_unclassified_outflow_runtime_history() AS result',[])),staged.history);
  for(const sql of ['SELECT version FROM supabase_migrations.schema_migrations LIMIT 1','SELECT statements FROM supabase_migrations.schema_migrations LIMIT 1'])await assert.rejects(tx(finance,()=>finance.query(sql)),{code:'42501'});
  for(const role of ['crest_web','crest_export','crest_backup_reader']){
   await admin.query('BEGIN');try{await admin.query('SET LOCAL ROLE '+role);await assert.rejects(admin.query('SELECT crest_commands.read_unclassified_outflow_runtime_history()'),{code:'42501'});}finally{await admin.query('ROLLBACK');}
  }
  await admin.query('BEGIN');try{await admin.query('SET LOCAL ROLE crest_auth_reader');assert.equal((await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations')).rowCount,174);await assert.rejects(admin.query('SELECT statements FROM supabase_migrations.schema_migrations'),{code:'42501'});}finally{await admin.query('ROLLBACK');}
  for(const signature of unclassifiedOutflowSignatures.slice(1))await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');
  assert.equal(await capability(),true);
  await admin.query('GRANT EXECUTE ON FUNCTION '+unclassifiedOutflowSignatures[1]+' TO crest_web');
  try{assert.equal(await capability(),false);}finally{await admin.query('REVOKE EXECUTE ON FUNCTION '+unclassifiedOutflowSignatures[1]+' FROM crest_web');}
  assert.equal(await capability(),true);
  const first=staged.history[0];await admin.query("UPDATE supabase_migrations.schema_migrations SET name='synthetic_altered_identity' WHERE version=$1",[first.version]);
  try{assert.equal(await capability(),false);}finally{await admin.query('UPDATE supabase_migrations.schema_migrations SET name=$1 WHERE version=$2',[first.name,first.version]);}
  await admin.query("INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES('20270530185600','synthetic_unknown_successor','{}'::text[])");
  try{assert.equal(await capability(),false);}finally{await admin.query("DELETE FROM supabase_migrations.schema_migrations WHERE version='20270530185600'");}
  assert.equal(await capability(),true);assert.deepEqual((await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,staged.history);
  console.log(JSON.stringify({candidateRevision:4,schemaVersion:174,migrationSqlUnreadableToRuntime:true,metadataReaderCannotReadStatements:true,webExportAndBackupExecutionDenied:true,all18CapabilitiesRequired:true,broaderExecuteRefused:true,alteredAndFutureHistoryRefused:true,normalRuntimeAdmission:false,productionActivation:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
