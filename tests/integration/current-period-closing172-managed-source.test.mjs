import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageCurrentPeriodClosing172} from '../support/current-period-closing172-candidate.mjs';
import {exerciseMinimalCleanClose168} from '../support/period-close-clean168.mjs';
import {captureManagedProviderInstanceSources} from '../../src/tooling/managed-provider-instance-source.ts';
import {currentPeriodClosing172RecoveryCatalog as profile} from '../../src/tooling/current-period-closing172-catalog.ts';

test('registered172 captures all243 sources and financial protections through the actual restricted backup login',{timeout:240000},async t=>{
 let cluster,sandbox,admin,login;const readers=[];
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database();admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(171));
  const staged=await stageCurrentPeriodClosing172(sandbox);await sandbox.apply(target,staged.directory);
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const fixtureSignature='crest_commands.post_fictional_mixed_owner_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb,jsonb)';
  assert.equal((await admin.query("SELECT has_function_privilege('crest_finance_preview',$1,'EXECUTE') AS allowed",[fixtureSignature])).rows[0].allowed,false);
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")).rows[0].month;
  const workflow=await exerciseMinimalCleanClose168({sandbox,target,admin,web,finance,month,postedActivity:true});
  assert.equal(workflow.nonzeroPostedActivityCloseProven,true);assert.equal(workflow.reopenRelockProven,true);
  // The retained posted-activity fixture grants this historical command temporarily.
  // Restore its original ACL before testing the candidate's exact catalog.
  await admin.query('REVOKE EXECUTE ON FUNCTION '+fixtureSignature+' FROM crest_finance_preview');
  assert.equal((await admin.query("SELECT has_function_privilege('crest_finance_preview',$1,'EXECUTE') AS allowed",[fixtureSignature])).rows[0].allowed,false);
  const businessId=(await admin.query('SELECT id FROM crest.businesses ORDER BY id LIMIT 1')).rows[0].id;
  login='candidate172_reader_'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');
  await admin.query(`CREATE ROLE "${login}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);
  await admin.query(`GRANT crest_backup_reader TO "${login}" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE`);
  async function reader(){const url=new URL(target);url.username=login;url.password=password;const client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',statement_timeout:30000});await client.connect();readers.push(client);return client;}
  const restricted=await reader();await assert.rejects(restricted.query('UPDATE crest.customers SET id=id WHERE false'),{code:'42501'});await assert.rejects(restricted.query('SET ROLE pg_read_all_data'),{code:'42501'});
  async function collect(migrations=staged.history,mode='registered'){
   return captureManagedProviderInstanceSources({client:await reader(),businessId,migrations},AbortSignal.timeout(120000),172,mode);
  }
  const result=await collect().catch(error=>{t.diagnostic(JSON.stringify({stage:error.stage,checkStage:error.checkStage,observedCatalog:error.observedCatalog}));throw error;}),data=result.forRecoveryTools();
  assert.equal(data.sourceSchemaVersion,172);assert.equal(data.sources.length,243);assert.equal(data.sources.find(row=>row.source==='crest.accounting_period_closes').rows.length,2);
  assert(data.references.some(row=>row.source==='crest.accounting_period_closes'&&row.verification==='snapshot_no_orphans'));
  assert.equal(data.routines.sha256,profile.routineSha256);assert.equal(data.schema.sha256,profile.schemaSha256);assert(data.financial&&data.database&&data.originals);
  assert.equal(data.registered,true);assert.equal(data.normalRecoveryAdmission,true);assert.equal(data.completeBackup,false);
  const registered=(await collect(staged.history,'registered')).forRecoveryTools();assert.equal(registered.registered,true);assert.equal(registered.sources.length,243);
  const candidate=(await collect(staged.history,'candidate')).forRecoveryTools();
  assert.equal(candidate.registered,false);assert.equal(candidate.normalRecoveryAdmission,false);assert.equal(candidate.sources.length,243);
  assert.equal(candidate.routines.sha256,profile.routineSha256);assert.equal(candidate.schema.sha256,profile.schemaSha256);
  const altered=staged.history.map(row=>({...row}));altered[0].name='changed';
  for(const rows of [altered,[...staged.history,{version:'20270528185600',name:'unknown'}],staged.history.slice(0,171)])await assert.rejects(collect(rows),{message:'MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED'});
  const directory='.local/current172-managed-source-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify({sourceSchemaVersion:172,sourceCount:243,restrictedReaderVerified:true,financialOriginalDatabaseChecksPassed:true,postedClosesRetained:2,changedAndUnknownVersionsRefused:true,registered:true,normalRecoveryAdmission:true,completeBackup:false,productionActivation:false},null,2)+'\n');console.log(JSON.stringify({directory}));
 }finally{for(const client of readers)await client.end().catch(()=>{});if(login)await admin.query('DROP ROLE "'+login+'"');await sandbox?.close();await cluster?.close();}
});
