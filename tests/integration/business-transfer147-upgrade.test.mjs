// Actual registered146 -> registered147 upgrade, populated synthetic business.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {seedPostedOpeningRecovery} from '../support/posted-opening-recovery-fixture.mjs';
import {seedPeriodClose146RecoveryCounts} from '../support/period-close146-recovery-counts.mjs';
import {command} from '../support/invoice-outstanding-fixture.mjs';
import pg from 'pg';
import {captureInstanceSources147,formatInstanceSourceExport147} from '../../src/tooling/operator-source-export.ts';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex'),quote=name=>'"'+name.replaceAll('"','""')+'"';
async function transaction(client,run){await client.query('BEGIN');try{const value=await run();await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}}
async function fingerprint(client,tables){
 return transaction(client,async()=>{await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');await client.query("SET LOCAL timezone='UTC'");const result=[];
  for(const table of tables){const rows=(await client.query('SELECT encode(sha256(convert_to(row_to_json(retained)::text,\'UTF8\')),\'hex\') AS hash FROM (SELECT '+table.columns.map(quote).join(',')+' FROM ONLY '+quote(table.schema)+'.'+quote(table.name)+') retained ORDER BY 1')).rows;result.push({table:table.schema+'.'+table.name,rows:rows.length,sha256:hash(rows.map(row=>row.hash).join('\n'))});}
  return result;
 });
}
test('registered147 preserves every existing synthetic146 row and enables normal private exports',async()=>{
 const directory='.local/business-transfer147-upgrade-'+randomUUID();await mkdir(directory,{recursive:false});let cluster,sandbox,backupLogin,stage='cluster';
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);stage='registered146';await sandbox.apply(target,await sandbox.prefix(146));
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id,owner=await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  await seedPostedOpeningRecovery({admin,web,finance,owner});await seedPeriodClose146RecoveryCounts({admin,finance,owner});
  const auth=()=>[...owner.auth(),owner.epoch],run=(name,args)=>transaction(finance,()=>command(finance,name,args)),accounts=(await admin.query('SELECT id,code FROM crest.accounts WHERE business_id=$1',[owner.business])).rows,account=code=>accounts.find(row=>row.code===code).id;
  const originChannel=(await admin.query('SELECT channel_id FROM crest.money_channel_versions WHERE business_id=$1 AND account_id=$2 AND version=1',[owner.business,account('1000')])).rows[0].channel_id,destinationChannel=randomUUID();
  await run('save_money_channel',[...auth(),randomUUID(),destinationChannel,'0',{identity:{accountId:account('1001'),kind:'bank',ownershipScope:'dedicated_business',providerNamespace:'synthetic-upgrade',maskedSuffix:'0147'},label:'Synthetic upgrade destination',effectiveFrom:'2026-06-01',ownershipEvidence:'Synthetic owned bank',openingState:'verified_zero',openingOn:'2026-06-01',openingCents:'0',openingEvidence:'Synthetic zero opening',active:true,reason:'Synthetic upgrade'}]);
  const fee=randomUUID();await run('save_finance_account',[...auth(),randomUUID(),1,fee,'0',{identity:{code:'5300',accountType:'expense',normalSide:'debit',controlKind:null,reportRole:'expense'},name:'Synthetic fees',active:true,reason:null}]);for(const[purpose,id]of[['transfer_transit',account('1060')],['fee',fee]])await run('approve_fixed_finance_mapping',[...auth(),randomUUID(),purpose,'0',id,'2026-06-01','Synthetic upgrade mapping']);
  const tables=(await admin.query("SELECT n.nspname AS schema,c.relname AS name,array_agg(a.attname::text ORDER BY a.attnum) AS columns FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE n.nspname IN('crest','crest_private','auth','storage') AND c.relkind IN('r','p') GROUP BY n.nspname,c.relname ORDER BY n.nspname,c.relname")).rows;
  stage='before';const before=await fingerprint(admin,tables);assert(before.length>=212);assert(before.some(row=>row.table==='crest.financial_events'&&row.rows>0));stage='upgrade';await sandbox.apply(target,await sandbox.prefix(147));assert.equal((await admin.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,147);stage='preservation';assert.deepEqual(await fingerprint(admin,tables),before);
  const evidence=id=>({namespace:'synthetic.upgrade',id,rawReference:'Synthetic settled movement '+id,confirmation:'Synthetic provider-confirmed settlement'}),body={transferId:randomUUID(),legId:randomUUID(),kind:'same_day',actualOn:'2026-06-01',originChannelId:originChannel,destinationChannelId:destinationChannel,originVersion:'1',destinationVersion:'1',grossCents:'5000',netCents:'4900',feeState:'confirmed',feeCents:'100',feeConfirmation:'Synthetic independently confirmed fee',feeExpectationCents:null,expectedRemainingCents:null,outflowEvidence:evidence('OUT'),inflowEvidence:evidence('IN'),settlementEvidence:{reference:'Synthetic upgrade settlement',sha256:hash('Synthetic upgrade settlement')},reason:'Synthetic new transfer after populated upgrade'};
  stage='new-command';assert.equal((await run('record_fictional_business_transfer',[...auth(),randomUUID(),body])).state,'committed');assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n,2);
  stage='historical147-capture';backupLogin='crest_upgrade_backup_0'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');await sandbox.admin.query('CREATE ROLE '+quote(backupLogin)+' LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await sandbox.admin.query('GRANT crest_backup_reader TO '+quote(backupLogin)+' WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=backupLogin;url.password=password;
  const client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();const registry=JSON.parse(await readFile(new URL('./registered147-migration-checksums.json',new URL('../support/',import.meta.url)),'utf8'));const capture=await captureInstanceSources147({client,leaseBusinessId:owner.business,migrations:registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},new AbortController().signal),files=formatInstanceSourceExport147(capture),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString());assert.equal(manifest.profile,'crest.private-instance-csv147.v1');assert.equal(manifest.catalogRegistered,true);assert.equal(capture.forRecoveryTools().sources.length,214);assert.equal(Object.keys(files).length,218);
  await writeFile(directory+'/result.json',JSON.stringify({state:'passed',registeredSourceUpgrade:true,previousSchema:146,newSchema:147,allPriorTables:before.length,allPriorRows:before.reduce((sum,row)=>sum+row.rows,0),allPriorColumnValuesPreserved:true,postedOpeningAndCountsPreserved:true,newTransferCommitted:true,historical147PrivateCaptureVerified:true,privateSources:214,privateFiles:218,installed:false,productionActivation:false},null,2)+'\n');
 }catch(error){await writeFile(directory+'/result.json',JSON.stringify({state:'failed',stage,code:error.code??null,name:error.name??null,operator:error.operator??null,frames:typeof error.stack==='string'?error.stack.split('\n').filter(line=>line.trimStart().startsWith('at ')).slice(0,6):[],boundary:typeof error.message==='string'&&/^[A-Z][A-Z0-9_]+$/.test(error.message)?error.message:null},null,2)+'\n');
  // Raw database/command errors can contain credentials or source rows.
  // eslint-disable-next-line preserve-caught-error
  throw Error('BUSINESS_TRANSFER_REGISTERED_UPGRADE_FAILED_'+stage);
 }finally{if(backupLogin)await sandbox?.admin.query('DROP ROLE '+quote(backupLogin));await sandbox?.close();await cluster?.close();}
});
