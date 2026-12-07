import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomBytes} from 'node:crypto';
import {mkdir,readFile,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import pg from 'pg';
import {recoveryCluster,privateWorkspace,keyPair,backupDatabase,restoreDatabase,backupCurrentBusinessExport170CandidateDatabase,restoreCurrentBusinessExport170CandidateDatabase} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {stageCurrentBusinessExport170} from '../support/current-business-export170-candidate.mjs';
import {captureCandidateInstanceSources170} from '../../src/tooling/operator-source-export.ts';

const quote=s=>'"'+s.replaceAll('"','""')+'"';
test('held170 encrypted database restores independently with exact sources, Auth and closed roles',{timeout:240000},async t=>{
 let sourceCluster,targetCluster,sandbox,source,restored;const clients=[],logins=[];
 try{
  sourceCluster=await recoveryCluster();targetCluster=await recoveryCluster();sandbox=await migrationSandbox(sourceCluster.testDatabaseUrl);
  const sourceUrl=await sandbox.database();source=await sandbox.connect(sourceUrl);
  await sandbox.apply(sourceUrl,await sandbox.prefix(0),true);await installProviderSchema(source,sourceUrl);await sandbox.apply(sourceUrl,await sandbox.prefix(169));
  const web=await sandbox.connect(sourceUrl);await web.query('SET ROLE crest_web');const bootstrap=(await source.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const owner=await createConfirmedBookingFixture({client:source,web,bootstrap})();
  const staged=await stageCurrentBusinessExport170(sandbox);
  const directory=await privateWorkspace(),artifacts=join(directory,'encrypted');await mkdir(artifacts);const key=await keyPair(directory);
  async function connect(url){const c=new pg.Client({connectionString:url,statement_timeout:30000});await c.connect();clients.push(c);return c;}
  async function capture(admin,url){
   const login='held170_restore_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
   await admin.query('CREATE ROLE '+quote(login)+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+password+"'");logins.push({admin,login});
   await admin.query('GRANT crest_backup_reader TO '+quote(login)+' WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
   const u=new URL(url);u.username=login;u.password=password;const c=new pg.Client({connectionString:u.toString(),options:'-c role=crest_backup_reader',statement_timeout:30000});await c.connect();clients.push(c);
   return captureCandidateInstanceSources170({client:c,leaseBusinessId:owner.business,migrations:staged.migrationIdentity},AbortSignal.timeout(90000));
  }
  await t.test('the current registered default refuses the predecessor169 snapshot',async()=>{await assert.rejects(backupDatabase(source,sourceUrl,artifacts,key.recipient));});
  await sandbox.apply(sourceUrl,staged.directory);
  const original=await capture(source,sourceUrl);
  const backup=await backupCurrentBusinessExport170CandidateDatabase(source,sourceUrl,artifacts,key.recipient);
  assert.equal(backup.manifest.schemaVersion,170);assert.equal(backup.manifest.completeBackup,false);
  assert(backup.manifest.rows.some(row=>row.schema==='auth'&&row.name==='users'&&row.rows>0));
  assert(backup.manifest.rows.some(row=>row.schema==='supabase_migrations'&&row.rows===170));
  const targetUrl=await targetCluster.database();
  await t.test('wrong keys and altered ciphertext refuse before executing restore SQL',async()=>{
   const wrong=await keyPair(directory);await assert.rejects(restoreCurrentBusinessExport170CandidateDatabase(artifacts,wrong.path,targetUrl));
   const damaged=join(directory,'tampered');await cp(artifacts,damaged,{recursive:true});const bytes=await readFile(join(damaged,'database.age'));bytes[bytes.length-1]^=1;await writeFile(join(damaged,'database.age'),bytes);
   await assert.rejects(restoreCurrentBusinessExport170CandidateDatabase(damaged,key.path,targetUrl),{message:'SYNTHETIC_RECOVERY_RESTORE_FAILED:authenticated_dump'});
   const check=await connect(targetUrl);assert.equal((await check.query("SELECT count(*)::int AS n FROM pg_namespace WHERE nspname IN('crest','crest_private','crest_commands','auth')")).rows[0].n,0);
  });
  await t.test('normal registered recovery cannot admit a held-only archive',async()=>{await assert.rejects(restoreDatabase(artifacts,key.path,targetUrl),{message:'SYNTHETIC_RECOVERY_RESTORE_FAILED:manifest'});});
  const receipt=await restoreCurrentBusinessExport170CandidateDatabase(artifacts,key.path,targetUrl);restored=await connect(targetUrl);
  await t.test('all database rows, history, schema grants and financial/source checks match',async()=>{
   assert.deepEqual(receipt.rows,backup.manifest.rows);const after=await capture(restored,targetUrl);
   assert.deepEqual(after.forRecoveryTools().sources,original.forRecoveryTools().sources);
   assert.equal(after.forManagedProviderRecoveryTools().routines.sha256,original.forManagedProviderRecoveryTools().routines.sha256);
   assert.equal(after.forManagedProviderRecoveryTools().schema.sha256,original.forManagedProviderRecoveryTools().schema.sha256);
   assert.equal(after.forManagedProviderRecoveryTools().normalRecoveryAdmission,false);
   assert.equal((await restored.query("SELECT count(*)::int AS n FROM pg_roles WHERE rolname ~ '^crest_[a-z_]+$' AND rolcanlogin")).rows[0].n,0);
   assert.equal((await restored.query('SELECT count(*)::int AS n FROM crest.customers WHERE id=$1',[owner.customer])).rows[0].n,1);
  });
  await t.test('an occupied restore destination refuses instead of overwriting',async()=>{await assert.rejects(restoreCurrentBusinessExport170CandidateDatabase(artifacts,key.path,targetUrl),{message:'SYNTHETIC_RECOVERY_RESTORE_FAILED:empty_destination'});});
  t.diagnostic(JSON.stringify({sourceSchemaVersion:170,independentClusters:true,encrypted:true,registered:false,completeBackup:false,productionTouched:false}));
 }finally{
  for(const c of clients)await c.end().catch(()=>{});for(const {admin,login} of logins)await admin.query('DROP ROLE '+quote(login)).catch(()=>{});
  await sandbox?.close();await targetCluster?.close();await sourceCluster?.close();
 }
});
