import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomBytes,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {exerciseMinimalCleanClose168} from '../support/period-close-clean168.mjs';
import {createClosingBusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {assembleCurrentClosingExports173} from '../../scripts/assemble-current-closing-exports173.mjs';

test('closing export components retain actual posted accounting and metadata under the restricted export login',{timeout:240000},async()=>{
 let cluster,sandbox,admin,login;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database();admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")).rows[0].month;
  let owner;await exerciseMinimalCleanClose168({sandbox,target,admin,web,finance,month,postedActivity:true,onCompleted:async principal=>{owner=principal;return {};}});
  assert(owner);
  const fixtureSignature='crest_commands.post_fictional_mixed_owner_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb,jsonb)';
  await admin.query('REVOKE EXECUTE ON FUNCTION '+fixtureSignature+' FROM crest_finance_preview');
  const registry=JSON.parse(await readFile(new URL('../support/registered172-migration-checksums.json',import.meta.url))),history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));assert.equal(history.length,172);
  login='closing_components_'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');
  await admin.query(`CREATE ROLE "${login}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);
  await admin.query(`GRANT crest_export TO "${login}" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE`);
  const url=new URL(target);url.username=login;url.password=password;
  const config={connectionString:url.toString(),environment:'test',businessId:owner.business,appReleaseId:'a'.repeat(40),migrationIdentity:history};
  const signature='crest_commands.business_source_page_period_closing168(uuid,text,text,text[],integer)';
  assert.equal((await admin.query("SELECT has_function_privilege('crest_export',$1,'EXECUTE') AS allowed",[signature])).rows[0].allowed,false);
  await assert.rejects(createClosingBusinessSourceCollector(config)(AbortSignal.timeout(120000)),{message:'BUSINESS_FOUNDATION_COLLECTION_REVIEW_REQUIRED'});
  const assembly=await assembleCurrentClosingExports173(),proposal=await readFile(new URL('../../'+assembly.proposal,import.meta.url),'utf8');
  const oldRequest="crest_commands.request_current_source_export_v16_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text)",newRequest=oldRequest.replace('_v16_','_v17_');
  const originalDefinition=(await admin.query('SELECT pg_get_functiondef($1::regprocedure) AS definition',[oldRequest])).rows[0].definition;
  await admin.query('BEGIN');
  await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_export');
  await assert.rejects(admin.query(proposal),{code:'42501'});await admin.query('ROLLBACK');
  await admin.query('BEGIN');await admin.query(proposal);
  assert.equal((await admin.query('SELECT pg_get_functiondef($1::regprocedure) AS definition',[oldRequest])).rows[0].definition,originalDefinition);
  assert.equal((await admin.query("SELECT has_function_privilege('crest_export',$1,'EXECUTE') AS allowed",[signature])).rows[0].allowed,true);
  const protocol=(await admin.query('SELECT pg_get_functiondef($1::regprocedure) AS definition',[newRequest])).rows[0].definition;assert(/\b173\b/.test(protocol));assert(!/\b170\b/.test(protocol));
  await admin.query('ROLLBACK');assert.equal((await admin.query('SELECT to_regprocedure($1) IS NULL AS absent',[newRequest])).rows[0].absent,true);
  assert.equal((await admin.query("SELECT has_function_privilege('crest_export',$1,'EXECUTE') AS allowed",[signature])).rows[0].allowed,false);
  // Isolated proposal rehearsal only: production needs a registered migration.
  await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_export');
  const captured=await createClosingBusinessSourceCollector(config)(AbortSignal.timeout(120000)),data=captured.forClosingBusinessServer(),manifest=JSON.parse(data.manifest);
  assert.throws(()=>JSON.stringify(captured),/PRIVATE/);assert.equal(manifest.businessSourceCount,221);assert.equal(manifest.financialHistoryVerified,true);assert.equal(manifest.normalRuntimeAdmission,false);
  const dictionary=JSON.parse(Buffer.from(data.files['source_dictionary.json']).toString()),escapes=JSON.parse(Buffer.from(data.files['source_escape_map.json']).toString());
  assert.equal(Object.keys(dictionary).length,221);
  for(const file of manifest.files){const bytes=data.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
  const closeName='crest_accounting_period_closes.csv',closes=readCurrentBusinessCsv(Buffer.from(data.files[closeName]).toString(),dictionary[closeName].columns,escapes[closeName]??[]);assert.equal(closes.length,2);
  assert(data.files['crest_private_actors.csv']);assert(data.files['crest_private_app_sessions.csv']);assert(manifest.providerSources.length>0);assert(data.files['attachment_inventory.json']);assert(data.originalIndex);
  assert.equal(Object.hasOwn(data.files,'neutral_reimport.sql'),false);
  const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(data.files['neutral_reimport.txt']).toString());
  assert.equal((await neutral.query('SELECT count(*)::integer AS n FROM crest_closing_candidate_source.crest_accounting_period_closes')).rows[0].n,2);
  for(const migrationIdentity of [history.slice(0,-1),[...history,{version:'20270528185600',name:'unknown'}]])assert.throws(()=>createClosingBusinessSourceCollector({...config,migrationIdentity}));
  await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_export');
  await assert.rejects(createClosingBusinessSourceCollector(config)(AbortSignal.timeout(120000)));
 }finally{
  try{if(admin){await admin.query('ROLLBACK');if(login)await admin.query('DROP ROLE "'+login+'"');}}
  finally{try{await sandbox?.close();}finally{await cluster?.close();}}
 }
});
