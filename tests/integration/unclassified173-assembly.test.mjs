import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {closingMigrationCatalogFingerprint} from '../support/period-closing-assembly168.mjs';
import {assembleUnclassified173} from '../../scripts/assemble-unclassified173.mjs';

test('current173 held bundle preserves late-failure atomicity and installs only on its exact172 predecessor',{timeout:180000},async()=>{
 let cluster,sandbox,phase='assembly';
 try{
  const assembly=await assembleUnclassified173();cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const before=await closingMigrationCatalogFingerprint(admin),history=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  const oldTables=(await admin.query("SELECT n.nspname||'.'||c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind='r'")).rows.map(row=>row.name);
  phase='atomicity';await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql+"\nDO $abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='UNCLASSIFIED173_LATE_ABORT';END $abort$;"),{code:'P0001',message:'UNCLASSIFIED173_LATE_ABORT'});
  assert.deepEqual(await closingMigrationCatalogFingerprint(admin),before);
  phase='install';await sandbox.applyHeldSql(admin,assembly.sql);
  assert.deepEqual((await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,history);
  const tables=(await admin.query("SELECT n.nspname||'.'||c.relname AS name,c.relowner='crest_schema_owner'::regrole AS owned,c.relrowsecurity AND c.relforcerowsecurity AS rls FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='crest' AND c.relkind='r' ORDER BY c.relname")).rows.filter(row=>!oldTables.includes(row.name));
  assert(tables.length>0);assert(tables.every(row=>row.owned&&row.rls));
  const broader=(await admin.query("SELECT count(*)::integer AS count FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE n.nspname IN('crest','crest_private','crest_commands') AND p.prosecdef AND acl.grantee=0 AND acl.privilege_type='EXECUTE'")).rows[0].count;
  assert.equal(broader,0);
  assert.equal((await admin.query("SELECT has_function_privilege('crest_finance_preview','crest_commands.record_fictional_unclassified_outflow(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','EXECUTE') AS allowed")).rows[0].allowed,false);
  const directory='.local/unclassified173-assembly-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify({sourceSchemaVersion:172,targetSchemaVersion:173,assemblySha256:assembly.sha256,parts:assembly.parts,lateFailureAtomicityVerified:true,originalRegisteredHistoryPreserved:true,newBusinessTables:tables,publicSecurityDefinerGrants:0,heldInstallationVerified:true,registered:false,normalRuntimeEnabled:false,postingWorkflowVerified:false,productionActivation:false,completeBackup:false},null,2)+'\n');console.log(JSON.stringify({directory,assemblySha256:assembly.sha256,newTables:tables.length,registered:false}));
 }catch(error){console.error(JSON.stringify({phase,code:typeof error.code==='string'?error.code:null}));throw error;}
 finally{await sandbox?.close();await cluster?.close();}
});
