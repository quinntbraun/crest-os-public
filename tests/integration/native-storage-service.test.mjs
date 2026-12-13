import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {startRealAuthService,authResult} from '../support/real-auth-service.mjs';
import {randomBytes,randomUUID} from 'node:crypto';
import {startNativeStorageService} from '../support/native-storage-service.mjs';
import {stageCurrentClosingExport173} from '../support/current-closing-export173-candidate.mjs';
import {assembleNativeExportStorage173} from '../../scripts/assemble-native-export-storage173.mjs';

test('official native Storage service boots against the isolated provider database',{timeout:180000},async()=>{
 let cluster,sandbox,auth,storage;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  await sandbox.apply(target,await sandbox.prefix(172));const candidate=await stageCurrentClosingExport173(sandbox);await sandbox.apply(target,candidate.directory);
  assert.equal((await admin.query("SELECT to_regprocedure('auth.jwt()') IS NOT NULL AS present")).rows[0].present,true);
  auth=await startRealAuthService(target);storage=await startNativeStorageService(target,auth.issuer,admin);
  const reply=await fetch(storage.origin+'/bucket',{method:'POST',headers:{authorization:'Bearer '+storage.adminToken,'content-type':'application/json'},body:JSON.stringify({id:'crest-os-private-exports',name:'crest-os-private-exports',public:false,file_size_limit:16777216,allowed_mime_types:['application/jose+json']})});
  const result=await reply.json(),privileges=(await admin.query("SELECT has_schema_privilege('service_role','storage','USAGE') AS schema_usage,has_table_privilege('service_role','storage.buckets','INSERT') AS bucket_insert,has_table_privilege('service_role','storage.buckets','SELECT') AS bucket_select")).rows[0];
  assert.equal(reply.status,200,JSON.stringify({code:typeof result.code==='string'&&/^[A-Za-z_]{1,80}$/.test(result.code)?result.code:'unknown',flags:Object.fromEntries(['jwt','signature','permission denied','row-level','role','bucket'].map(value=>[value,JSON.stringify(result).toLowerCase().includes(value)])),privileges}));
  const actual=(await admin.query("SELECT public,file_size_limit,allowed_mime_types FROM storage.buckets WHERE id='crest-os-private-exports'")).rows[0];assert.equal(actual.public,false);assert.equal(actual.file_size_limit,'16777216');assert.deepEqual(actual.allowed_mime_types,['application/jose+json']);
  const adapter=await assembleNativeExportStorage173(),policy=await readFile(new URL('../../'+adapter.proposal,import.meta.url),'utf8');
  await admin.query('BEGIN');try{
   await admin.query("GRANT EXECUTE ON FUNCTION crest_private.native_export_provider_claims() TO anon");
   await assert.rejects(admin.query(policy),{code:'42501'});
  }finally{await admin.query('ROLLBACK');}
  await admin.query('BEGIN');try{await admin.query(policy);await admin.query('COMMIT');}catch(error){await admin.query('ROLLBACK');throw error;}
  const role=(await admin.query("SELECT NOT(rolcanlogin OR rolsuper OR rolinherit OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication) AND NOT EXISTS(SELECT FROM pg_auth_members WHERE roleid=r.oid OR member=r.oid) AS closed FROM pg_roles r WHERE rolname='crest_native_export_owner'")).rows[0];assert.equal(role.closed,true);
  assert.equal((await admin.query("SELECT has_column_privilege('crest_native_export_owner','crest_private.app_sessions','token_hash','SELECT') AS allowed")).rows[0].allowed,false);
  assert.equal((await admin.query("SELECT has_column_privilege('crest_auth_reader','auth.mfa_factors','secret','SELECT') AS allowed")).rows[0].allowed,false);
  assert.equal((await admin.query("SELECT has_schema_privilege('crest_auth_reader','auth','USAGE') OR has_schema_privilege('crest_native_export_owner','auth','USAGE') AS allowed")).rows[0].allowed,false);
  await admin.query('SET ROLE crest_native_export_owner');
  await assert.rejects(admin.query('SELECT * FROM crest_private.export_part_intents LIMIT 0'),{code:'42501'});
  await admin.query('SELECT actor_id,lease_id,created_at,ciphertext_bytes FROM crest_private.export_part_intents LIMIT 0');await admin.query('RESET ROLE');
  const email='native-policy-'+randomUUID()+'@example.com',password=randomBytes(32).toString('hex');authResult(await auth.admin.admin.createUser({email,password,email_confirm:true}),'native_policy_user');const sdk=auth.sdk();await sdk.initialize();const signedIn=authResult(await sdk.signInWithPassword({email,password}),'native_policy_password');
  const denied=await fetch(storage.origin+'/object/crest-os-private-exports/exports/'+[randomUUID(),randomUUID(),randomUUID(),randomUUID()+'.jwe'].join('/'),{method:'POST',headers:{authorization:'Bearer '+signedIn.session.access_token,'content-type':'application/jose+json','x-upsert':'false'},body:Buffer.from('fictional unapproved upload')});
  const deniedText=JSON.stringify(await denied.json());console.log(JSON.stringify({component:'native-policy-denial',status:denied.status,permissionObject:deniedText.match(/permission denied for (?:schema|table|function|relation) [a-z_][a-z_0-9.]*/i)?.[0]??null,rowPolicy:deniedText.toLowerCase().includes('row-level')}));assert.notEqual(denied.status,200);
 }finally{try{await storage?.close();await auth?.close();}finally{try{await sandbox?.close();}finally{await cluster?.close();}}}
});
