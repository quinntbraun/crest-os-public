import assert from 'node:assert/strict';
import {test} from 'node:test';
import {appendFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {closingMigrationCatalogFingerprint} from '../support/period-closing-assembly168.mjs';
import {stageUnclassified174} from '../support/unclassified174-candidate.mjs';
import {assembleUnclassified174} from '../../scripts/assemble-unclassified174.mjs';
import {unclassified173RoutineIdentitySql} from '../../scripts/unclassified173-predecessor.mjs';
import {unclassifiedSourceAdditions} from '../../src/bookkeeping/unclassified-source-columns.ts';

test('successor174 verifies exact173 history and routine protections, atomic rollback and immutable CLI upgrade',{timeout:240000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(173));
  const assembly=await assembleUnclassified174(),historySql='SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version',beforeHistory=(await admin.query(historySql)).rows;
  const signature='crest_commands.read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)';
  async function refused(change){await admin.query('BEGIN');try{await change();await assert.rejects(admin.query(assembly.predecessorGuardSql),{code:'42501',message:'UNCLASSIFIED_CURRENT173_PREDECESSOR_REQUIRED'});}finally{await admin.query('ROLLBACK');}}
  await refused(()=>admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_web'));
  const definition=(await admin.query('SELECT pg_get_functiondef($1::regprocedure) AS definition',[signature])).rows[0].definition;assert(definition.includes('AS $function$'));
  await refused(()=>admin.query(definition.replace('AS $function$','AS $function$\n-- altered synthetic predecessor body\n')));
  await refused(()=>admin.query("INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES('20270529185600','unknown_successor',ARRAY[]::text[])"));
  const metadataPrivilegesSql="SELECT a.attname,a.attacl::text AS acl FROM pg_attribute a WHERE a.attrelid='supabase_migrations.schema_migrations'::regclass AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum";
  const beforeMetadataPrivileges=(await admin.query(metadataPrivilegesSql)).rows;
  const before=await closingMigrationCatalogFingerprint(admin);
  await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql+"\nDO $abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='UNCLASSIFIED174_LATE_ROLLBACK';END $abort$;"),{code:'P0001',message:'UNCLASSIFIED174_LATE_ROLLBACK'});
  assert.deepEqual(await closingMigrationCatalogFingerprint(admin),before);assert.deepEqual((await admin.query(historySql)).rows,beforeHistory);
  assert.deepEqual((await admin.query(metadataPrivilegesSql)).rows,beforeMetadataPrivileges);
  const staged=await stageUnclassified174(sandbox);await sandbox.apply(target,staged.directory);
  const afterHistory=(await admin.query(historySql)).rows;assert.equal(afterHistory.length,174);assert.deepEqual(afterHistory.slice(0,173),beforeHistory);
  assert.deepEqual(afterHistory.map(({version,name})=>({version,name})),staged.history);
  assert.deepEqual((await admin.query("SELECT has_column_privilege('crest_auth_reader','supabase_migrations.schema_migrations','version','SELECT') AS version,has_column_privilege('crest_auth_reader','supabase_migrations.schema_migrations','name','SELECT') AS name,has_column_privilege('crest_auth_reader','supabase_migrations.schema_migrations','statements','SELECT') AS statements,has_column_privilege('crest_finance_preview','supabase_migrations.schema_migrations','version','SELECT') AS runtime")).rows[0],{version:true,name:true,statements:false,runtime:false});
  for(const source of unclassifiedSourceAdditions){const row=(await admin.query('SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid=$1::regclass',[source.source])).rows[0];assert.equal(row.relrowsecurity,true);assert.equal(row.relforcerowsecurity,true);}
  const routines=(await admin.query(unclassified173RoutineIdentitySql)).rows[0];assert.equal(routines.routine_count,2085);
  const after=await closingMigrationCatalogFingerprint(admin);await sandbox.apply(target,staged.directory);assert.deepEqual(await closingMigrationCatalogFingerprint(admin),after);
  await appendFile(join(staged.directory,'supabase/migrations',staged.file),'\n-- deliberately altered synthetic migration\n');await assert.rejects(sandbox.apply(target,staged.directory));assert.deepEqual(await closingMigrationCatalogFingerprint(admin),after);
  const proof={schemaVersion:174,predecessorSchemaVersion:173,original173MigrationHistoryPreserved:true,original19FragmentsPreserved:true,changedRoutineBodyRefused:true,broaderExecuteRefused:true,unknownSuccessorRefused:true,lateFailureRolledBack:true,cliUpgradePassed:true,repeatedInstallUnchanged:true,alteredMigrationRefused:true,routines,registered:false,productionActivation:false,normalRecoveryAdmission:false,completeBackup:false};
  const directory='.local/unclassified174-upgrade-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,...proof}));
 }finally{await sandbox?.close();await cluster?.close();}
});
