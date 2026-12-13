import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleCurrentPeriodClosing171} from '../../scripts/assemble-current-period-closing171.mjs';
import {recoveryCluster,inventory} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {closingMigrationCatalogFingerprint} from '../support/period-closing-assembly168.mjs';
import {stageCurrentPeriodClosing171} from '../support/current-period-closing171-candidate.mjs';

test('held171 carries reviewed period closing onto exact170 without changing existing business history',{timeout:180000},async t=>{
 let cluster,sandbox,admin;
 try{
  const assembly=await assembleCurrentPeriodClosing171(),sql=await readFile(assembly.proposal);assert.equal(createHash('sha256').update(sql).digest('hex'),assembly.sha256);
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database();admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(170));
  const web=await sandbox.connect(target);await web.query('SET ROLE crest_web');const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  const history=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;assert.equal(history.length,170);
  const before=await inventory(admin),catalog=await closingMigrationCatalogFingerprint(admin);
  await t.test('an equal-length but altered predecessor history refuses before schema changes',async()=>{
   await admin.query('UPDATE supabase_migrations.schema_migrations SET name=$1 WHERE version=$2',['unreviewed_prefix',history[0].version]);
   try{await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql),{code:'23514',message:'CURRENT_PERIOD_CLOSING170_BASE_REQUIRED'});assert.equal((await admin.query("SELECT to_regclass('crest.accounting_period_closes') IS NULL AS absent")).rows[0].absent,true);}
   finally{await admin.query('UPDATE supabase_migrations.schema_migrations SET name=$1 WHERE version=$2',[history[0].name,history[0].version]);}
  });
  await t.test('a late failure rolls back all adapted fragments, authorities and mutation barriers',async()=>{
   await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql+"\nDO $late$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='CURRENT171_LATE_ROLLBACK_PROBE'; END $late$;"),{code:'P0001',message:'CURRENT171_LATE_ROLLBACK_PROBE'});
   assert.deepEqual(await closingMigrationCatalogFingerprint(admin),catalog);assert.deepEqual(await inventory(admin),before);
  });
  await t.test('the actual pinned CLI records only the new171 tail and preserves every existing row',async()=>{
   const {directory}=await stageCurrentPeriodClosing171(sandbox);
   await sandbox.apply(target,directory);
   const afterHistory=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;assert.deepEqual(afterHistory.slice(0,170),history);assert.deepEqual(afterHistory[170],{version:assembly.migrationVersion,name:assembly.migrationName});
   const after=await inventory(admin);for(const table of before)if(!(table.schema==='supabase_migrations'&&table.name==='schema_migrations'))assert.deepEqual(after.find(row=>row.schema===table.schema&&row.name===table.name),table,table.schema+'.'+table.name);
   assert.equal(after.find(row=>row.schema==='crest'&&row.name==='accounting_period_closes').rows,0);
   const command='crest_commands.close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb)';
   assert.equal((await admin.query("SELECT NOT has_function_privilege('anon',$1,'EXECUTE') AND strpos(pg_get_functiondef($1::regprocedure),'lock_period_closing_mutation_authority_v168')>0 AS fenced",[command])).rows[0].fenced,true);
  });
  await t.test('reapplication refuses the already-upgraded target without changing it',async()=>{
   const after=await closingMigrationCatalogFingerprint(admin);await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql),{code:'23514',message:'CURRENT_PERIOD_CLOSING170_BASE_REQUIRED'});assert.deepEqual(await closingMigrationCatalogFingerprint(admin),after);
  });
 }finally{await sandbox?.close();await cluster?.close();}
});
