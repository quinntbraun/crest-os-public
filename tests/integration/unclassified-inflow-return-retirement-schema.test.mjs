import assert from 'node:assert/strict';
import {test} from 'node:test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {assembleUnclassifiedInflowReturnLifecycle} from '../../scripts/assemble-unclassified-inflow-return-lifecycle.mjs';
assert.equal(process.env.CREST_ENV,'test');
test('held return-attempt lifecycle installs atomically and has no normal execution grants',{timeout:180000},async()=>{
 let cluster,sandbox;try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);
  const assembly=await assembleUnclassifiedInflowReturnLifecycle();await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql+"\nDO $abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='RETURN_LIFECYCLE_ROLLBACK';END $abort$;"),{code:'P0001',message:'RETURN_LIFECYCLE_ROLLBACK'});
  assert.equal((await admin.query("SELECT to_regclass('crest.unclassified_inflow_returns') IS NULL AS absent")).rows[0].absent,true);
  await sandbox.applyHeldSql(admin,assembly.sql);
  const signatures=['crest_commands.read_fictional_unclassified_inflow_return_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb)','crest_commands.retire_fictional_unclassified_inflow_return_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,text)','crest_private.valid_unclassified_inflow_return_attempt(jsonb)','crest_private.unclassified_inflow_return_attempt_outcome(uuid,uuid,uuid,jsonb)'];
  for(const signature of signatures)for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);
  for(const malformed of [null,[],true,1,'text',{}, {operationId:'invalid'}, {extra:'a'.repeat(2048)}])assert.equal((await admin.query('SELECT crest_private.valid_unclassified_inflow_return_attempt($1::jsonb) AS valid',[JSON.stringify(malformed)])).rows[0].valid,false);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.financial_events')).rows[0].n,0);assert.equal((await admin.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,173);
  console.log(JSON.stringify({assemblySha256:assembly.sha256,retirementSha256:assembly.retirementSha256,atomicRollback:true,normalRoleGrants:false,malformedReferencesRefused:8,financialEventsCreated:0,populatedLifecycleExecuted:false,registered:false,completeBackup:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
