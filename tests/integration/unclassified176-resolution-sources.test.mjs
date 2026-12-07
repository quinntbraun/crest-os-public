import {assembleCapitalRecognitionReference176} from '../../scripts/assemble-capital-recognition-reference176.mjs';
import {assembleClassificationReview176} from '../../scripts/assemble-classification-review176.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {assembleCurrentAccounting175} from '../../scripts/assemble-current-accounting175.mjs';
import {assembleResolutionReference176Revision3 as assembleResolutionReference176} from '../../scripts/assemble-resolution-reference176.mjs';
import {assembleResolutionSources176} from '../../scripts/assemble-resolution-sources176.mjs';
import {unclassified173RoutineIdentitySql} from '../../scripts/unclassified173-predecessor.mjs';
import {closingMigrationCatalogFingerprint} from '../support/period-closing-assembly168.mjs';
import {unclassifiedResolutionSourcesAvailable} from '../../src/bookkeeping/unclassified-resolution-source-capability.ts';
import {readUnclassifiedResolutionSource} from '../../src/bookkeeping/unclassified-resolution-source.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
assert.equal(process.env.CREST_ENV,'test');process.env.CREST_TEST_UNCLASSIFIED_FORWARD='174';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');

test('exact owner wrapper verifies payable and capital sources while direct readers remain denied',{timeout:300000},async()=>{
 const permissionSql="SELECT p.oid::regprocedure::text AS signature,has_function_privilege('crest_finance_preview',p.oid,'EXECUTE') AS allowed FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY p.oid::regprocedure::text COLLATE \"C\"";
 let baseline,stage='workflow';
 try{await exerciseUnclassifiedMoneyWorkflow({installed174:true,afterBaseInstalled:async({admin})=>{baseline=new Map((await admin.query(permissionSql)).rows.map(row=>[row.signature,row.allowed]));},afterWorkflow:async({sandbox,target,admin,finance,owner})=>{
  for(const row of(await admin.query(permissionSql)).rows){assert(baseline.has(row.signature));if(!baseline.get(row.signature)&&row.allowed)await admin.query('REVOKE EXECUTE ON FUNCTION '+row.signature+' FROM crest_finance_preview');}
  for(const compile of [assembleCurrentAccounting175,assembleResolutionReference176]){const result=await compile();await sandbox.applyHeldSql(admin,result.sql+"\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES('"+result.migrationVersion+"','"+result.migrationName+"');");}
  const query=async(sql,values)=>(await finance.query(sql,values)).rows[0].result,capable=()=>unclassifiedResolutionSourcesAvailable(query);
  assert.equal(await capable(),false);const proposal=await assembleResolutionSources176(),before=await closingMigrationCatalogFingerprint(admin);
  stage='atomic-wrapper';await assert.rejects(sandbox.applyHeldSql(admin,proposal.sql+"\nDO $abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='RESOLUTION_SOURCE176_LATE_ABORT';END $abort$;"),{code:'P0001',message:'RESOLUTION_SOURCE176_LATE_ABORT'});assert.deepEqual(await closingMigrationCatalogFingerprint(admin),before);await sandbox.applyHeldSql(admin,proposal.sql);assert.equal(await capable(),false);
  // Frozen revisions4 and5 remain intact; current admission also requires the complete revision6 recovery boundary.
  await sandbox.applyHeldSql(admin,(await assembleClassificationReview176()).sql);assert.equal(await capable(),false);await sandbox.applyHeldSql(admin,(await assembleCapitalRecognitionReference176()).sql);assert.equal(await capable(),true);
  const payable=(await admin.query('SELECT id::text FROM crest.supplier_payables WHERE business_id=$1 ORDER BY id LIMIT 1',[owner.business])).rows[0].id,capital=(await admin.query("SELECT id::text FROM crest.unclassified_outflow_resolutions WHERE business_id=$1 AND action='classify' AND cause IN('fixed_asset','prepaid') ORDER BY id LIMIT 1",[owner.business])).rows[0].id;
  stage='verified-sources';const payableSource=await readUnclassifiedResolutionSource(query,owner.auth(),owner.business,owner.epoch,'payable',payable),capitalSource=await readUnclassifiedResolutionSource(query,owner.auth(),owner.business,owner.epoch,'capital_recognition',capital);
  assert.equal(payableSource.family,'payable');assert.equal(payableSource.postingAuthorized,false);assert.equal(capitalSource.family,'capital_recognition');assert.equal(capitalSource.capacity.verifiedCarryingValue,false);assert.equal(capitalSource.postingAuthorized,false);
  const rawRead=(family,targetId,business=owner.business)=>query('SELECT crest_commands.read_unclassified_resolution_source176($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::text,$11::uuid) AS result',[...owner.auth().slice(0,7),business,owner.epoch,family,targetId]);
  await assert.rejects(rawRead('unknown',payable),{code:'22023',message:'UNCLASSIFIED_RESOLUTION_SOURCE_REQUIRED'});await assert.rejects(rawRead('payable',payable,randomUUID()));
  stage='restricted-grants';for(const signature of ['crest_commands.read_fictional_supplier_payable_capacity(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)','crest_commands.read_fictional_capital_recognition_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)'])assert.equal((await admin.query("SELECT has_function_privilege('crest_finance_preview',$1,'EXECUTE') AS allowed",[signature])).rows[0].allowed,false);
  const signature='crest_commands.read_unclassified_resolution_source176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid)';await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO PUBLIC');assert.equal(await capable(),false);await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM PUBLIC');assert.equal(await capable(),true);assert.equal((await admin.query("SELECT has_schema_privilege('crest_finance_account_owner','crest_commands','CREATE') AS unsafe")).rows[0].unsafe,false);
  stage='catalog';let raw;await admin.query('BEGIN');try{await admin.query('SET LOCAL search_path=pg_catalog');raw=(await admin.query(unclassified173RoutineIdentitySql)).rows[0];}finally{await admin.query('ROLLBACK');}
  const client=await sandbox.connect(target),catalog=(await withRecoveryBackupLease(client,owner.business,AbortSignal.timeout(60000),lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})))).value;assert.equal(raw.routine_count,2100);assert.equal(catalog.routines.routineCount,2100);assert.equal(catalog.schema.objectCount,20813);
  await mkdir('.local/resolution-source176',{recursive:true});await writeFile('.local/resolution-source176/catalog.json',JSON.stringify({raw,catalog,proposalSha256:proposal.sha256},null,2)+'\n');
  stage='future-refusal';await admin.query("INSERT INTO supabase_migrations.schema_migrations(version,name) VALUES('20991231235959','unsupported_resolution_source_future')");assert.equal(await capable(),false);await assert.rejects(rawRead('payable',payable),{code:'42501',message:'UNCLASSIFIED_REPORT_VERSION_REQUIRED'});
  console.log(JSON.stringify({verifiedPayableAndCapitalSources:true,directReadersRemainDenied:true,atomicRollback:true,wrongBusinessAndUnknownSourceRefused:true,unsafeGrantRefused:true,unknownFutureRefused:true,routines:raw.routine_count,registered:false,productionActivation:false}));
 // eslint-disable-next-line preserve-caught-error -- Native errors may contain private financial rows; retain only fixed stage and PostgreSQL code.
 }});}catch(error){console.log(JSON.stringify({resolutionSourceStage:stage,code:/^[A-Z0-9]{5}$/.test(error.code??'')?error.code:null}));throw Error('RESOLUTION_SOURCE176_REVIEW_REQUIRED');}
});
