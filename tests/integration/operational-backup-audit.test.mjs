// Held schema proposal on a genuine disposable registered176 predecessor.
// Schema-only receipts below are fictional; no complete-point authority exists.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {sourceExportBrowserFixture} from '../support/source-export-browser-fixture.mjs';
import {withRecoveryCatalogSession} from '../../src/tooling/recovery-catalog-session.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile.ts';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
import {schemaMigrationLock} from '../../src/security/schema-migration-lock.ts';

test('immutable backup audit mirrors preserve uncertain outcomes, closed roles and business rows',{timeout:300000},async t=>{
 assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_DATABASE_URL,undefined);
 const cluster=await recoveryCluster();process.env.CREST_TEST_DATABASE_URL=cluster.testDatabaseUrl;let fixture;
 try{
  fixture=await sourceExportBrowserFixture({product:true,workspace:true,legacyContactMatches:true,legacyContactBatches:true,
   legacyContactEffects:true,legacyContactTargets:true,legacyContactDecisions:true,legacyContactApprovals:true,
   legacyContactApplications:'background',automaticContactImport:true,legacyContactDownloads:true,legacyImport172:true,legacyImport176:true});const client=fixture.client;
  const registry=JSON.parse(await readFile(new URL('../../supabase/migration-checksums.json',import.meta.url),'utf8'));
  assert.equal(registry.migrations.length,176);
  assert.deepEqual((await client.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})));
  await client.query('SELECT pg_advisory_lock($1::integer,$2::integer)',[...schemaMigrationLock]);
  const expected=recoveryCanonicalSourceProfile(176,resolutionReference176SourceProfile.migrationRegistrySha256);
  const before=await withRecoveryCatalogSession(client,new AbortController().signal,async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)}));
  assert.equal(before.routines.sha256,expected.routines.sha256);assert.equal(before.schema.sha256,expected.schema.sha256);
  const frozenMigration=await readFile(new URL('../../supabase/migrations/20270531185600_unclassified_resolution_reference_recovery.sql',import.meta.url),'utf8');
  assert.equal(createHash('sha256').update(frozenMigration).digest('hex'),resolutionReference176SourceProfile.migrationSha256);
  const catalogQuery=/SELECT routine_count,sha256 INTO count,digest FROM \((WITH routines AS \([\s\S]*?)\) AS observed;/.exec(frozenMigration)?.[1];assert(catalogQuery);
  await client.query("SET search_path=pg_catalog");const sqlCatalog=(await client.query(catalogQuery)).rows[0];await client.query("RESET search_path");assert.equal(sqlCatalog.sha256,"fbb9e1c3ca60a83374a1a73837ca18a267f6a0bd3fd2ab7b9ed7214e4dec47f9");assert.equal(sqlCatalog.routine_count,expected.routines.routineCount);
  const originalRoutines=(await client.query("SELECT p.oid,pg_get_functiondef(p.oid) AS definition,p.proowner::regrole::text AS owner,p.proacl::text AS grants FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY p.oid")).rows;
  const businessRows=async()=>(await client.query('SELECT (SELECT jsonb_agg(to_jsonb(c) ORDER BY id) FROM crest.customers c) AS customers,(SELECT jsonb_agg(to_jsonb(f) ORDER BY id) FROM crest.financial_events f) AS events')).rows;
  const originalRows=await businessRows(),proposal=await readFile(new URL('../../planning/proposals/operational-backup-audit.sql',import.meta.url),'utf8');
  await t.test('unknown history and modified routines fail before any audit objects are created',async()=>{
   await client.query('BEGIN');try{await client.query("UPDATE supabase_migrations.schema_migrations SET name=name||'_tampered' WHERE version=$1",[registry.migrations.at(-1).version]);await assert.rejects(client.query(proposal),{code:'55000',message:'BACKUP_AUDIT_PREDECESSOR_REVIEW_REQUIRED'});}finally{await client.query('ROLLBACK');}
   const routine=(await client.query("SELECT format('%I.%I()',n.nspname,p.proname) AS identity FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') AND p.pronargs=0 AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') ORDER BY p.oid LIMIT 1")).rows[0];assert(routine);
   await client.query('BEGIN');try{await client.query('GRANT EXECUTE ON FUNCTION '+routine.identity+' TO crest_web');await assert.rejects(client.query(proposal),{code:'42501',message:'BACKUP_AUDIT_PREDECESSOR_REVIEW_REQUIRED'});}finally{await client.query('ROLLBACK');}
   assert.equal((await client.query("SELECT to_regclass('crest.backup_runs') IS NULL AS absent")).rows[0].absent,true);
  });
  await t.test('a preexisting role with unrelated data access is refused instead of adopted',async()=>{
   await client.query('BEGIN');try{await client.query('CREATE ROLE crest_backup_audit_writer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS');await client.query('GRANT SELECT ON crest.customers TO crest_backup_audit_writer');await assert.rejects(client.query(proposal),{code:'42501',message:'BACKUP_AUDIT_ROLE_REVIEW_REQUIRED'});}finally{await client.query('ROLLBACK');}
  });
  await t.test('proposal DDL rolls back atomically',async()=>{
   await client.query('BEGIN');try{await client.query(proposal);assert.equal((await client.query("SELECT to_regclass('crest.backup_runs') IS NOT NULL AS present")).rows[0].present,true);}finally{await client.query('ROLLBACK');}
   assert.equal((await client.query("SELECT to_regclass('crest.backup_runs') IS NULL AS absent")).rows[0].absent,true);
   assert.equal((await client.query("SELECT count(*)::integer AS count FROM pg_roles WHERE rolname IN('crest_backup_audit_writer','crest_backup_audit_reader')")).rows[0].count,0);
  });
  await client.query('BEGIN');try{await client.query(proposal);await client.query('COMMIT');}catch(error){await client.query('ROLLBACK');throw error;}
  const asRole=async(role,work)=>{assert(['crest_backup_audit_writer','crest_backup_audit_reader','crest_schema_owner','crest_web','crest_worker'].includes(role));await client.query('SET ROLE '+role);try{return await work();}finally{await client.query('RESET ROLE');}};
  const insert=record=>{const keys=Object.keys(record);assert(keys.every(key=>/^[a-z_][a-z_0-9]*$/.test(key)));return client.query('INSERT INTO crest.backup_runs('+keys.join(',')+') VALUES('+keys.map((_,i)=>'$'+(i+1)).join(',')+')',keys.map(key=>record[key]));};
  const now=(await client.query('SELECT statement_timestamp() AS now')).rows[0].now.getTime(),at=offset=>new Date(now+offset).toISOString(),point=randomUUID(),initialId=randomUUID(),resolvedId=randomUUID();
  const base={business_id:fixture.business,id:initialId,point_id:point,scope:'scheduling',state:'uncertain',started_at:at(-60000),finished_at:at(-30000),snapshot_at:at(-40000),snapshot_id:'00000003-00000001-1',database_major:17,source_schema_version:176,migration_registry_sha256:resolutionReference176SourceProfile.migrationRegistrySha256,app_release_id:'a'.repeat(40),error_code:'OUTCOME_UNKNOWN'};
  const complete={...base,id:resolvedId,previous_result_id:initialId,state:'success',started_at:at(-20000),finished_at:at(-10000),application_image_digest:'sha256:'+'b'.repeat(64),worker_image_digest:'sha256:'+'c'.repeat(64),object_count:0,verified_artifact_count:4,manifest_key:'recovery/'+point+'/complete.json',manifest_version_id:'fictional-version-1',manifest_byte_size:512,manifest_sha256:'d'.repeat(64),key_id:'e'.repeat(64),retain_until:at(35*86400000),verification_report_sha256:'f'.repeat(64),error_code:null};
  await t.test('only the closed writer inserts explicitly allowed columns',async()=>{
   await asRole('crest_backup_audit_writer',async()=>{await insert(base);await assert.rejects(insert({...base,id:randomUUID(),point_id:randomUUID(),recorded_at:at(-100000)}),{code:'42501'});await assert.rejects(client.query('SELECT * FROM crest.customers'),{code:'42501'});await assert.rejects(client.query('SELECT * FROM crest.backup_runs'),{code:'42501'});});
   for(const role of ['crest_web','crest_worker'])await asRole(role,async()=>{await assert.rejects(insert({...base,id:randomUUID(),point_id:randomUUID()}),{code:'42501'});await assert.rejects(client.query('SELECT * FROM crest.backup_runs'),{code:'42501'});});
  });
  await t.test('invalid results, incomplete markers and secret-like error strings are refused',async()=>{
   const invalid=[{state:'uncertain',error_code:null},{state:'failed',error_code:'private unstructured error'},{state:'success',error_code:null},{state:'uncertain',error_code:'OUTCOME_UNKNOWN',point_id:point,manifest_key:'recovery/'+point+'/complete.json'},{snapshot_at:'infinity'}];
   await asRole('crest_backup_audit_writer',async()=>{for(const patch of invalid)await assert.rejects(insert({...base,id:randomUUID(),point_id:randomUUID(),...patch}),{code:'23514'});});
   await asRole('crest_backup_audit_writer',async()=>{
    for(const field of ['snapshot_at','snapshot_id','application_image_digest','worker_image_digest','object_count','verified_artifact_count','key_id','retain_until','verification_report_sha256']){
     const nextPoint=randomUUID();await assert.rejects(insert({...complete,id:randomUUID(),point_id:nextPoint,previous_result_id:null,manifest_key:'recovery/'+nextPoint+'/complete.json',[field]:null}),{code:'23514'});
    }
    const nextPoint=randomUUID();await assert.rejects(insert({...complete,id:randomUUID(),point_id:nextPoint,previous_result_id:null,manifest_key:'recovery/'+nextPoint+'/complete.json',retain_until:at(86400000)}),{code:'23514'});
   });
  });
  await t.test('reconciliation adds evidence without modifying the original unknown result',async()=>{
   await asRole('crest_backup_audit_writer',()=>insert(complete));
   const rows=await asRole('crest_backup_audit_reader',async()=>(await client.query('SELECT id,state,error_code,previous_result_id,measured_lag_ms,recorded_by_role FROM crest.backup_runs ORDER BY finished_at')).rows);
   assert.equal(rows.length,2);assert.equal(rows[0].state,'uncertain');assert.equal(rows[0].error_code,'OUTCOME_UNKNOWN');assert.equal(rows[1].state,'success');assert.equal(rows[1].previous_result_id,initialId);assert.equal(rows[1].measured_lag_ms,'30000');assert.equal(typeof rows[1].recorded_by_role,'string');
   await asRole('crest_backup_audit_writer',async()=>{await assert.rejects(insert({...complete,id:randomUUID()}),{code:'23505'});await assert.rejects(insert({...complete,id:randomUUID(),previous_result_id:resolvedId}),{code:'55000'});await assert.rejects(insert({...complete,id:randomUUID(),point_id:randomUUID()}),{code:'55000'});});
  });
  await t.test('known facts and source binding cannot change while resolving an uncertain outcome',async()=>{
   const knownId=randomUUID(),knownPoint=randomUUID(),known={...base,id:knownId,point_id:knownPoint,object_count:0};
   await asRole('crest_backup_audit_writer',async()=>{
    await insert(known);
    const resolved={...complete,id:randomUUID(),point_id:knownPoint,previous_result_id:knownId,manifest_key:'recovery/'+knownPoint+'/complete.json'};
    for(const patch of [{object_count:1},{migration_registry_sha256:'0'.repeat(64)},{source_schema_version:175},{started_at:at(-40000)},{point_id:randomUUID()}])await assert.rejects(insert({...resolved,id:randomUUID(),...patch}),{code:'55000'});
   });
  });
  await t.test('a real writer login cannot escape its single non-admin membership',async()=>{
   const login='backup_audit_test_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
   const ddl=(await client.query("SELECT format('CREATE ROLE %I LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',$1::text,$2::text) AS sql",[login,password])).rows[0].sql;
   await client.query(ddl);await client.query('GRANT crest_backup_audit_writer TO '+login+' WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
   const url=new URL(cluster.testDatabaseUrl);url.pathname='/'+client.database;url.username=login;url.password=password;const writer=new pg.Client({connectionString:url.toString(),connectionTimeoutMillis:5000});
   try{
    await writer.connect();await writer.query('SET ROLE crest_backup_audit_writer');
    for(const role of ['crest_schema_owner','crest_backup_audit_reader','crest_finance_preview'])await assert.rejects(writer.query('SET ROLE '+role),{code:'42501'});
    await assert.rejects(writer.query('SELECT * FROM crest_private.actors'),{code:'42501'});await assert.rejects(writer.query('CREATE SCHEMA audit_escape'),{code:'42501'});
    const ownId=randomUUID(),ownPoint=randomUUID();await writer.query('INSERT INTO crest.backup_runs(business_id,id,point_id,scope,state,started_at,finished_at,database_major,source_schema_version,migration_registry_sha256,app_release_id,error_code) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',[fixture.business,ownId,ownPoint,'scheduling','failed',at(-60000),at(-30000),17,176,resolutionReference176SourceProfile.migrationRegistrySha256,'a'.repeat(40),'CAPTURE_FAILED']);
    const attribution=await asRole('crest_backup_audit_reader',async()=>(await client.query('SELECT recorded_by_role FROM crest.backup_runs WHERE id=$1',[ownId])).rows[0]);assert.equal(attribution.recorded_by_role,login);
   }finally{await writer.end().catch(()=>{});}
  });
  await t.test('even accidental mutation grants cannot rewrite or truncate the ledger',async()=>{
   await asRole('crest_schema_owner',async()=>{await client.query('GRANT UPDATE,DELETE,TRUNCATE ON crest.backup_runs TO crest_backup_audit_writer');});
   try{await asRole('crest_backup_audit_writer',async()=>{for(const sql of ["UPDATE crest.backup_runs SET state='failed' WHERE false",'DELETE FROM crest.backup_runs WHERE false','TRUNCATE crest.backup_runs'])await assert.rejects(client.query(sql),{code:'55000',message:'BACKUP_AUDIT_IMMUTABLE'});});}
   finally{await asRole('crest_schema_owner',()=>client.query('REVOKE UPDATE,DELETE,TRUNCATE ON crest.backup_runs FROM crest_backup_audit_writer'));}
  });
  assert.deepEqual(await businessRows(),originalRows);
  const preserved=(await client.query('SELECT p.oid,pg_get_functiondef(p.oid) AS definition,p.proowner::regrole::text AS owner,p.proacl::text AS grants FROM pg_proc p WHERE p.oid=ANY($1::oid[]) ORDER BY p.oid',[originalRoutines.map(row=>row.oid)])).rows;assert.deepEqual(preserved,originalRoutines);
  assert.equal((await client.query('SELECT count(*)::integer AS count FROM supabase_migrations.schema_migrations')).rows[0].count,176);
  console.log(JSON.stringify({schemaProposalOnly:true,registered:false,predecessorSqlRoutineSha256:sqlCatalog.sha256,originalRoutinesUnchanged:originalRoutines.length,businessRowsUnchanged:true,completePointAuthorityProvided:false,productionApplied:false}));
 }finally{if(fixture)await fixture.close();delete process.env.CREST_TEST_DATABASE_URL;await cluster.close();}
});
