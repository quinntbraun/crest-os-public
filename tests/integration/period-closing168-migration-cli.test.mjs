import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,mkdtemp,cp,readFile,writeFile,access} from 'node:fs/promises';
import {join,toNamespacedPath} from 'node:path';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {closingMigrationCatalogFingerprint} from '../support/period-closing-assembly168.mjs';
import {readPeriodClosing168BarrierAssembly} from '../../scripts/check-period-closing168-barrier-assembly.mjs';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
test('held closing candidate uses the ordinary coordinator and pinned CLI with failure fencing',{timeout:240000},async()=>{
 let cluster,sandbox,stage='assembly';const directory='.local/period-closing168-migration-cli-'+randomUUID();await mkdir(directory);
 try{
  const assembly=await readPeriodClosing168BarrierAssembly(),rootRegistry=await readFile('supabase/migration-checksums.json');stage='cluster';cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const base=await sandbox.prefix(167);
  async function candidate(sql){const workspace=await mkdtemp(toNamespacedPath(join(sandbox.workspace,'closing168-')));await cp(base,workspace,{recursive:true});const registry=JSON.parse(await readFile(join(workspace,'supabase/migration-checksums.json'))),file='20270528185000_period_closing.sql';registry.migrations.push({version:'20270528185000',file,sha256:hash(sql)});await writeFile(join(workspace,'supabase/migrations',file),sql);await writeFile(join(workspace,'supabase/migration-checksums.json'),JSON.stringify(registry)+'\n');return workspace;}
  const good=await candidate(assembly.sql),bad=await candidate(assembly.sql+"\nDO $held_abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='CANDIDATE168_ATOMIC_ROLLBACK_PROBE'; END $held_abort$;\n");
  async function bootstrap(target){await sandbox.apply(target,await sandbox.prefix(0),true);const admin=await sandbox.connect(target);await installProviderSchema(admin,target);return sandbox.apply(target,base);}
  stage='failureBase';const failedUrl=await sandbox.database(),prior=await bootstrap(failedUrl),failed=await sandbox.connect(failedUrl),before=await closingMigrationCatalogFingerprint(failed),ledger=join(sandbox.workspace,'ledger',prior.target),head=await readFile(join(ledger,'HEAD.json'));
  stage='cliLateFailure';await assert.rejects(sandbox.apply(failedUrl,bad),{message:'MIGRATION_CLI_FAILED_REVIEW_REQUIRED'});assert.deepEqual(await closingMigrationCatalogFingerprint(failed),before);assert.deepEqual(await readFile(join(ledger,'HEAD.json')),head);await access(join(ledger,'pending.json'));
  assert.equal((await failed.query("SELECT to_regclass('crest.accounting_period_closes') IS NULL AND (SELECT count(*) FROM supabase_migrations.schema_migrations)=167 AS rolled_back")).rows[0].rolled_back,true);
  stage='pendingFence';await assert.rejects(sandbox.apply(failedUrl,good),{message:'MIGRATION_PENDING_REVIEW_REQUIRED'});
  // A failed attempt is never auto-retried or its journal removed. Use another
  // independently bootstrapped disposable cluster for successful acceptance.
  stage='failedTargetCleanup';await sandbox.close();sandbox=null;await cluster.close();cluster=null;
  stage='successCluster';cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  stage='successBase';const target=await sandbox.database(),previous=await bootstrap(target),oldHead=JSON.parse(await readFile(join(sandbox.workspace,'ledger',previous.target,'HEAD.json')));
  stage='cliSuccess';const receipt=await sandbox.apply(target,good);assert.equal(receipt.history.length,168);assert.equal(receipt.previousReceiptSha256,oldHead.sha256);assert.deepEqual(receipt.registry.migrations.at(-1),{version:'20270528185000',file:'20270528185000_period_closing.sql',sha256:assembly.sha256});assert.equal(receipt.history.at(-1).version,'20270528185000');assert.equal(receipt.history.at(-1).name,'period_closing');
  const currentLedger=join(sandbox.workspace,'ledger',receipt.target),currentHead=JSON.parse(await readFile(join(currentLedger,'HEAD.json'))),receiptBytes=await readFile(join(currentLedger,currentHead.sha256+'.json'));assert.equal(hash(receiptBytes),currentHead.sha256);assert.deepEqual(JSON.parse(receiptBytes),receipt);await assert.rejects(access(join(currentLedger,'pending.json')),{code:'ENOENT'});
  stage='closedPrivileges';const admin=await sandbox.connect(target);assert.deepEqual((await admin.query("SELECT relrowsecurity AS rls,relforcerowsecurity AS forced,pg_get_userbyid(relowner) AS owner FROM pg_class WHERE oid='crest.accounting_period_closes'::regclass")).rows[0],{rls:true,forced:true,owner:'crest_schema_owner'});
  for(const role of ['crest_web','crest_finance_preview','crest_export','crest_backup_reader']){const permissions=(await admin.query("SELECT has_table_privilege($1,'crest.accounting_period_closes','SELECT') AS read,has_table_privilege($1,'crest.accounting_period_closes','INSERT,UPDATE,DELETE,TRUNCATE') AS mutate,has_function_privilege($1,'crest_commands.close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb)','EXECUTE') AS close",[role])).rows[0];assert.deepEqual(permissions,{read:role==='crest_backup_reader',mutate:false,close:false});}
  const barrierReview=(await admin.query("SELECT p.proname AS routine,encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex') AS definition_sha256 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_commands' AND p.proname IN('lock_mutation_authority','lock_fictional_period_closing_save_v168','close_fictional_accounting_period_v168') ORDER BY p.proname")).rows;assert.equal(barrierReview.length,3);await writeFile(directory+'/barrier-review-hashes.json',JSON.stringify(barrierReview)+'\n');console.log(JSON.stringify({barrierReview}));
  assert.deepEqual(await readFile('supabase/migration-checksums.json'),rootRegistry);
  const proof={ordinaryMigrationCoordinatorVerified:true,pinnedCliVerified:true,lateFailureSchemaAndPrivilegesRolledBack:true,failedHistoryRemains167:true,failedReceiptHeadUnchanged:true,pendingAttemptBlocksRetry:true,separateDisposableClusters:true,successfulDisposableHistoryRows:168,successfulReceiptChainAndDigestVerified:true,normalRuntimeCommandsRemainClosed:true,rootRegistryUnchanged:true,sourceRegistered:false,normalRuntimeAccepted:false,productionActivation:false,realUseReady:false};await writeFile(directory+'/proof.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,...proof}));
 // eslint-disable-next-line preserve-caught-error -- Never emit raw SQL or connection details.
 }catch(error){const diagnostic=typeof error.message==='string'&&/^MIGRATION_[A-Z_]+$/.test(error.message)?error.message:null;console.log(JSON.stringify({directory,stage,diagnostic}));throw Error('PERIOD_CLOSING168_MIGRATION_CLI_REQUIRED',{cause:{stage,diagnostic}});}finally{await sandbox?.close();await cluster?.close();}
});
