import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomBytes,randomUUID} from 'node:crypto';
import pg from 'pg';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {captureInstanceSourceReferences} from '../../src/tooling/instance-source-references.ts';
import {verifyRecoveryUnclassified173Sources} from '../../src/tooling/recovery-unclassified173-sources.ts';
import {captureUnclassifiedResolutionHistories} from '../../src/tooling/recovery-unclassified-resolution-history.ts';
import {unclassified173History} from '../../src/tooling/unclassified173-identity.ts';
import {verifyUnclassified173Journal} from '../../src/tooling/recovery-unclassified-journal.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {inventory,postgresTool} from '../support/recovery-drill.mjs';

assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
process.env.CREST_TEST_UNCLASSIFIED_CURRENT='173';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');

test('proposed173 posts after the real CLI upgrade and restores the populated database under restricted backup verification',{timeout:300000},async()=>{
 let completed=false;
 await exerciseUnclassifiedMoneyWorkflow({installed173:true,afterWorkflow:async({sandbox,target,admin})=>{
  const migrations=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  assert.equal(unclassified173History(migrations),true);
  const login='posted173_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let reader,created=false;
  try{
   await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');created=true;
   await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
   const observe=async(url,dump=false)=>{
    const connection=new URL(url);connection.username=login;connection.password=password;
    reader=new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});await reader.connect();
    await verifyRecoveryBackupReader(reader,migrations);
    return (await withRecoveryBackupLease(reader,randomUUID(),AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>{
    const posted=(await snapshot.query('SELECT count(*)::int AS n FROM crest.financial_events')).rows[0].n;assert.equal(posted,51);
    await verifyRecoveryUnclassified173Sources(snapshot,signal);
    const journal=await verifyUnclassified173Journal(snapshot,signal);assert.equal(journal.events,42);assert.equal(journal.lines,84);
    const references=await captureInstanceSourceReferences(snapshot,signal,'unclassified173');assert.equal(references.length,1085);
    const histories=await captureUnclassifiedResolutionHistories(snapshot,signal);assert.equal(histories.items,2);assert.equal(histories.resolutionEntries,34);
    const allTables=await inventory(snapshot),routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal);
    return {posted,references,histories,journal,allTables,routines,schema,dump:dump?await postgresTool('pg_dump',url,['--format=custom','--no-tablespaces','--snapshot',snapshot.id]):null};
   }))).value;
   };
   const before=await observe(target,true),restored=await sandbox.database();
   await postgresTool('pg_restore',restored,['--clean','--if-exists','--exit-on-error','--single-transaction'],before.dump);
   const after=await observe(restored);
   for(const key of ['posted','references','histories','journal','allTables','routines','schema'])assert.deepEqual(after[key],before[key],key+' must survive actual restoration');
   console.log(JSON.stringify({posted:after.posted,foreignKeys:after.references.length,items:after.histories.items,resolutionEntries:after.histories.resolutionEntries,journalEvents:after.journal.events,journalLines:after.journal.lines,realCli173:true,actualRestrictedLogin:true,financialScenarioAssertionsRetained:true,actualPopulatedRestore:true,allTableFingerprintsPreserved:true,routinesOwnersGrantsAndProtectionsPreserved:true,sameCluster:true,independentHost:false,closedRoleRecreation:false,fragmentDdlProbesExecuted:false,sourceFormatRehearsalExecuted:false,normalApplicationAdmission:false,fullFinancialInterpretationVerified:false,completeBackup:false}));completed=true;
  }finally{await reader?.end().catch(()=>{});if(created)await admin.query('DROP ROLE "'+login+'"');}
 }});
 assert.equal(completed,true);
});
