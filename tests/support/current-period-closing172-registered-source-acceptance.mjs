import {stageCurrentClosingExport173} from './current-closing-export173-candidate.mjs';
import {currentClosingExport173RecoveryCatalog} from '../../src/tooling/current-closing-export173-catalog.ts';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import {recoveryCluster,postgresTool} from './recovery-drill.mjs';
import {migrationSandbox} from './migration-sandbox.mjs';
import {stageCurrentPeriodClosing172} from './current-period-closing172-candidate.mjs';
import {installProviderSchema} from './provider-schema.mjs';
import {createConfirmedBookingFixture} from './confirmed-booking-fixture.mjs';
import {captureInstanceSources172 as captureRegistered172,formatInstanceSourceExport172 as formatRegistered172,captureCandidateInstanceSources173,formatCandidateInstanceSourceExport173,captureInstanceSources173,formatInstanceSourceExport173,formatInstanceSourceExport170} from '../../src/tooling/operator-source-export.ts';
import {currentPeriodClosing172RecoveryCatalog as registered172Profile} from '../../src/tooling/current-period-closing172-catalog.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';

const quote=value=>'"'+value.replaceAll('"','""')+'"';
export async function verifyRegistered172SourceAcceptance(t,{candidate173=false,current173=false}={}){
 assert.equal(typeof candidate173,'boolean');assert.equal(typeof current173,'boolean');const selected173=candidate173||current173,version=selected173?173:172,profile=selected173?currentClosingExport173RecoveryCatalog:registered172Profile,captureInstanceSources172=candidate173?captureCandidateInstanceSources173:current173?captureInstanceSources173:captureRegistered172,formatInstanceSourceExport172=candidate173?formatCandidateInstanceSourceExport173:current173?formatInstanceSourceExport173:formatRegistered172;
 let cluster,sandbox,admin,login;const readers=[];
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database();admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(selected173?172:171));const staged=await (selected173?stageCurrentClosingExport173:stageCurrentPeriodClosing172)(sandbox);await sandbox.apply(target,staged.directory);
  const web=await sandbox.connect(target);await web.query('SET ROLE crest_web');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const owner=await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  const migrations=staged.history;
  assert.equal(migrations.length,version);
  login='closing172_backup_'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');
  await admin.query(`CREATE ROLE "${login}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);
  await admin.query(`GRANT crest_backup_reader TO "${login}" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE`);
  async function reader(){const url=new URL(target);url.username=login;url.password=password;const client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',statement_timeout:30000});await client.connect();readers.push(client);const query=client.query.bind(client);client.query=async(...args)=>{const result=await query(...args);if(result.rows?.[0]?.allowed===false)t.diagnostic('restricted reader predicate refused: '+(String(args[0]).includes('current_user=')?'role':'privileges'));return result;};return client;}
  await t.test('backup identity cannot mutate records or acquire the broad predefined role',async()=>{
   const client=await reader();await assert.rejects(client.query('UPDATE crest.customers SET id=id WHERE false'),{code:'42501'});await assert.rejects(client.query('SET ROLE pg_read_all_data'),{code:'42501'});
  });
  let capture;
  await t.test('normal collector binds full source history, financial controls, originals and catalogs',async()=>{
   capture=await captureInstanceSources172({client:await reader(),leaseBusinessId:owner.business,migrations},AbortSignal.timeout(120000)).catch(error=>{t.diagnostic(JSON.stringify({stage:error.stage,checkStage:error.checkStage,observedCatalog:error.observedCatalog}));throw error;});
   const data=capture.forRecoveryTools(),privateData=capture.forManagedProviderRecoveryTools();
   assert.equal(data.sourceSchemaVersion,version);assert.equal(data.sources.length,243);assert(data.sources.some(row=>row.source==='crest.accounting_period_closes'));
   assert(data.sources.find(row=>row.source==='crest.customers').rows.some(row=>row.id===owner.customer));
   assert(data.foreignKeys.some(row=>row.source==='crest.accounting_period_closes'&&row.verification==='snapshot_no_orphans'));
   assert.equal(privateData.routines.sha256,profile.routineSha256);assert.equal(privateData.schema.sha256,profile.schemaSha256);
   assert(privateData.financial&&privateData.originals&&privateData.database);assert.equal(privateData.normalRecoveryAdmission,!candidate173);assert.equal(privateData.completeBackup,false);
  });
  await t.test('all CSV values and neutral reimport preserve every captured row without application authority',async()=>{
   assert(capture);const data=capture.forRecoveryTools(),files=formatInstanceSourceExport172(capture),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString()),escapes=JSON.parse(Buffer.from(files['instance_escape_map.json']).toString());
   assert.equal(Object.keys(files).length,247);assert.equal(manifest.sourceCount,243);assert.equal(manifest.sourceSchemaVersion,version);assert.equal(manifest.catalogRegistered,!candidate173);assert.equal(manifest.migrationRegistrySha256,profile.migrationRegistrySha256);
   const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(files['instance_reimport.sql']).toString());
   for(const source of data.sources){const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(files[name]).toString(),source.columns,escapes[name]??[]),source.rows);assert.deepEqual((await neutral.query('SELECT '+source.columns.map(quote).join(',')+' FROM crest_instance_source.'+quote(source.source.replace('.','_'))+' ORDER BY '+source.primaryKey.map(quote).join(','))).rows,source.rows);}
   assert.throws(()=>formatInstanceSourceExport172({forRecoveryTools:capture.forRecoveryTools}));assert.throws(()=>formatInstanceSourceExport170(capture));assert.equal(manifest.completeBackup,false);
  });
  await t.test('normal schema comparison survives actual pg_dump restoration without a held normalization override',async()=>{
   const source=await sandbox.connect(target);let before,dump;
   await withRecoveryBackupLease(source,owner.business,AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>{
    before={schema:await captureRecoverySchemaCatalog(snapshot,signal),routines:await captureRecoveryRoutineCatalog(snapshot,signal)};
    dump=await postgresTool('pg_dump',target,['--format=custom','--no-tablespaces','--snapshot',snapshot.id]);
   }));
   const destination=await sandbox.database();await postgresTool('pg_restore',destination,['--clean','--if-exists','--exit-on-error','--single-transaction'],dump);
   const restored=await sandbox.connect(destination);
   const after=(await withRecoveryBackupLease(restored,owner.business,AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>({schema:await captureRecoverySchemaCatalog(snapshot,signal),routines:await captureRecoveryRoutineCatalog(snapshot,signal)})))).value;
   assert.deepEqual(after,before);assert.equal(after.schema.sha256,profile.schemaSha256);assert.equal(after.schema.objectCount,selected173?20008:19998);
  });
  await t.test('changed predecessor and unknown successor identities remain refused',async()=>{
   const altered=migrations.map(row=>({...row}));altered[0].name='altered';
   for(const rows of [altered,[...migrations,{version:selected173?'20270528185700':'20270528185600',name:'unknown'}],migrations.slice(0,170)])await assert.rejects(captureInstanceSources172({client:await reader(),leaseBusinessId:owner.business,migrations:rows},AbortSignal.timeout(10000)),{message:'MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED'});
  });
 }finally{for(const client of readers)await client.end().catch(()=>{});if(login)await admin.query('DROP ROLE '+quote(login));await sandbox?.close();await cluster?.close();}
}
