import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
const hash=value=>createHash('sha256').update(value).digest('hex');
test('registered155 grants only the pinned private finance surface and refuses altered baseline',async()=>{
 const directory='.local/finance-runtime155-permissions-'+randomUUID();await mkdir(directory);
 let cluster,sandbox,client,login;
 try{
  const plan=JSON.parse(await readFile('planning/FINANCE_RUNTIME155_PLAN.json','utf8'));
  const sql=await readFile(plan.file,'utf8');assert.equal(hash(sql),plan.sha256);assert.equal(plan.routineBodyPinsPending,false);
  const raw=await readFile('tests/support/registered154-migration-checksums.json');assert.equal(hash(raw),plan.baseRegistrySha256);
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(154));
  const routines=async()=> (await admin.query("SELECT p.oid::regprocedure::text AS signature,pg_get_functiondef(p.oid) AS definition,coalesce(p.proacl::text,'') AS acl FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('crest','crest_commands','crest_private') AND p.prokind IN ('f','p') ORDER BY 1")).rows.map(row=>({...row,signature:row.signature.replaceAll('timestamp with time zone','timestamptz').replaceAll(' ','')}));
  const before=await routines(),bySignature=new Map(before.map(row=>[row.signature,row]));
  for(const pin of plan.routineBodies){
   const row=(await admin.query("SELECT encode(sha256(convert_to(replace(prosrc,E'\\r\\n',E'\\n'),'UTF8')),'hex') AS sha256 FROM pg_proc WHERE oid=to_regprocedure($1)",[pin.signature])).rows[0];
   assert.equal(row.sha256,pin.sha256);
  }
  const first=bySignature.get(plan.signatures[0]);assert(first);
  const altered=first.definition.replace(/AS (\$[^$]*\$)/,'$&\n-- synthetic body drift\n');assert.notEqual(altered,first.definition);
  await admin.query('BEGIN');
  try{
   await admin.query(altered);
   await assert.rejects(admin.query(sql),error=>error.code==='42501'&&error.message==='FINANCE_RUNTIME_FUNCTION_BASELINE_REQUIRED');
  }finally{await admin.query('ROLLBACK');}
  assert.deepEqual(await routines(),before);
  assert.deepEqual(await readFile('supabase/migrations/20270515185000_finance_runtime_permissions.sql'),Buffer.from(sql));
  await sandbox.apply(target,await sandbox.prefix(155));
  const after=await routines(),afterMap=new Map(after.map(row=>[row.signature,row]));
  const changed=[];
  for(const row of before){
   const now=afterMap.get(row.signature);assert(now);assert.equal(now.definition,row.definition);
   if(now.acl!==row.acl)changed.push(row.signature);
  }
  assert.deepEqual(changed.sort(),[...plan.signatures].sort());
  assert.equal(after.length,before.length+1);
  for(const signature of plan.signatures){
   const permissions=(await admin.query("SELECT has_function_privilege('crest_finance_preview',to_regprocedure($1),'EXECUTE') AS runtime,has_function_privilege('crest_web',to_regprocedure($1),'EXECUTE') AS web,has_function_privilege('crest_export',to_regprocedure($1),'EXECUTE') AS export,EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid=to_regprocedure($1) AND a.grantee=0 AND a.privilege_type='EXECUTE') AS public",[signature])).rows[0];
   assert.deepEqual(permissions,{runtime:true,web:false,export:false,public:false});
  }
  const audit=after.find(row=>row.signature.startsWith('crest_commands.record_posted_finance_export_access_v155('));assert(audit);
  const auditPermissions=(await admin.query("SELECT has_function_privilege('crest_web',to_regprocedure($1),'EXECUTE') AS web,has_function_privilege('crest_finance_preview',to_regprocedure($1),'EXECUTE') AS runtime,has_function_privilege('crest_export',to_regprocedure($1),'EXECUTE') AS export",[audit.signature])).rows[0];
  assert.deepEqual(auditPermissions,{web:true,runtime:false,export:false});
  await assert.rejects(sandbox.applyHeldSql(admin,sql),error=>error.code==='42501'&&error.message==='FINANCE_RUNTIME_FUNCTION_BASELINE_REQUIRED');
  const finance=await sandbox.connect(target);await finance.query('SET ROLE crest_finance_preview');const capabilities=[];
  for(const file of (await readdir('src/bookkeeping')).filter(file=>file.endsWith('-capability.ts')).sort()){
   const module=await import('../../src/bookkeeping/'+file);
   for(const[name,method]of Object.entries(module))if(name.endsWith('Available')&&typeof method==='function'){
    const available=await method(async(sql,args)=>(await finance.query(sql,args)).rows[0].result,true);assert.equal(available,true,name);capabilities.push(name);
   }
  }
  assert.equal(capabilities.length,15);
  login='crest_catalog_0'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');
  await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
  const url=new URL(target);url.username=login;url.password=password;
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader'});await client.connect();
  const captured=await withRecoveryBackupLease(client,randomUUID(),new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})));client=undefined;
  assert.equal(captured.value.routines.routineCount,1646);assert.equal(captured.value.schema.objectCount,18879);
  assert.equal(captured.value.schema.sha256,'b0077e0c1162569fdbfb7a7e550ea3472c0783863e8c56789774a35b4adb780c');
  const proof={sourceRegistration:'registered',sourceSchemaVersion:155,migrationRegistrySha256:hash(await readFile('tests/support/registered155-migration-checksums.json')),baseRegistrySha256:plan.baseRegistrySha256,migrationSha256:plan.sha256,changedPermissions:changed,capabilities,originalRoutineDefinitionsUnchanged:true,alteredBodyRefused:true,repeatApplicationRefused:true,publicWebExportFinancialExecution:false,...captured.value,productionActivation:false};
  await writeFile(directory+'/catalog-proof.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,...proof}));
 }finally{await client?.end().catch(()=>{});if(login)await sandbox?.admin.query('DROP ROLE "'+login+'"');await sandbox?.close();await cluster?.close();}
});

