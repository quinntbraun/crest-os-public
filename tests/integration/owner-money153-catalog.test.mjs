import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
test('registered153 audit handoff retains default restricted catalog and historical routines',async()=>{
 const directory='.local/owner-money153-catalog-'+randomUUID();await mkdir(directory);let cluster,sandbox,client,login;
 try{
  const raw=await readFile('tests/support/registered153-migration-checksums.json'),registry=JSON.parse(raw);assert.equal(registry.migrations.length,153);
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(152));
  const original=(await admin.query("SELECT pg_get_functiondef('crest_commands.record_posted_finance_export_access_v150(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)'::regprocedure) AS value")).rows[0].value;
  await sandbox.apply(target,await sandbox.prefix(153));assert.equal((await admin.query("SELECT pg_get_functiondef('crest_commands.record_posted_finance_export_access_v150(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)'::regprocedure) AS value")).rows[0].value,original);
  login='crest_catalog_0'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
  const url=new URL(target);url.username=login;url.password=password;client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader'});await client.connect();
  const captured=await withRecoveryBackupLease(client,randomUUID(),new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})));client=undefined;
  const plan=JSON.parse(await readFile('planning/OWNER_MONEY154_RUNTIME_PERMISSION_PLAN.json','utf8'));
  const routineBodies=[];
  for(const signature of plan.signatures){
   const row=(await admin.query("SELECT encode(sha256(convert_to(replace(prosrc,E'\\r\\n',E'\\n'),'UTF8')),'hex') AS sha256,pg_get_userbyid(proowner) AS owner,prosecdef AS definer FROM pg_proc WHERE oid=to_regprocedure($1)",[signature])).rows[0];
   assert(row);assert.equal(row.owner,'crest_finance_account_owner');assert.equal(row.definer,true);
   routineBodies.push({signature,sha256:row.sha256});
  }
  assert.equal(routineBodies.length,19);
  const proof={sourceSchemaVersion:153,migrationRegistrySha256:createHash('sha256').update(raw).digest('hex'),migrationSha256:registry.migrations.at(-1).sha256,...captured.value,routineBodies,oldAuditRoutineUnchanged:true,productionActivation:false};
  await writeFile(directory+'/catalog-proof.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,...proof}));
 }finally{await client?.end().catch(()=>{});if(login)await sandbox?.admin.query('DROP ROLE "'+login+'"');await sandbox?.close();await cluster?.close();}
});
