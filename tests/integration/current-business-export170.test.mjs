// Held proposal only. No registry edit, runtime activation or real data.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {command} from '../support/invoice-outstanding-fixture.mjs';
import {stageCurrentBusinessExport170} from '../support/current-business-export170-candidate.mjs';
import {createCandidate170BusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {formatCurrentBusinessCsv,readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {formatCurrentBusinessPortableSource} from '../../src/security/current-business-portable-source.ts';
import {formatCurrentSourceLogicalFiles} from '../../src/security/current-source-logical-files.ts';
import {readCurrentSourceLogicalFiles} from '../../src/client/current-source-logical-files.ts';
async function transaction(client,work){await client.query('BEGIN');try{const value=await work();await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}}
const quote=value=>'"'+value.replaceAll('"','""')+'"',hash=value=>createHash('sha256').update(value).digest('hex');
async function inventory(client){
 const tables=(await client.query("SELECT n.nspname AS schema,c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private','auth','storage') AND c.relkind IN('r','p') ORDER BY 1,2")).rows;
 const output=[];for(const table of tables){const rows=(await client.query("SELECT encode(sha256(convert_to(row_to_json(retained)::text,'UTF8')),'hex') AS digest FROM ONLY "+quote(table.schema)+'.'+quote(table.name)+' retained ORDER BY 1')).rows;output.push({table:table.schema+'.'+table.name,rows:rows.length,sha256:hash(rows.map(row=>row.digest).join('\n'))});}return output;
}
test('held170 export requests preserve existing169 data and every older request identity',async t=>{
 let cluster,sandbox,exportLogin;try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(169));
  const web=await sandbox.connect(target);await web.query('SET ROLE crest_web');const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id,owner=await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  const release='a'.repeat(40),oldOperation=randomUUID(),oldJob=randomUUID(),oldArgs=[...owner.auth(),owner.epoch,oldOperation,oldJob,release];
  const old=await transaction(web,()=>command(web,'request_current_source_export_v15_for_execution',oldArgs));assert.equal(old.state,'created');assert.equal(old.result.receipt.job.source_schema_version,149);
  await transaction(web,()=>command(web,'stop_source_export',[...owner.auth(),owner.epoch,randomUUID(),oldJob,'1']));
  const before=await inventory(admin),history=(await admin.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows,proposal=await readFile(new URL('../../planning/proposals/current-business-export170.sql',import.meta.url),'utf8'),staged=await stageCurrentBusinessExport170(sandbox);await sandbox.apply(target,staged.directory);
  await t.test('real CLI upgrade preserves all prior application, provider and migration rows',async()=>{assert.deepEqual(await inventory(admin),before);assert(before.some(row=>row.table==='crest.customers'&&row.rows>0));assert(before.some(row=>row.table==='crest_private.export_jobs'&&row.rows===1));const after=(await admin.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows;assert.equal(after.length,170);assert.deepEqual(after.slice(0,169),history);});
  const operation=randomUUID(),job=randomUUID(),args=[...owner.auth(),owner.epoch,operation,job,release];let created;
  await t.test('verified owner creates a new job with exact170 request and receipt identity',async()=>{created=await transaction(web,()=>command(web,'request_current_source_export_v16_for_execution',args));assert.equal(created.state,'created');assert.equal(created.result.receipt.job.source_schema_version,170);assert.equal(created.result.receipt.command.reference.sourceSchemaVersion,170);});
  await t.test('same original request replays without creating another job',async()=>{const replay=await transaction(web,()=>command(web,'request_current_source_export_v16_for_execution',args));assert.equal(replay.state,'recorded');assert.deepEqual(replay.result,created.result);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.export_jobs WHERE business_id=$1',[owner.business])).rows[0].n,2);});
  await t.test('an old profile cannot reuse the170 operation identity',async()=>{const conflict=await transaction(web,()=>command(web,'request_current_source_export_v15_for_execution',args));assert.equal(conflict.state,'conflict');assert.equal(conflict.reason,'operation');});
  await t.test('preexisting149 receipt replays with its original unmodified bytes and version',async()=>{const replay=await transaction(web,()=>command(web,'request_current_source_export_v15_for_execution',oldArgs));assert.equal(replay.state,'recorded');assert.deepEqual(replay.result,old.result);});
  await t.test('invalid session credentials and anonymous execution remain denied',async()=>{await assert.rejects(transaction(web,()=>command(web,'request_current_source_export_v16_for_execution',[randomBytes(32),...owner.auth().slice(1),owner.epoch,randomUUID(),randomUUID(),release])));const allowed=(await admin.query("SELECT has_function_privilege('anon','crest_commands.request_current_source_export_v16_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text)','EXECUTE') AS anonymous")).rows[0];assert.equal(allowed.anonymous,false);});
  await t.test('reapplying the proposal is refused before any replacement',async()=>{await assert.rejects(transaction(admin,()=>admin.query(proposal)),error=>error.code==='42501');});
  await t.test('restricted snapshot exports exact CSV and reconstructs workbook and logical files as170',async()=>{
   exportLogin='crest_export170_'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');await sandbox.admin.query('CREATE ROLE '+quote(exportLogin)+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+password+"'");await sandbox.admin.query('GRANT crest_export TO '+quote(exportLogin)+' WITH INHERIT FALSE,SET TRUE');
   const url=new URL(target);url.username=exportLogin;url.password=password;const collector=createCandidate170BusinessSourceCollector({environment:'test',businessId:owner.business,connectionString:url.toString(),migrationIdentity:staged.migrationIdentity}),capture=await collector(new AbortController().signal),rows=capture.forCurrentBusinessServer();assert.equal(rows.profile,'crest.current-business-rows.v9');assert(rows.sources.some(source=>source.source==='crest.customers'&&source.rows.length>0));
   const csv=formatCurrentBusinessCsv(rows),escapes=JSON.parse(Buffer.from(csv.files['current_business_escape_map.json']).toString());
   for(const source of rows.sources){const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(csv.files[name]).toString(),source.columns,escapes[name]),source.rows);}
   const portable=formatCurrentBusinessPortableSource(rows,{appReleaseId:release,sourceSchemaVersion:170},capture.forCurrentBusinessIdentityServer(),capture.forCurrentBusinessSessionServer(),capture.forCurrentBusinessProviderServer()),inputs=Object.entries(portable.files).map(([name,bytes])=>({name,bytes})),binding={businessId:owner.business,generationId:randomUUID(),appReleaseId:release,sourceSchemaVersion:170},signal=new AbortController().signal;
   assert.equal(JSON.parse(portable.manifest).sourceSchemaVersion,170);const logical=await formatCurrentSourceLogicalFiles(inputs,binding,rows.observedAt.replace(/Z$/,'+00:00'),signal),decoded=await readCurrentSourceLogicalFiles(logical.manifest,logical.parts.map(part=>({name:part.name,bytes:Buffer.from(part.content)})),binding,signal);assert.equal(decoded.length,inputs.length);for(let index=0;index<inputs.length;index++)assert(Buffer.from(decoded[index].bytes).equals(inputs[index].bytes));assert(portable.files['business_records.xlsx'].length>0);
  });
 }finally{if(exportLogin)await sandbox?.admin.query('DROP ROLE '+quote(exportLogin));await sandbox?.close();await cluster?.close();}
});
