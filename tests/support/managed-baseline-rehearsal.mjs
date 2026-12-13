import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {execFileSync,execFile} from 'node:child_process';
import pg from 'pg';
import {isDeepStrictEqual} from 'node:util';
export async function rehearseManagedProviderBaseline(){
assert.equal(process.env.CREST_ENV,'test');
const {recoveryCluster,postgresTool,hash}=await import('./recovery-drill.mjs');
const {applyTestMigrations}=await import('../../src/tooling/migration-coordinator.ts');
const {withRecoveryBackupLease}=await import('../../src/tooling/recovery-backup-lease.ts');
const {captureRecoveryRoutineCatalog}=await import('../../src/tooling/recovery-routine-catalog.ts');
const {captureRecoverySchemaCatalog}=await import('../../src/tooling/recovery-schema-catalog.ts');
const {ownerWorkspace167SourceProfile}=await import('../../src/tooling/owner-workspace167-catalog.ts');
const {installProviderSchema}=await import('./provider-schema.mjs');
const {checkBoundProviderReader}=await import('./managed-provider-session-checks.mjs');
// This rehearsal always restores the complete exact compatibility candidate.
// It has no hosted target, production mode or alternate schema option.
const candidate=true,full=true;
const plan=JSON.parse(await readFile('planning/MANAGED_PROVIDER_COMPATIBILITY_CANDIDATE.json','utf8'));
assert.equal(hash(await readFile('tests/support/registered167-migration-checksums.json')),plan.priorRegistrySha256);
assert.equal(hash(await readFile(plan.candidateFile)),plan.candidateSha256);
let sourceCluster,targetCluster,source,target,managed,phase='prepare',restoreDiagnostic=null,currentDirectory,providerDefaultAclEntriesOmitted=0,installerPrivileges=null,catalogDifference=null,sourceProviderProof,targetProviderProof;
const restore=async(url,input,historyOnly=false,aclOnly=false)=>{
 const parsed=new URL(url),pins=JSON.parse(await readFile('release/toolchain.json','utf8'));
 let listMount=[],listArgs=[];
 if(!historyOnly){
  const listing=await new Promise((ok,no)=>{const p=execFile('docker',['run','--pull=never','--rm','--interactive',pins.testDatabaseImage,'pg_restore','--list'],{encoding:'utf8',timeout:30000,maxBuffer:4194304,windowsHide:true},(error,out)=>error?no(Error('ARCHIVE_LIST_REQUIRED')):ok(out));p.stdin.on('error',()=>{});p.stdin.end(input);});
  const lines=listing.split('\n'),kept=lines.filter(line=>!(/\bDEFAULT ACL\b/.test(line)&&/\bsupabase_auth_admin\s*$/.test(line))&&!(full&&/\bSCHEMA - (crest|crest_private|crest_commands) /.test(line)));
  providerDefaultAclEntriesOmitted=lines.length-kept.length;
  const selected=aclOnly?kept.filter(line=>line.startsWith(';')||/\b(?:DEFAULT ACL|ACL)\b/.test(line)):kept;
  if(providerDefaultAclEntriesOmitted||aclOnly){const path=join(currentDirectory,aclOnly?'application-acl-list.txt':'application-restore-list.txt');await writeFile(path,selected.join('\n'),{flag:'wx',mode:0o600});listMount=['--mount','type=bind,source='+path+',target=/restore-list.txt,readonly'];listArgs=['--use-list=/restore-list.txt'];}
 }
 await new Promise((ok,no)=>{
  const child=execFile('docker',['run','--pull=never','--rm','--interactive',...(process.platform==='win32'?[]:['--network','host']),...listMount,'--env','PGPASSWORD',pins.testDatabaseImage,'pg_restore','--host',process.platform==='win32'?'host.docker.internal':parsed.hostname,'--port',parsed.port,'--username',decodeURIComponent(parsed.username),'--no-password','--exit-on-error','--single-transaction',...listArgs,...(historyOnly?['--no-owner','--no-privileges']:!aclOnly?['--no-privileges']:[]),'--dbname',parsed.pathname.slice(1)],{env:{...process.env,PGPASSWORD:decodeURIComponent(parsed.password)},timeout:120000,maxBuffer:1048576,encoding:'utf8',windowsHide:true},(error,stdout,stderr)=>{
   if(error){restoreDiagnostic={cannotSetRole:/must be able to SET ROLE|permission denied to set role/.test(stderr),mustBeOwner:/must be owner/.test(stderr),permissionDenied:/permission denied/.test(stderr),permissionDeniedSchema:stderr.match(/permission denied for schema (auth|public|extensions|crest|crest_private|crest_commands)\b/)?.[1]??null,publicObject:stderr.match(/Command was: (?:CREATE(?: OR REPLACE)?|ALTER) (?:FUNCTION|TABLE|TYPE|SCHEMA|SEQUENCE) (crest(?:_commands|_private)?\.[a-z_]+)/)?.[1]??null,providerDefaultPrivilegeRefusal:/permission denied to change default privileges|must be member of role/.test(stderr),schemaAlreadyExists:/schema.*already exists/.test(stderr),missingRole:/role .*does not exist/.test(stderr),archiveInvalid:/does not appear to be a valid archive/.test(stderr),toolExitCode:typeof error.code==='number'?error.code:null};no(Error('RESTORE_DIAGNOSTIC_REQUIRED'));}else ok();
  });child.stdin.on('error',()=>{});child.stdin.end(input);
 });
};
const clients=[];
const connect=async url=>{const c=new pg.Client({connectionString:url,connectionTimeoutMillis:5000,statement_timeout:30000});c.on('error',()=>{});await c.connect();clients.push(c);return c;};
const catalogs=async(url,label)=>{const c=await connect(url),observations={};const query=c.query.bind(c);c.query=async(...args)=>{const result=await query(...args),sql=String(args[0]);if(sql.startsWith('SELECT n.nspname AS schema,p.proname AS name'))observations.routines=result.rows;if(sql.startsWith('WITH namespaces AS'))observations.schema=result.rows;return result;};const captured=(await withRecoveryBackupLease(c,randomUUID(),new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})))).value;if(label)await writeFile(join(currentDirectory,label+'-catalog-rows.json'),JSON.stringify(observations)+'\n');return captured;};
try{
 await mkdir('.local/managed-baseline-probe',{recursive:true});const directory=await mkdtemp(resolve('.local/managed-baseline-probe/case-'));currentDirectory=directory;
 const registry=JSON.parse(await readFile('tests/support/registered167-migration-checksums.json','utf8'));if(!full)registry.migrations=registry.migrations.slice(0,1);else assert.equal(registry.migrations.length,167);
 const workspace=join(directory,'source');await mkdir(join(workspace,'supabase/migrations'),{recursive:true});
 for(const entry of registry.migrations){const bytes=await readFile(join('supabase/migrations',entry.file));assert.equal(hash(bytes),entry.sha256);await writeFile(join(workspace,'supabase/migrations',entry.file),bytes);}
 await writeFile(join(workspace,'supabase/migration-checksums.json'),JSON.stringify(registry)+'\n');
 phase='pinned_cli_source';sourceCluster=await recoveryCluster();const sourceUrl=await sourceCluster.database();
 const options={environment:'test',connectionString:sourceUrl,workspace,ledgerRoot:join(directory,'ledger'),cliPath:resolve('.local/tools/supabase/'+(process.platform==='win32'?'supabase.exe':'supabase')),sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()};
 if(full){
  const saved=[];for(const entry of registry.migrations){const path=join(workspace,'supabase/migrations',entry.file);saved.push([path,await readFile(path)]);await (await import('node:fs/promises')).unlink(path);}
  await writeFile(join(workspace,'supabase/migration-checksums.json'),JSON.stringify({schemaVersion:1,migrations:[]})+'\n');
  await applyTestMigrations({...options,bootstrapEmpty:true});
  const provider=await connect(sourceUrl);await installProviderSchema(provider,sourceUrl);
  for(const [path,bytes] of saved)await writeFile(path,bytes);
  await writeFile(join(workspace,'supabase/migration-checksums.json'),await readFile('tests/support/registered167-migration-checksums.json'));
  await applyTestMigrations(options);
 }else await applyTestMigrations({...options,bootstrapEmpty:true});
 source=await connect(sourceUrl);
 if(candidate){
  phase='verify_registered167_before_candidate';const before=await catalogs(sourceUrl);assert.equal(before.routines.sha256,ownerWorkspace167SourceProfile.routineSha256);assert.equal(before.schema.sha256,ownerWorkspace167SourceProfile.schemaSha256);
  const prefix=(await source.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  const bytes=await readFile('planning/proposals/managed_provider_compatibility.sql'),entry={version:'20270528185100',file:'20270528185100_managed_provider_compatibility.sql',sha256:hash(bytes)};
  registry.migrations.push(entry);await writeFile(join(workspace,'supabase/migrations',entry.file),bytes);await writeFile(join(workspace,'supabase/migration-checksums.json'),JSON.stringify(registry,null,2)+'\n');
  phase='ordinary_cli_candidate168';await applyTestMigrations(options);
  const after=(await source.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows;assert.equal(after.length,168);assert.deepEqual(after.slice(0,167),prefix);
  const compiled=await catalogs(sourceUrl);assert.equal(compiled.routines.routineCount,1931);
  assert.equal((await source.query("SELECT has_schema_privilege('crest_auth_reader','auth','USAGE') AS allowed")).rows[0].allowed,false);
  assert.equal((await source.query("SELECT count(*)::integer AS count FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner WHERE n.nspname IN('crest','crest_private','crest_commands') AND r.rolname NOT LIKE 'crest\\_%' ESCAPE '\\'")).rows[0].count,0);
  await writeFile(join(directory,'candidate-source-catalog.json'),JSON.stringify({registered:false,sourceSchemaVersion:168,routines:compiled.routines,schema:compiled.schema,root167PrefixUnchanged:true,sourceRegistrySha256:hash(await readFile(join(workspace,'supabase/migration-checksums.json')))},null,2)+'\n');
  phase='candidate_source_provider_boundary';sourceProviderProof=await checkBoundProviderReader(source,sourceUrl);
  await writeFile(join(directory,'candidate-source-provider-checks.json'),JSON.stringify(sourceProviderProof,null,2)+'\n');
 }
 const roleRows=(await source.query("SELECT rolname,rolbypassrls FROM pg_roles WHERE rolname LIKE 'crest\\_%' ESCAPE '\\' ORDER BY oid")).rows,roles=roleRows.map(row=>row.rolname);assert(roles.length>=5);
 const application=await postgresTool('pg_dump',sourceUrl,['--format=custom','--exclude-extension=pgcrypto','--exclude-extension=uuid-ossp','--exclude-extension=btree_gist','--exclude-schema=public','--exclude-schema=extensions','--exclude-schema=auth','--exclude-schema=supabase_migrations']);
 const history=await postgresTool('pg_dump',sourceUrl,['--format=custom','--schema=supabase_migrations','--no-owner','--no-privileges']);
 phase='managed_target_roles';targetCluster=await recoveryCluster();const targetUrl=await targetCluster.database();target=await connect(targetUrl);
 if(full)await installProviderSchema(target,targetUrl);
 const login='managed_baseline_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
 await target.query(`CREATE ROLE "${login}" LOGIN INHERIT NOSUPERUSER CREATEDB CREATEROLE NOREPLICATION BYPASSRLS PASSWORD '${password}'`);
 await target.query(`ALTER DATABASE "${new URL(targetUrl).pathname.slice(1)}" OWNER TO "${login}"`);
 const parentUrl=new URL(targetUrl);parentUrl.username=login;parentUrl.password=password;const parent=await connect(parentUrl.toString());
 if(full){await parent.query('CREATE SCHEMA extensions');await parent.query('CREATE EXTENSION btree_gist WITH SCHEMA extensions');await target.query(`GRANT USAGE ON SCHEMA auth TO "${login}"`);}
 const installer='baseline_installer_'+randomBytes(8).toString('hex'),installerPassword=randomBytes(32).toString('hex');
 await parent.query("SET createrole_self_grant='set, inherit'");
 await parent.query(`CREATE ROLE "${installer}" LOGIN INHERIT NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION BYPASSRLS PASSWORD '${installerPassword}'`);
 await parent.query(`GRANT CREATE ON DATABASE "${new URL(targetUrl).pathname.slice(1)}" TO "${installer}"`);
 const managedUrl=new URL(targetUrl);managedUrl.username=installer;managedUrl.password=installerPassword;managed=await connect(managedUrl.toString());
 // Install-only access is explicit and removed before comparing the closed
 // role/namespace/default-privilege boundary. Runtime roles receive no grants.
 await managed.query("SET createrole_self_grant='set, inherit'");
 for(const row of roleRows){assert.match(row.rolname,/^crest_[a-z_]+$/);assert(!row.rolbypassrls||row.rolname==='crest_backup_reader');await managed.query(`CREATE ROLE "${row.rolname}" NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION ${row.rolbypassrls?'BYPASSRLS':'NOBYPASSRLS'}`);}
 installerPrivileges=(await managed.query("SELECT pg_has_role(current_user,'crest_schema_owner','USAGE') AS inherits_schema_owner,pg_has_role(current_user,'crest_schema_owner','SET') AS can_assume_schema_owner,(SELECT rolinherit FROM pg_roles WHERE rolname=current_user) AS inherits_memberships")).rows[0];
 if(full){
  await parent.query(`GRANT USAGE ON SCHEMA extensions TO "${installer}"`);
  const users=(await source.query("SELECT rolname FROM pg_roles WHERE rolname=ANY($1) AND has_schema_privilege(oid,'extensions','USAGE')",[roles])).rows;
  for(const row of users){assert.match(row.rolname,/^crest_[a-z_]+$/);await parent.query(`GRANT USAGE ON SCHEMA extensions TO "${row.rolname}"`);}
 }
 let temporaryCreates=[];
 if(full){
  const namespaces=(await source.query("SELECT n.nspname,r.rolname AS owner FROM pg_namespace n JOIN pg_roles r ON r.oid=n.nspowner WHERE n.nspname IN ('crest','crest_private','crest_commands') ORDER BY n.nspname")).rows;
  for(const row of namespaces){assert(['crest','crest_private','crest_commands'].includes(row.nspname));assert.match(row.owner,/^crest_[a-z_]+$/);await managed.query(`CREATE SCHEMA "${row.nspname}" AUTHORIZATION "${row.owner}"`);}
  temporaryCreates=(await source.query(`WITH owners AS (
   SELECT n.nspname,r.rolname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner
   UNION SELECT n.nspname,r.rolname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_roles r ON r.oid=c.relowner
   UNION SELECT n.nspname,r.rolname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace JOIN pg_roles r ON r.oid=t.typowner)
   SELECT nspname,rolname FROM owners WHERE nspname IN ('crest','crest_private','crest_commands') AND NOT has_schema_privilege(rolname,nspname,'CREATE') ORDER BY nspname,rolname`)).rows;
  for(const row of temporaryCreates){assert(['crest','crest_private','crest_commands'].includes(row.nspname));assert.match(row.rolname,/^crest_[a-z_]+$/);await managed.query(`GRANT CREATE ON SCHEMA "${row.nspname}" TO "${row.rolname}"`);}
 }
 phase='restore_application';await restore(full?parentUrl.toString():managedUrl.toString(),application);
 for(const row of temporaryCreates)await managed.query(`REVOKE CREATE ON SCHEMA "${row.nspname}" FROM "${row.rolname}"`);
 phase='restore_application_privileges';await restore(full?parentUrl.toString():managedUrl.toString(),application,false,true);
 phase='restore_original_cli_history';await restore(parentUrl.toString(),history,true);
 phase='close_administrator_memberships';
 await managed.end();
 if(full)await parent.query(`REVOKE USAGE ON SCHEMA extensions FROM "${installer}"`);
 await parent.query(`REVOKE CREATE ON DATABASE "${new URL(targetUrl).pathname.slice(1)}" FROM "${installer}"`);
 await parent.query(`DROP ROLE "${installer}"`);
 const membership=(await target.query('SELECT count(*)::integer AS count FROM pg_auth_members WHERE roleid IN (SELECT oid FROM pg_roles WHERE rolname=ANY($1)) OR member IN (SELECT oid FROM pg_roles WHERE rolname=ANY($1))',[roles])).rows[0].count;
 phase='verify_closed_memberships';assert.equal(membership,0);
 const defaultSql="SELECT r.rolname,n.nspname,d.defaclobjtype,d.defaclacl::text AS acl FROM pg_default_acl d JOIN pg_roles r ON r.oid=d.defaclrole LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace WHERE r.rolname LIKE 'crest%' ORDER BY r.rolname,n.nspname,d.defaclobjtype";
 phase='verify_global_defaults';const defaults=(await source.query(defaultSql)).rows;assert(defaults.length>0);assert.deepEqual((await target.query(defaultSql)).rows,defaults);
 const historySql='SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version';
 phase='verify_original_cli_history';assert.deepEqual((await source.query(historySql)).rows,(await target.query(historySql)).rows);
 const namespaceSql="SELECT nspname,r.rolname AS owner,nspacl::text AS acl FROM pg_namespace n JOIN pg_roles r ON r.oid=n.nspowner WHERE nspname LIKE 'crest%' ORDER BY nspname";
 phase='verify_namespace_ownership';assert.deepEqual((await source.query(namespaceSql)).rows,(await target.query(namespaceSql)).rows);
 if(candidate){
  phase='restore_provider_application_bridge';
  await target.query('GRANT SELECT(id,user_id,not_after,aal) ON auth.sessions TO crest_auth_reader');
  await target.query('CREATE POLICY crest_auth_reader_sessions ON auth.sessions FOR SELECT TO crest_auth_reader USING(true)');
  phase='restored_provider_boundary';targetProviderProof=await checkBoundProviderReader(target,targetUrl);
  await writeFile(join(directory,'candidate-restored-provider-checks.json'),JSON.stringify(targetProviderProof,null,2)+'\n');
 }
 let catalogProof;
 if(full){
  phase='source_registered_catalog';const sourceCatalog=await catalogs(sourceUrl,'source');if(!candidate){assert.equal(sourceCatalog.routines.sha256,ownerWorkspace167SourceProfile.routineSha256);assert.equal(sourceCatalog.schema.sha256,ownerWorkspace167SourceProfile.schemaSha256);}
  phase='target_registered_catalog';catalogProof=await catalogs(targetUrl,'target');
  if(!isDeepStrictEqual(catalogProof,sourceCatalog)){
   const a=JSON.parse(await readFile(join(directory,'source-catalog-rows.json'),'utf8')),b=JSON.parse(await readFile(join(directory,'target-catalog-rows.json'),'utf8'));
   catalogDifference={routineCountSource:a.routines?.length,routineCountTarget:b.routines?.length,schemaCountSource:a.schema?.length,schemaCountTarget:b.schema?.length,firstRoutineDifference:a.routines?.flatMap((row,index)=>isDeepStrictEqual(row,b.routines?.[index])?[]:[{schema:row.schema,name:row.name,changedFields:Object.keys(row).filter(key=>!isDeepStrictEqual(row[key],b.routines?.[index]?.[key]))}]).slice(0,5),firstSchemaDifference:a.schema?.flatMap((row,index)=>isDeepStrictEqual(row,b.schema?.[index])?[]:[{kind:row.kind,name:row.name,changedFields:Object.keys(row.definition??{}).filter(key=>!isDeepStrictEqual(row.definition[key],b.schema?.[index]?.definition?.[key]))}]).slice(0,5)};
  }
  assert.deepEqual(catalogProof,sourceCatalog);
 }
 const proof={schemaVersion:registry.migrations.length,candidateNotRegistered:candidate,disposableDatabasesOnly:true,originalMigrationBytesUnchanged:true,pinnedCliCreatedSourceHistory:true,restoredHistoryExact:true,globalDefaultPrivilegesExact:true,namespaceOwnersAndGrantsExact:true,closedRoleMemberships:membership,managedAdministratorSuperuser:false,hostedDatabaseChanged:false,productionReady:false,full167SchemaProven:full&&!candidate,candidate168SchemaProven:candidate,providerAuthBridgeProven:!!sourceProviderProof&&!!targetProviderProof,...catalogProof?{routines:catalogProof.routines.routineCount,schemaObjects:catalogProof.schema.objectCount}: {}};
 await writeFile(join(directory,'result.json'),JSON.stringify(proof,null,2)+'\n');return proof;
}catch{
 if(currentDirectory)await writeFile(join(currentDirectory,'failure.json'),JSON.stringify({phase,restoreDiagnostic,installerPrivileges,catalogDifference})+'\n');
 // Tool output and generated credentials stay private; report only the phase.
 throw new Error('MANAGED_BASELINE_REHEARSAL_FAILED:'+phase);
}
finally{for(const c of clients.reverse())await c.end().catch(()=>{});await targetCluster?.close();await sourceCluster?.close();}

}
