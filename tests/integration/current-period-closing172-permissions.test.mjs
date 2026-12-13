import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {exerciseMinimalCleanClose168} from '../support/period-close-clean168.mjs';
import {periodClosingAvailable} from '../../src/bookkeeping/period-closing-capability.ts';
import {assemblePeriodClosing172Runtime,closingRuntimeSignatures} from '../../scripts/assemble-period-closing172-runtime.mjs';

for(const activity of ['posted','bank'])test('forward owner-closing migration grants only verified commands and preserves '+activity+' closing controls',{timeout:300000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(171));
  const assembly=await assemblePeriodClosing172Runtime(),sql=await readFile(new URL('../../'+assembly.proposal,import.meta.url),'utf8');
  for(const expected of assembly.bodies){const actual=(await admin.query("SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') AS sha256 FROM pg_proc WHERE oid=to_regprocedure($1)",[expected.signature])).rows[0];assert.equal(actual.sha256,expected.bodySha256,expected.signature);}
  const functionAcl=async()=>(await admin.query("SELECT n.nspname||'.'||p.proname||'('||oidvectortypes(p.proargtypes)||')' AS signature,p.proacl::text AS acl FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname LIKE 'crest%' ORDER BY 1")).rows;
  const tableAcl=async()=>(await admin.query("SELECT n.nspname||'.'||c.relname AS name,c.relacl::text AS acl,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname LIKE 'crest%' ORDER BY 1")).rows;
  const roles=async()=>(await admin.query('SELECT roleid::text,member::text,admin_option,inherit_option,set_option FROM pg_auth_members ORDER BY roleid,member')).rows;
  const beforeFunctions=await functionAcl(),beforeTables=await tableAcl(),beforeRoles=await roles();
  const capability=async role=>{const client=await sandbox.connect(target);try{await client.query('SET ROLE '+role);return await periodClosingAvailable(async(sql,args)=>(await client.query(sql,args)).rows[0].result);}finally{await client.end();}};
  assert.equal(await capability('crest_finance_preview'),false);
  const definition=(await admin.query('SELECT pg_get_functiondef(to_regprocedure($1)) AS source',[closingRuntimeSignatures[0]])).rows[0].source;
  assert.equal(definition.split('AS $function$').length,2);
  await admin.query(definition.replace('AS $function$','AS $function$\n-- Fictional altered body must refuse normal grants.'));
  await assert.rejects(sandbox.applyHeldSql(admin,sql),error=>error.code==='23514');
  assert.equal(await capability('crest_finance_preview'),false);await admin.query(definition);
  await admin.query('BEGIN');try{await admin.query(sql);}finally{await admin.query('ROLLBACK');}
  const directory=await sandbox.prefix(171),registry=JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'),'utf8')),file=assembly.migrationVersion+'_'+assembly.migrationName+'.sql';
  registry.migrations.push({version:assembly.migrationVersion,file,sha256:assembly.sha256});
  await writeFile(join(directory,'supabase/migrations',file),sql);await writeFile(join(directory,'supabase/migration-checksums.json'),JSON.stringify(registry,null,2)+'\n');
  await sandbox.apply(target,directory);
  assert.equal(await capability('crest_finance_preview'),true);
  for(const role of ['crest_web','crest_export','crest_backup_reader'])assert.equal(await capability(role),false);
  assert.deepEqual(await tableAcl(),beforeTables);assert.deepEqual(await roles(),beforeRoles);
  const afterFunctions=await functionAcl(),changed=afterFunctions.filter((row,index)=>row.acl!==beforeFunctions[index].acl).map(row=>row.signature.replaceAll(', ',','));
  const expectedChanged=(await admin.query('SELECT to_regprocedure(signature)::text AS signature FROM unnest($1::text[]) signature',[closingRuntimeSignatures])).rows.map(row=>row.signature.replaceAll(', ',','));
  assert.deepEqual([...changed].sort(),expectedChanged.sort());
  const finance=await sandbox.connect(target),web=await sandbox.connect(target);await finance.query('SET ROLE crest_finance_preview');await web.query('SET ROLE crest_web');
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")).rows[0].month;
  const proof=await exerciseMinimalCleanClose168({sandbox,target,admin,web,finance,month,postedActivity:activity==='posted',bankActivity:activity==='bank'});
  for(const key of ['cleanCloseCommitted','qualifiedCloseCommitted','freshConnectionOriginalRecovered','duplicateSaveReturnsOriginal','twoOriginalClosesRetained','nonzeroPostedActivityCloseProven','reopenRelockProven','lockedSourceCreationAndMoveRefused','refusedSourceCreatesNoOperation','absentCloseRetirementAndIdReuseFenceVerified'])assert.equal(proof[key],true,key);
  const evidence='.local/current172-permissions-'+randomUUID();await mkdir(evidence);await writeFile(evidence+'/result.json',JSON.stringify({assembly,proof,exactFiveGrantChanges:true,tableAndMembershipProtectionsUnchanged:true,changedBodyRefused:true,normalRuntimeEnabled:false,productionActivation:false})+'\n');console.log(JSON.stringify({directory:evidence}));
 }finally{await sandbox?.close();await cluster?.close();}
});
