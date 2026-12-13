import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {verifyUnclassified173RoundTrip} from '../support/unclassified173-roundtrip.mjs';
import {exerciseUnclassifiedSourceCandidate} from '../support/unclassified-source-candidate.mjs';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {captureInstanceSourceReferences} from '../../src/tooling/instance-source-references.ts';
import {verifyUnclassified173Journal} from '../../src/tooling/recovery-unclassified-journal.ts';
import {captureUnclassifiedResolutionHistories} from '../../src/tooling/recovery-unclassified-resolution-history.ts';
import {unclassified174RecoveryCatalog as expected} from '../../src/tooling/unclassified174-catalog.ts';

assert.equal(process.env.CREST_ENV,'test');
assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
assert.equal(process.env.CREST_TEST_UNCLASSIFIED_FORWARD,undefined);
process.env.CREST_TEST_UNCLASSIFIED_FORWARD='174';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');

test('successor174 preserves all252 sources, posted accounting, routines and protections through a real restore',{timeout:300000},async()=>{
 let restored=false,baseline;
 const permissionsSql="SELECT p.oid::regprocedure::text AS signature,has_function_privilege('crest_finance_preview',p.oid,'EXECUTE') AS allowed FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY p.oid::regprocedure::text COLLATE \"C\"";
 await exerciseUnclassifiedMoneyWorkflow({installed174:true,afterBaseInstalled:async({admin})=>{baseline=new Map((await admin.query(permissionsSql)).rows.map(row=>[row.signature,row.allowed]));},afterWorkflow:async context=>{
  const {admin,target,owner}=context;
  const exports=await exerciseUnclassifiedSourceCandidate({...context,business:owner.business,installed174:true});
  assert.equal(exports.businessSources,230);assert.equal(exports.exactCsvRows,true);assert.equal(exports.exactWorkbookRows,true);assert.equal(exports.independentNeutralRows,true);
  const permissions=(await admin.query(permissionsSql)).rows;assert.equal(permissions.length,baseline.size);
  for(const row of permissions){assert(baseline.has(row.signature));if(!baseline.get(row.signature)&&row.allowed)await admin.query('REVOKE EXECUTE ON FUNCTION '+row.signature+' FROM crest_finance_preview');}
  assert.deepEqual((await admin.query(permissionsSql)).rows,permissions.map(row=>({...row,allowed:baseline.get(row.signature)})));
  const login='read174_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
  await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');
  await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  async function restrictedProof(destination){
   const connection=new URL(destination);assert.match(connection.pathname,/^\/crest_migrate_[a-f0-9]{16}$/);connection.username=login;connection.password=password;
   const client=new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});
   try{
    await client.connect();const history=(await client.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
    assert.equal((await verifyRecoveryBackupReader(client,history)).sourceSchemaVersion,174);
    await assert.rejects(client.query('UPDATE crest.customers SET id=id WHERE false'),{code:'42501'});
    return (await withRecoveryBackupLease(client,owner.business,AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>{
     const routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal);
     assert.equal(routines.sha256,expected.routineSha256);assert.equal(schema.sha256,expected.schemaSha256);
     const journal=await verifyUnclassified173Journal(snapshot,signal);assert.equal(journal.events,42);assert.equal(journal.lines,84);
     const histories=await captureUnclassifiedResolutionHistories(snapshot,signal);assert.equal(histories.items,2);assert.equal(histories.resolutionEntries,34);
     const references=await captureInstanceSourceReferences(snapshot,signal,'unclassified174');assert.equal(references.length,1085);assert(references.every(row=>row.verification==='snapshot_no_orphans'));
     return {journal,histories,references,routines,schema};
    }))).value;
   }finally{await client.end().catch(()=>{});}
  }
  let before,after,proof;
  try{
   before=await restrictedProof(target);
   proof=await verifyUnclassified173RoundTrip({...context,successor174:true,afterRestore:async destination=>{after=await restrictedProof(destination);assert.deepEqual(after,before);}});
  }finally{await admin.query('DROP ROLE "'+login+'"');}
  assert.equal(proof.populatedNewSources,9);assert.equal(proof.postedEventsRevalidated,51);
  assert.equal(proof.allDeclaredRowsPreserved,true);assert.equal(proof.routines.routineCount,2085);
  assert.equal(proof.routines.sha256,expected.routineSha256);assert.equal(proof.completeBackup,false);restored=true;
  const directory='.local/unclassified174-source-restoration-'+randomUUID();await mkdir(directory);
  const evidence={schemaVersion:174,completeRetainedWorkflowPassed:true,postedEvents:51,businessSources:230,instanceSources:252,foreignKeys:1085,postingLines:84,resolutionEntries:34,exactCsvAndWorkbookRows:true,independentNeutralReimport:true,actualRestrictedLogin:true,pristineCatalogRestored:true,actualDatabaseRestore:true,completeBackup:false,normalRecoveryAdmission:false,registered:false,productionActivation:false};
  await writeFile(directory+'/result.json',JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify({directory,...evidence}));
 }});
 assert.equal(restored,true);
});
