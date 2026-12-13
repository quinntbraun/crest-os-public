import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';

test('held157 restricted catalog pins exact actual receipt runtime grants and reason normalization',{timeout:180000},async()=>{
 const directory='.local/owner-actual-return157-catalog-'+randomUUID();await mkdir(directory);let cluster,sandbox,reader,login;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(156));
  const plan=JSON.parse(await readFile('planning/OWNER_ACTUAL_RETURN157_PLAN.json','utf8')),sql=await readFile(plan.file,'utf8');assert.equal(createHash('sha256').update(sql).digest('hex'),plan.sha256);await sandbox.applyHeldSql(admin,sql);
  login='crest_actual_catalog_0'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=login;url.password=password;
  const capture=async mode=>{reader=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader'});await reader.connect();const value=await withRecoveryBackupLease(reader,randomUUID(),new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal,mode)})));reader=undefined;return value.value;};
  const initial=await capture('ownerActualReturn');assert.equal(initial.routines.routineCount,1662+plan.newSignatures.length);assert.equal(plan.newSignatures.length,33);assert.equal(plan.modifiedSignatures.length,10);
  for(const signature of plan.newSignatures)for(const role of ['crest_web','crest_export','crest_finance_preview'])assert.equal((await admin.query('SELECT has_function_privilege($1,to_regprocedure($2),\'EXECUTE\') AS allowed',[role,signature])).rows[0].allowed,plan.runtimeGrants.some(grant=>grant.signature===signature&&grant.role===role));
  const previousMode=await capture('ownerOpening'),definition=(await admin.query("SELECT pg_get_constraintdef(oid,false) AS value FROM pg_constraint WHERE conrelid='crest.owner_actual_capital_returns'::regclass AND conname='owner_actual_capital_returns_reason_check'")).rows[0].value;
  await admin.query('ALTER TABLE crest.owner_actual_capital_returns DROP CONSTRAINT owner_actual_capital_returns_reason_check;ALTER TABLE crest.owner_actual_capital_returns ADD CONSTRAINT owner_actual_capital_returns_reason_check '+definition);assert.deepEqual(await capture('ownerActualReturn'),initial);assert.notEqual((await capture('ownerOpening')).schema.sha256,previousMode.schema.sha256);
  await admin.query('ALTER TABLE crest.owner_actual_capital_returns RENAME CONSTRAINT owner_actual_capital_returns_reason_check TO actual_return_reason_changed');await assert.rejects(capture('ownerActualReturn'));await admin.query('ALTER TABLE crest.owner_actual_capital_returns RENAME CONSTRAINT actual_return_reason_changed TO owner_actual_capital_returns_reason_check');
  await admin.query("ALTER TABLE crest.owner_actual_capital_returns DROP CONSTRAINT owner_actual_capital_returns_reason_check;ALTER TABLE crest.owner_actual_capital_returns ADD CONSTRAINT owner_actual_capital_returns_reason_check CHECK(char_length(reason)>=1 AND char_length(reason)<=1001 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]')");await assert.rejects(capture('ownerActualReturn'));
  await writeFile(directory+'/catalog-proof.json',JSON.stringify({registered:false,productionActivation:false,sourceSchemaVersion:156,heldCandidate:157,candidateSha256:plan.sha256,...initial,restrictedBackupReader:true,runtimeGrantsApplied:true,temporaryRuntimeGrants:false,normalApplicationAdmitted:false,exactNewReasonNormalization:true,renamedAndWeakenedConstraintRefused:true,olderCatalogModeUnchanged:true},null,2)+'\n');console.log(JSON.stringify({directory,routineCount:initial.routines.routineCount,schemaObjectCount:initial.schema.objectCount}));
 }finally{await reader?.end().catch(()=>{});if(login)await sandbox?.admin.query('DROP ROLE "'+login+'"');await sandbox?.close();await cluster?.close();}
});
