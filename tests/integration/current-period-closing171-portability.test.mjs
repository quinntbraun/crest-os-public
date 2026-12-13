// Reuse the retained period-close protocol against actual171, without normal
// runtime/export admission or relabelling the source as historical168.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageCurrentPeriodClosing171} from '../support/current-period-closing171-candidate.mjs';
import {exerciseMinimalCleanClose168} from '../support/period-close-clean168.mjs';
import {exercisePeriodClosingSource168} from '../support/period-closing-source168.mjs';
import {held171HistoryMatches} from '../../src/tooling/current171-schema-normalization.ts';

test('held171 preserves full closing CSV/workbook values, neutral reimport and committed snapshot volumes',{timeout:240000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(170));
  const staged=await stageCurrentPeriodClosing171(sandbox);await sandbox.apply(target,staged.directory);
  const history=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;assert(held171HistoryMatches(history));
  // Retain the same initial refusal and finite disposable-only export grant
  // used by the historical full-source fixture. No normal admission changes.
  const exportSignature='crest_commands.business_source_page_period_closing168(uuid,text,text,text[],integer)';
  for(const role of ['crest_web','crest_finance_preview','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,exportSignature])).rows[0].allowed,false);
  await admin.query('GRANT EXECUTE ON FUNCTION '+exportSignature+' TO crest_export');
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  for(const signature of [
   'read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
   'close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb)',
   'lock_fictional_period_closing_save_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
   'lookup_fictional_period_closing_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
   'lookup_fictional_period_closing_current_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
   'retire_fictional_period_closing_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)'
  ])await admin.query('GRANT EXECUTE ON FUNCTION crest_commands.'+signature+' TO crest_finance_preview');
  const directory='.local/current171-portability-'+randomUUID();await mkdir(directory,{mode:0o700});
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")).rows[0].month;
  let exported;
  const proof=await exerciseMinimalCleanClose168({sandbox,target,admin,web,finance,month,bankActivity:true,onCompleted:async owner=>{
   exported=await exercisePeriodClosingSource168({sandbox,target,owner,directory});return exported;
  }});
  assert(exported);assert.equal(exported.closeSourcesCaptured,221);
  for(const key of ['allSourceCsvRoundTripsVerified','closeWorkbookValuesOrExplicitSidecarsVerified','neutralTextReimportAllSourcesVerified','tamperedCloseEvidenceRefused','streamedBaseAndClosePartsVerified','streamedAllSourceNeutralReimportVerified'])assert.equal(exported[key],true,key);
  assert.equal(proof.dedicatedBankStatementCloseProven,true);assert.equal(proof.normalRuntimeEnabled,false);
  for(const role of ['crest_web','crest_finance_preview','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,exportSignature])).rows[0].allowed,false);
  assert.deepEqual((await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,history);
  const result={sourceSchemaVersion:171,bankCloseWorkflowPassed:true,...exported,originalMigrationHistoryPreserved:true,registered:false,normalRuntimeEnabled:false,productionActivation:false};
  await writeFile(directory+'/result.json',JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});console.log(JSON.stringify({directory,...result}));
 }finally{await sandbox?.close();await cluster?.close();}
});
