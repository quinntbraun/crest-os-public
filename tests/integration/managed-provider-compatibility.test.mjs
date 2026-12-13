import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {test} from 'node:test';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {checkBoundProviderReader} from '../support/managed-provider-session-checks.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const root=new URL('../../',import.meta.url);
const plan=JSON.parse(await readFile(new URL('planning/MANAGED_PROVIDER_COMPATIBILITY_CANDIDATE.json',root),'utf8'));
const frozen=await readFile(new URL('tests/support/registered167-migration-checksums.json',root));
const proposal=await readFile(new URL(plan.candidateFile,root));
assert.equal(hash(frozen),plan.priorRegistrySha256);
assert.equal(hash(proposal),plan.candidateSha256);
assert.equal(JSON.parse(frozen).migrations.length,167);

async function state(client){
 return {
  history:(await client.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows,
  routines:(await client.query("SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS args,r.rolname,pg_get_functiondef(p.oid) AS definition,p.proacl FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY 1,2,3")).rows,
  namespaces:(await client.query("SELECT n.nspname,r.rolname,coalesce((SELECT jsonb_agg(jsonb_build_object('grantee',CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,'grantor',a.grantor::regrole::text,'privilege',a.privilege_type,'grantable',a.is_grantable) ORDER BY a.grantee::regrole::text,a.grantor::regrole::text,a.privilege_type) FROM aclexplode(n.nspacl) a),'[]'::jsonb) AS grants FROM pg_namespace n JOIN pg_roles r ON r.oid=n.nspowner WHERE n.nspname IN('auth','crest','crest_private','crest_commands') ORDER BY 1")).rows,
  reader:(await client.query("SELECT rolcanlogin,rolinherit,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,rolconfig,has_schema_privilege(oid,'auth','USAGE') AS auth_usage,has_schema_privilege(oid,'crest_commands','CREATE') AS command_create FROM pg_roles WHERE rolname='crest_auth_reader'")).rows,
  memberships:(await client.query("SELECT roleid::regrole::text,member::regrole::text,admin_option,inherit_option,set_option FROM pg_auth_members WHERE roleid::regrole::text LIKE 'crest\\_%' ESCAPE '\\' OR member::regrole::text LIKE 'crest\\_%' ESCAPE '\\' ORDER BY 1,2")).rows
 };
}

async function fixture(body){
 const sandbox=await migrationSandbox();
 try{
  const url=await sandbox.database(),client=await sandbox.connect(url);
  await sandbox.apply(url,await sandbox.prefix(0),true);
  await installProviderSchema(client,url);
  const workspace=await sandbox.prefix(167);
  // Preserve the exact frozen registry bytes, independently of later registration.
  await writeFile(join(workspace,'supabase/migration-checksums.json'),frozen);
  await sandbox.apply(url,workspace);
  assert.equal((await state(client)).history.length,167);
  const append=async(suffix='')=>{
   const bytes=Buffer.concat([proposal,Buffer.from(suffix)]),registry=JSON.parse(frozen);
   registry.migrations.push({version:plan.migrationVersion,file:plan.migrationFile,sha256:hash(bytes)});
   const encoded=JSON.stringify(registry,null,2)+'\n';
   if(!suffix)assert.equal(hash(encoded),plan.predictedRegistrySha256);
   await writeFile(join(workspace,'supabase/migrations',plan.migrationFile),bytes);
   await writeFile(join(workspace,'supabase/migration-checksums.json'),encoded);
  };
  await body({client,url,append,apply:()=>sandbox.apply(url,workspace)});
 }finally{await sandbox.close();}
}

test('managed compatibility preserves registered history and enforces live provider-session access',{timeout:240000},()=>fixture(async({client,url,append,apply})=>{
 const before=await state(client);assert.equal(before.routines.length,1930);
 await append();await apply();const after=await state(client);
 assert.equal(after.history.length,168);assert.deepEqual(after.history.slice(0,167),before.history);
 assert.equal(after.routines.length,1931);
 assert.equal(before.reader[0].auth_usage,true);
 assert.deepEqual(after.reader,[{...before.reader[0],auth_usage:false}]);
 assert.deepEqual(after.namespaces,before.namespaces.map(n=>({...n,grants:n.nspname==='auth'?n.grants.filter(g=>!(g.grantee==='crest_auth_reader'&&g.privilege==='USAGE')):n.grants})));
 assert.deepEqual(after.memberships,before.memberships);
 assert.equal(after.reader[0].auth_usage,false);assert.equal(after.reader[0].command_create,false);
 const changed=before.routines.filter(prior=>!after.routines.some(next=>JSON.stringify(prior)===JSON.stringify(next)));
 assert.deepEqual(changed.map(r=>r.proname).sort(),['dropoff_policy_projection','follow_up_snapshot','provider_session_is_live']);
 for(const prior of changed){
  const next=after.routines.find(r=>r.nspname===prior.nspname&&r.proname===prior.proname&&r.args===prior.args);
  assert(next);
  if(prior.proname!=='provider_session_is_live'){
   assert.equal(next.definition,prior.definition);assert.equal(next.rolname,'crest_schema_owner');
   assert.deepEqual(next.proacl,JSON.parse(JSON.stringify(prior.proacl).replaceAll('supabase_admin','crest_schema_owner')));
  }else{assert.equal(next.rolname,'crest_auth_reader');assert.deepEqual(next.proacl,prior.proacl);}
 }
 await apply();assert.deepEqual(await state(client),after,'accepted retry is a no-op');
 const checks=await checkBoundProviderReader(client,url);
 assert.equal(checks.readerAuthNamespaceUsage,false);
 for(const [key,value] of Object.entries(checks))if(key!=='readerAuthNamespaceUsage')assert.equal(value,true,key);
 assert.deepEqual(await state(client),after,'provider checks restore all owned fixtures and permissions');
}));

test('managed compatibility refuses changed source and leaves history and permissions untouched',{timeout:240000},()=>fixture(async({client,append,apply})=>{
 await client.query('ALTER FUNCTION crest_commands.provider_session_is_live(uuid,uuid) STABLE');
 const before=await state(client);await append();
 await assert.rejects(apply(),{message:'MIGRATION_CLI_FAILED_REVIEW_REQUIRED'});
 assert.deepEqual(await state(client),before);
 await assert.rejects(apply(),{message:'MIGRATION_PENDING_REVIEW_REQUIRED'});
 assert.deepEqual(await state(client),before);
}));

test('a late migration failure rolls back utility ownership, reader grants, helper and CLI history',{timeout:240000},()=>fixture(async({client,append,apply})=>{
 const before=await state(client);
 await append("\nDO $late_failure$ BEGIN RAISE EXCEPTION 'SYNTHETIC_MANAGED_COMPATIBILITY_LATE_FAILURE'; END $late_failure$;\n");
 await assert.rejects(apply(),{message:'MIGRATION_CLI_FAILED_REVIEW_REQUIRED'});
 assert.deepEqual(await state(client),before);
 await assert.rejects(apply(),{message:'MIGRATION_PENDING_REVIEW_REQUIRED'});
 assert.deepEqual(await state(client),before);
}));
