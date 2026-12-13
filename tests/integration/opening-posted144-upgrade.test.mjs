// Populated registered143 preservation and isolated prior-point recovery.
// No owner database, real data, provider or production reopen is involved.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {join} from 'node:path';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {issue,command} from '../support/invoice-outstanding-fixture.mjs';
import {openingPosted144Candidate} from '../support/opening-posted144-candidate.mjs';
import {inventory} from '../support/recovery-drill.mjs';
import {exerciseOpeningFundsCandidateRestore} from '../support/opening-funds-candidate-restore.mjs';
import {captureCurrentBusinessRows143} from '../../src/security/current-business-source.ts';
import {createCurrentBusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {createCurrentBusinessExportWorker} from '../../src/security/business-source-export-worker.ts';
import {parseSourceExportDownloadPermit} from '../../src/security/source-export-download-permit.ts';
import {parseInvoiceOutstanding} from '../../src/bookkeeping/invoice-outstanding-contract.ts';
import {custodyFixture} from '../support/source-export-custody-fixture.mjs';
async function transaction(client,work,isolation='READ COMMITTED'){await client.query('BEGIN ISOLATION LEVEL '+isolation);try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
test('held144 preserves populated143 financial sources and original exports, with atomic failure and prior-point restore',{timeout:240000},async()=>{
 const sandbox=await migrationSandbox();let exportLogin,custody;
 try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(143));
  const web=await sandbox.connect(target),finance=await sandbox.connect(target),exporter=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');await exporter.query('SET ROLE crest_export');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id,seed=createConfirmedBookingFixture({client:admin,web,bootstrap}),service=randomUUID();
  const owner=await seed(undefined,{serviceVersionFor:async(principal,auth)=>{await transaction(web,()=>command(web,'save_service',[...auth(),principal.epoch,randomUUID(),1,service,'0',{code:'upgrade-legacy-service',active:true,definition:{name:'Retained legacy service',inclusions:'Interior',exclusions:'',internalGuidance:null,rangeLowCents:null,rangeHighCents:null,estimatedSeconds:null}}]));return(await admin.query('SELECT id FROM crest.service_versions WHERE business_id=$1 AND service_id=$2',[principal.business,service])).rows[0].id;}});
  const today=(await admin.query("SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date::text AS date")).rows[0].date;
  const invoice=await issue({admin,web,finance,owner,service,today:today.slice(0,7)+'-01'});assert.equal(invoice.totalCents,'25000');
  const auth=()=>[...owner.auth(),owner.epoch],run=(name,args)=>transaction(finance,()=>command(finance,name,args)),bank=randomUUID(),channel=randomUUID();
  await run('save_finance_account',[...auth(),randomUUID(),1,bank,'0',{identity:{code:'1000',accountType:'asset',normalSide:'debit',controlKind:'bank',reportRole:'money'},name:'Retained legacy checking',active:true,reason:null}]);
  await run('save_money_channel',[...auth(),randomUUID(),channel,'0',{identity:{accountId:bank,kind:'bank',ownershipScope:'dedicated_business',providerNamespace:'synthetic-upgrade-bank',maskedSuffix:'0143'},label:'Retained legacy bank',effectiveFrom:'2026-01-01',ownershipEvidence:'Synthetic legacy ownership',openingState:'verified_zero',openingOn:'2026-01-01',openingCents:'0',openingEvidence:'Synthetic legacy zero',active:true,reason:'Synthetic upgrade baseline'}]);
  const payment=randomUUID();await run('record_direct_fictional_receipt',[...auth(),randomUUID(),payment,owner.customer,channel,'1',today,'10000','Synthetic retained partial payment',null,{namespace:'synthetic.upgrade',id:payment,rawReference:'Retained bank inflow'},{[invoice.receivableId]:'10000'}]);
  const movement=(await admin.query('SELECT id FROM crest.money_movements WHERE business_id=$1 AND account_id=$2',[owner.business,bank])).rows;assert.equal(movement.length,1);
  const statement=randomUUID(),row=randomUUID();await run('stage_fictional_statement_import',[...auth(),randomUUID(),statement,channel,'1',today,today,'0','10000','a'.repeat(64),'Bank local settlement date','Synthetic complete legacy statement',JSON.stringify([{id:row,statementOn:today,signedCents:'10000'}])]);
  const originalDraft=await run('save_fictional_statement_match_draft',[...auth(),randomUUID(),statement,'0',JSON.stringify([{statementRowId:row,movementId:movement[0].id,signedCents:'10000'}]),'Retained legacy match draft',today]);assert.equal(originalDraft.receipt.schemaVersion,1);
  const outstanding=async client=>{const value=parseInvoiceOutstanding(await command(client,'read_fictional_invoice_outstanding',[...owner.auth(),owner.customer,invoice.invoiceId]),owner.business,owner.customer,invoice.invoiceId);assert.equal(value.state,'ready');assert(Date.parse(value.observedAt)<=Date.now()&&Date.now()-Date.parse(value.observedAt)<10000);const retained={...value};delete retained.observedAt;return retained;};
  const originalOutstanding=await outstanding(finance);assert.equal(originalOutstanding.outstandingCents,'15000');
  const password=randomBytes(32).toString('hex');exportLogin='crest_upgrade_export_0'+randomBytes(8).toString('hex');await sandbox.admin.query('CREATE ROLE "'+exportLogin+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await sandbox.admin.query('GRANT crest_export TO "'+exportLogin+'" WITH INHERIT FALSE,SET TRUE');
  const endpoint=new URL(target);endpoint.username=exportLogin;endpoint.password=password;const registry=JSON.parse(await readFile(new URL('../support/registered143-migration-checksums.json',import.meta.url),'utf8'));
  const collector=createCurrentBusinessSourceCollector({environment:'test',connectionString:endpoint.toString(),businessId:owner.business,migrationIdentity:registry.migrations.map(entry=>({version:entry.version,name:entry.file.slice(15,-4)}))});
  const job=randomUUID(),operation=randomUUID(),release='a'.repeat(40),requestArgs=[...auth(),operation,job,release];
  const originalRequest=await transaction(web,()=>command(web,'request_current_source_export_v9_for_execution',requestArgs));assert.equal(originalRequest.result.receipt.job.source_schema_version,143);
  const leaseId=randomUUID(),claimed=await command(web,'claim_source_export',[...auth(),randomUUID(),job,'1',leaseId]),readyOperation=randomUUID();custody=await custodyFixture(async()=>{});
  const stages={authorize:'authorize_source_export_worker',snapshot:'record_source_export_snapshot',intent:'record_source_export_part_intent',verified:'record_source_export_part_verified',ready:'record_source_export_ready'},jobs=Object.fromEntries(Object.entries(stages).map(([stage,name])=>[stage,value=>command(web,name,[...auth(),...stage==='ready'?[readyOperation,claimed.receipt.job.version]:[],JSON.stringify(value)])]));
  const delivered=(await createCurrentBusinessExportWorker({businessId:owner.business,appReleaseId:release,sourceSchemaVersion:143},collector,custody.store,jobs).run({formatVersion:1,profile:'crest.current-business-source-bundle.v1',businessId:owner.business,actorId:owner.actor,exportJobId:job,recoveryEpoch:owner.epoch,leaseId},new AbortController().signal)).forServer();
  const originalCatalogue=await command(web,'read_source_export_download_page',[...owner.auth(),job,delivered.generationId,0]);assert.equal(originalCatalogue.sourceSchemaVersion,143);assert.equal((await admin.query('SELECT state FROM crest_private.export_jobs WHERE id=$1',[job])).rows[0].state,'Ready');
  const capture=client=>transaction(client,()=>captureCurrentBusinessRows143(owner.business,async(sql,args)=>(await client.query(sql,args)).rows,()=>{}),'REPEATABLE READ READ ONLY');
  const before=await capture(exporter),beforeRows=await inventory(admin),candidate=await openingPosted144Candidate(sandbox),ciphertexts=[...custody.objects].map(([key,value])=>[key,createHash('sha256').update(value).digest('hex')]);
  // Force failure after every candidate DDL statement, in the same transaction.
  // The successful upgrade below still uses the real migration coordinator.
  const sql=await readFile(join(candidate.directory,'supabase/migrations',candidate.file),'utf8');
  await assert.rejects(sandbox.applyHeldSql(admin,sql+"\nRESET ROLE;DO $fault$ BEGIN RAISE EXCEPTION 'SYNTHETIC_UPGRADE_ABORT'; END $fault$;"),{message:'SYNTHETIC_UPGRADE_ABORT'});
  assert.deepEqual(await inventory(admin),beforeRows);assert.deepEqual((await capture(exporter)).sources,before.sources);assert.equal((await admin.query("SELECT to_regclass('crest.opening_cutovers') AS relation")).rows[0].relation,null);
  let upgraded=false;
  const rollback=await exerciseOpeningFundsCandidateRestore(admin,target,async restored=>{
   await sandbox.apply(target);upgraded=true;assert.equal((await admin.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,144);
   assert.deepEqual((await capture(exporter)).sources,before.sources);assert.deepEqual(await outstanding(finance),originalOutstanding);
   assert.equal((await admin.query('SELECT schema_version FROM crest.statement_match_draft_revisions WHERE business_id=$1 AND statement_id=$2',[owner.business,statement])).rows[0].schema_version,1);
   assert.equal((await admin.query('SELECT opening_origin_id FROM crest.receivable_items WHERE business_id=$1 AND id=$2',[owner.business,invoice.receivableId])).rows[0].opening_origin_id,null);
   assert.deepEqual((await transaction(web,()=>command(web,'request_current_source_export_v9_for_execution',requestArgs))).result,originalRequest.result);
   assert.deepEqual(await command(web,'read_source_export_download_page',[...owner.auth(),job,delivered.generationId,0]),originalCatalogue);
   const part=originalCatalogue.files[0],download={exportJobId:job,generationId:delivered.generationId,partId:part.partId},permit=parseSourceExportDownloadPermit(await command(web,'read_source_export_download_part',[...owner.auth(),job,delivered.generationId,part.partId]),owner.business,owner.actor,download),opened=await custody.store.readVerified(permit.intent,permit.binding,new AbortController().signal);
   try{assert.equal(createHash('sha256').update(opened.forServer().bytes).digest('hex'),part.sha256);}finally{opened.dispose();}
   assert.deepEqual([...custody.objects].map(([key,value])=>[key,createHash('sha256').update(value).digest('hex')]),ciphertexts);
   await restored.query('SET ROLE crest_export');assert.deepEqual((await capture(restored)).sources,before.sources);await restored.query('RESET ROLE');await restored.query('SET ROLE crest_finance_preview');assert.deepEqual(await outstanding(restored),originalOutstanding);await restored.query('RESET ROLE');await restored.query('SET ROLE crest_web');assert.deepEqual(await command(restored,'read_source_export_download_page',[...owner.auth(),job,delivered.generationId,0]),originalCatalogue);await restored.query('RESET ROLE');
   assert.equal((await restored.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,143);assert.equal((await restored.query("SELECT to_regclass('crest.opening_cutovers') AS relation")).rows[0].relation,null);
  },{schemaVersion:143,openingBalanceDetails:true});
  assert.equal(upgraded,true);assert.equal(rollback.independentCluster,true);assert.equal(rollback.productionReopenAccepted,false);assert.equal(rollback.completeBackup,false);
 }finally{if(custody)await custody.close();if(exportLogin)await sandbox.admin.query('DROP ROLE "'+exportLogin+'"');await sandbox.close();}
});
