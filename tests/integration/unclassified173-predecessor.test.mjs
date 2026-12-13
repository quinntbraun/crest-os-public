import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {currentPeriodClosing172RecoveryCatalog as profile} from '../../src/tooling/current-period-closing172-catalog.ts';
import {unclassified173RoutineIdentitySql,unclassified173PredecessorGuard} from '../../scripts/unclassified173-predecessor.mjs';

test('forward unclassified guard binds all172 history rows and complete routine bodies, owners and ACLs',{timeout:120000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const frozen=JSON.parse(await readFile(new URL('../support/registered172-migration-checksums.json',import.meta.url),'utf8'));
  const history=frozen.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
  assert.deepEqual((await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,history);
  const observed=(await withRecoveryBackupLease(await sandbox.connect(target),randomUUID(),AbortSignal.timeout(30000),lease=>lease.capture(async(snapshot,signal)=>({accepted:await captureRecoveryRoutineCatalog(snapshot,signal),sqlIdentity:(await snapshot.query(unclassified173RoutineIdentitySql)).rows[0]})))).value;
  assert.equal(observed.accepted.sha256,profile.routineSha256);assert.equal(observed.accepted.routineCount,1960);assert.equal(observed.sqlIdentity.routine_count,1960);assert.match(observed.sqlIdentity.sha256,/^[a-f0-9]{64}$/);
  const guard=unclassified173PredecessorGuard({history,routineSha256:observed.sqlIdentity.sha256});
  await admin.query('BEGIN');try{await admin.query(guard);}finally{await admin.query('ROLLBACK');}
  async function refused(change){
   await admin.query('BEGIN');try{await change();await assert.rejects(admin.query(guard),{code:'42501',message:'UNCLASSIFIED_CURRENT172_PREDECESSOR_REQUIRED'});}finally{await admin.query('ROLLBACK');}
  }
  const signature='crest_commands.read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)';
  await refused(async()=>{
   await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_web');
   assert.equal((await admin.query("SELECT has_function_privilege('crest_web',$1,'EXECUTE') AS allowed",[signature])).rows[0].allowed,true);
  });
  const definition=(await admin.query('SELECT pg_get_functiondef($1::regprocedure) AS definition',[signature])).rows[0].definition;
  assert(definition.includes('AS $function$'));
  await refused(()=>admin.query(definition.replace('AS $function$','AS $function$\n-- deliberate predecessor-body alteration\n')));
  await refused(()=>admin.query("INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES('20270528185600','unknown_successor',ARRAY[]::text[])"));
  const original=await readFile(new URL('../../planning/proposals/unclassified_money_source.sql',import.meta.url),'utf8');
  await admin.query('BEGIN');try{await assert.rejects(admin.query(original),{code:'42501',message:'UNCLASSIFIED_MONEY_SOURCE_BASE_REQUIRED'});}finally{await admin.query('ROLLBACK');}
  await admin.query('BEGIN');try{await admin.query(guard);}finally{await admin.query('ROLLBACK');}
  assert.equal((await admin.query("SELECT to_regclass('crest.unclassified_money_items') IS NULL AS absent")).rows[0].absent,true);
  const result={sourceSchemaVersion:172,migrationRegistrySha256:profile.migrationRegistrySha256,acceptedRuntimeCatalog:observed.accepted,sqlRoutineIdentity:observed.sqlIdentity,exactHistoryVerified:true,changedBodyRefused:true,broaderExecuteGrantRefused:true,unknownSuccessorRefused:true,originalHeld167ProposalStillRefuses172:true,allProbesRolledBack:true,productionChanged:false};
  const directory='.local/unclassified173-predecessor-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({directory,...result}));
 }finally{await sandbox?.close();await cluster?.close();}
});
