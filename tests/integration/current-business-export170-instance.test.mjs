import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,randomBytes} from 'node:crypto';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {stageCurrentBusinessExport170} from '../support/current-business-export170-candidate.mjs';
import {captureCandidateInstanceSources170,captureInstanceSources169,formatCandidateInstanceSourceExport170,formatInstanceSourceExport169} from '../../src/tooling/operator-source-export.ts';
import {currentBusinessExport170RecoveryCatalog as profile} from '../../src/tooling/current-business-export170-catalog.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {businessProjectionFromInstance170} from '../support/instance170-business-projection.mjs';
import {verifyOwnerWorkspace167Source} from '../../src/bookkeeping/owner-workspace167-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';

const quote=s=>'"'+s.replaceAll('"','""')+'"';
test('held170 captures and portably reconstructs every registered source through its restricted reader',{timeout:180000},async t=>{
 let cluster,sandbox,admin,login,owned=false;const readers=[];
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database();admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(169));
  const web=await sandbox.connect(target);await web.query('SET ROLE crest_web');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const owner=await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  const staged=await stageCurrentBusinessExport170(sandbox);
  login='held170_backup_'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');
  await admin.query('CREATE ROLE '+quote(login)+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+password+"'");owned=true;
  await admin.query('GRANT crest_backup_reader TO '+quote(login)+' WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  async function reader(){const url=new URL(target);url.username=login;url.password=password;const c=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',statement_timeout:30000});await c.connect();readers.push(c);return c;}
  await t.test('the unchanged predecessor captures this populated fixture before the upgrade',async()=>{
   await captureInstanceSources169({client:await reader(),leaseBusinessId:owner.business,migrations:staged.migrationIdentity.slice(0,169)},AbortSignal.timeout(90000)).catch(error=>{t.diagnostic(JSON.stringify({baseline169Stage:error.stage,checkStage:error.checkStage}));throw error;});
  });
  await sandbox.apply(target,staged.directory);
  await t.test('preflight preserves write, role and exact-history denials',async()=>{
   const c=await reader();await verifyRecoveryBackupReader(c,staged.migrationIdentity);
   await assert.rejects(c.query('CREATE TABLE public.held170_forbidden(id integer)'),{code:'42501'});
   await assert.rejects(c.query('UPDATE auth.users SET updated_at=updated_at WHERE false'),{code:'42501'});
   await assert.rejects(c.query('SET ROLE pg_read_all_data'),{code:'42501'});
   await assert.rejects(verifyRecoveryBackupReader(c,staged.migrationIdentity.slice(0,169)),{name:'RecoveryBackupReaderError'});
  });
  let capture;
  await t.test('one snapshot binds all242 sources, financial controls, originals and catalog identity',async()=>{
   capture=await captureCandidateInstanceSources170({client:await reader(),leaseBusinessId:owner.business,migrations:staged.migrationIdentity},AbortSignal.timeout(90000)).catch(error=>{t.diagnostic(JSON.stringify({stage:error.stage,checkStage:error.checkStage,observedCatalog:error.observedCatalog}));throw error;});
   const data=capture.forRecoveryTools(),privateData=capture.forManagedProviderRecoveryTools();
   assert.equal(data.sourceSchemaVersion,170);assert.equal(data.sources.length,242);
   assert(data.sources.some(s=>s.source==='crest.customers'&&s.rows.some(row=>row.id===owner.customer)));
   assert.equal(privateData.routines.sha256,profile.routineSha256);assert.equal(privateData.schema.sha256,profile.schemaSha256);
   assert(privateData.financial);assert(privateData.database);assert(privateData.originals);
   assert.equal(privateData.normalRecoveryAdmission,false);assert.equal(privateData.completeBackup,false);
  });
  await t.test('every CSV round-trips and neutral SQL reconstructs every source without application authority',async()=>{
   assert(capture);const data=capture.forRecoveryTools(),files=formatCandidateInstanceSourceExport170(capture),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString());
   assert.equal(Object.keys(files).length,246);assert.equal(manifest.sourceSchemaVersion,170);assert.equal(manifest.sourceCount,242);
   assert.equal(manifest.catalogRegistered,false);assert.equal(manifest.candidateMigrationSha256,profile.migrationSha256);assert.equal(manifest.migrationRegistrySha256,profile.migrationRegistrySha256);
   const escapes=JSON.parse(Buffer.from(files['instance_escape_map.json']).toString());
   for(const source of data.sources){const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(files[name]).toString(),source.columns,escapes[name]??[]),source.rows);}
   const neutral=await sandbox.connect(await sandbox.database()),sql=Buffer.from(files['instance_reimport.sql']).toString();await neutral.query(sql);
   for(const source of data.sources){const rows=(await neutral.query('SELECT '+source.columns.map(quote).join(',')+' FROM crest_instance_source.'+quote(source.source.replace('.','_'))+' ORDER BY '+source.primaryKey.map(quote).join(','))).rows;assert.deepEqual(rows,source.rows);}
   await assert.rejects(neutral.query(sql),{code:'42P06'});await neutral.query('ROLLBACK');
   assert.equal((await neutral.query("SELECT count(*)::int AS n FROM pg_namespace WHERE nspname IN('crest','crest_private','crest_commands')")).rows[0].n,0);
   assert.throws(()=>formatCandidateInstanceSourceExport170({forRecoveryTools:capture.forRecoveryTools}));assert.throws(()=>formatInstanceSourceExport169(capture));
   assert.equal(manifest.completePortableExport,false);assert.equal(manifest.completeBackup,false);
  });
  await t.test('empty evidence history verifies but an orphan order entry still refuses',()=>{
   const projection=businessProjectionFromInstance170(capture.forRecoveryTools(),owner.business);verifyOwnerWorkspace167Source(projection);
   const entries=projection.sources.find(row=>row.source==='crest.owner_external_evidence_order_entries');assert.equal(entries.rows.length,0);
   const orphan={business_id:owner.business,revision_id:randomUUID(),ordinal:'1',previous_sha256:'a'.repeat(64),revision_sha256:'b'.repeat(64),entry_sha256:'c'.repeat(64)};
   const broken={...projection,recordCount:projection.recordCount+1,sources:projection.sources.map(row=>row===entries?{...row,rows:[orphan]}:row)};
   assert.throws(()=>verifyOwnerWorkspace167Source(broken),{message:'ORDERED_CUSTODY_SOURCE_REQUIRED'});
  });
  await t.test('altered predecessor, future identity and non-test composition refuse',async()=>{
   const altered=staged.migrationIdentity.map(row=>({...row}));altered[0].name='altered';
   for(const migrations of [altered,[...staged.migrationIdentity,{version:'20270528185400',name:'unknown'}]])await assert.rejects(captureCandidateInstanceSources170({client:await reader(),leaseBusinessId:owner.business,migrations},AbortSignal.timeout(10000)),{message:'MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED'});
   const environment=process.env.CREST_ENV;try{process.env.CREST_ENV='production';await assert.rejects(captureCandidateInstanceSources170({client:await reader(),leaseBusinessId:owner.business,migrations:staged.migrationIdentity},AbortSignal.timeout(10000)),{message:'MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED'});}finally{process.env.CREST_ENV=environment;}
  });
 }finally{for(const c of readers)await c.end().catch(()=>{});if(owned)await admin.query('DROP ROLE '+quote(login));await sandbox?.close();await cluster?.close();}
});
