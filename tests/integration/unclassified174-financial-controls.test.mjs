import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {verifyRecoveryFinancialSources} from '../../src/tooling/recovery-financial-sources.ts';
import {verifyRecoveryBusinessTransfers} from '../../src/tooling/recovery-business-transfers.ts';
import {captureUnclassified174TestSource} from '../support/unclassified174-source-capture.mjs';
import {verifyUnclassified173RoundTrip} from '../support/unclassified173-roundtrip.mjs';
import {verifyUnclassified174CashAndTransferMutations} from '../support/unclassified174-source-checks.mjs';

assert.equal(process.env.CREST_ENV,'test');
assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
assert.equal(process.env.CREST_TEST_UNCLASSIFIED_FORWARD,undefined);
process.env.CREST_TEST_UNCLASSIFIED_FORWARD='174';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');

test('the complete financial verifier accepts populated174 through a restricted real backup login',{timeout:300000},async()=>{
 let baseline;
 const permissionsSql="SELECT p.oid::regprocedure::text AS signature,has_function_privilege('crest_finance_preview',p.oid,'EXECUTE') AS allowed FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY p.oid::regprocedure::text COLLATE \"C\"";
 await exerciseUnclassifiedMoneyWorkflow({installed174:true,afterBaseInstalled:async({admin})=>{baseline=new Map((await admin.query(permissionsSql)).rows.map(row=>[row.signature,row.allowed]));},afterWorkflow:async({admin,target,owner,sandbox})=>{
  const permissions=(await admin.query(permissionsSql)).rows;assert.equal(permissions.length,baseline.size);
  for(const row of permissions){assert(baseline.has(row.signature));if(!baseline.get(row.signature)&&row.allowed)await admin.query('REVOKE EXECUTE ON FUNCTION '+row.signature+' FROM crest_finance_preview');}
  assert.deepEqual((await admin.query(permissionsSql)).rows,permissions.map(row=>({...row,allowed:baseline.get(row.signature)})));
  const login='financial174_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
  await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');
  await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  const connection=new URL(target);assert.match(connection.pathname,/^\/crest_migrate_[a-f0-9]{16}$/);assert.equal(connection.hostname,'127.0.0.1');
  connection.username=login;connection.password=password;
  const client=new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});
  try{
   await client.connect();
   const history=(await client.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
   assert.equal((await verifyRecoveryBackupReader(client,history)).sourceSchemaVersion,174);
   await assert.rejects(client.query('UPDATE crest.customers SET id=id WHERE false'),{code:'42501'});
   const result=await withRecoveryBackupLease(client,owner.business,AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>{
    const directory='.local/unclassified174-financial-'+randomBytes(8).toString('hex');await mkdir(directory);const source=await captureUnclassified174TestSource(snapshot,owner.business,signal);await writeFile(directory+'/source.json',JSON.stringify(source));await writeFile('.local/unclassified174-financial-latest.json',JSON.stringify({directory,syntheticOnly:true,sourceSchemaVersion:174}));console.log(JSON.stringify(verifyUnclassified174CashAndTransferMutations(source)));
    try{await verifyRecoveryBusinessTransfers(snapshot,signal,'workspace167');}catch(error){console.log(JSON.stringify({businessSourceFrames:[...(error.stack??'').matchAll(/\/src\/([A-Za-z0-9_./-]+\.ts:\d+:\d+)/g)].map(match=>match[1]).slice(0,8)}));throw error;}
    try{await verifyRecoveryFinancialSources(snapshot,signal);}catch(error){console.log(JSON.stringify({sourceStage:error.stage??null,failure:error.name}));throw error;}
    try{return await captureRecoveryFinancialControls(snapshot,signal);}catch(error){
     console.log(JSON.stringify({financialStage:error.stage??null,failure:error.name}));throw error;
    }
   }));
   assert(result.value);assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events')).rows[0].count,51);
   console.log(JSON.stringify({completeFinancialCapturePassed:true,postedEvents:51,restrictedBackupLogin:true,normalRegistration:false}));
   const changed=(await admin.query("SELECT id,signed_cents::text AS cents,unclassified_money_item_id AS item,evidence_id FROM crest.money_movements WHERE unclassified_money_item_id IS NOT NULL ORDER BY id LIMIT 1")).rows[0];assert(changed);
   const item=(await admin.query('SELECT id,reason,resolution_assigned_actor_id,review_context,operation_id FROM crest.unclassified_money_items WHERE id=$1',[changed.item])).rows[0];
   const external=(await admin.query('SELECT id,signed_cents::text AS cents FROM crest.external_money_evidence WHERE id=$1',[changed.evidence_id])).rows[0];
   const operation=(await admin.query('SELECT id,payload_hash FROM crest_private.operations WHERE operation_id=$1',[item.operation_id])).rows[0];
   const cases=[
    {name:'changed_original_withdrawal_amount',table:'crest.money_movements',column:'signed_cents',type:'bigint',id:changed.id,before:changed.cents,after:(BigInt(changed.cents)-1n).toString()},
    {name:'changed_external_amount',table:'crest.external_money_evidence',column:'signed_cents',type:'bigint',id:external.id,before:external.cents,after:(BigInt(external.cents)-1n).toString()},
    {name:'changed_original_reason',table:'crest.unclassified_money_items',column:'reason',type:'text',id:item.id,before:item.reason,after:'Synthetic corrupted original reason'},
    {name:'changed_resolution_owner',table:'crest.unclassified_money_items',column:'resolution_assigned_actor_id',type:'uuid',id:item.id,before:item.resolution_assigned_actor_id,after:randomUUID(),constraintGuard:true},
    {name:'changed_review_identity_prefix',table:'crest.unclassified_money_items',column:'review_context',type:'jsonb',id:item.id,before:JSON.stringify(item.review_context),after:JSON.stringify({...item.review_context,externalEvidenceCount:item.review_context.externalEvidenceCount+1})},
    {name:'changed_original_operation_fingerprint',table:'crest_private.operations',column:'payload_hash',type:'text',id:operation.id,before:operation.payload_hash,after:'0'.repeat(64)},
   ];
   const replace=async(test,value)=>{await admin.query('BEGIN');try{await admin.query("SET LOCAL session_replication_role='replica'");await admin.query('UPDATE '+test.table+' SET "'+test.column+'"=$1::'+test.type+' WHERE id=$2',[value,test.id]);await admin.query('COMMIT');}catch(error){await admin.query('ROLLBACK');throw error;}};
   for(const test of cases){
    try{
     if(test.constraintGuard){await assert.rejects(replace(test,test.after),{code:'23514'});console.log(JSON.stringify({databaseConstraintRefused:test.name}));continue;}
     await replace(test,test.after);const probe=new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});await probe.connect();let stage=null;
     console.log(JSON.stringify({negativeCase:test.name}));
     await assert.rejects(withRecoveryBackupLease(probe,owner.business,AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>{try{return await captureRecoveryFinancialControls(snapshot,signal);}catch(error){stage=error.stage??null;throw error;}})),{message:'RECOVERY_BACKUP_LEASE_REVIEW_REQUIRED'});
     assert.equal(stage,'source_events','The financial source check itself must reject the changed record');
    }finally{await replace(test,test.before);}
   }
   const finalReader=new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});await finalReader.connect();
   const restored=await withRecoveryBackupLease(finalReader,owner.business,AbortSignal.timeout(120000),lease=>lease.capture((snapshot,signal)=>captureRecoveryFinancialControls(snapshot,signal)));
   const before=result.value.forRecoveryTools(),after=restored.value.forRecoveryTools();for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents'])assert.deepEqual(after[key],before[key]);
   console.log(JSON.stringify({financialSourceCorruptionsRefused:cases.filter(test=>!test.constraintGuard).length,databaseConstraintRefusals:cases.filter(test=>test.constraintGuard).length,originalFinancialTotalsRestored:true,productionActivation:false}));
   const roundtrip=await verifyUnclassified173RoundTrip({sandbox,target,successor174:true,afterRestore:async destination=>{
    const restoredConnection=new URL(destination);assert.equal(restoredConnection.hostname,'127.0.0.1');
    restoredConnection.username=login;restoredConnection.password=password;
    const reader=new pg.Client({connectionString:restoredConnection.toString(),options:'-c role=crest_backup_reader'});
    try{
     await reader.connect();const restoredHistory=(await reader.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
     assert.equal((await verifyRecoveryBackupReader(reader,restoredHistory)).sourceSchemaVersion,174);
     await assert.rejects(reader.query('UPDATE crest.customers SET id=id WHERE false'),{code:'42501'});
     const capture=await withRecoveryBackupLease(reader,owner.business,AbortSignal.timeout(120000),lease=>lease.capture((snapshot,signal)=>captureRecoveryFinancialControls(snapshot,signal)));
     const actual=capture.value.forRecoveryTools();for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents'])assert.deepEqual(actual[key],before[key]);
    }finally{await reader.end().catch(()=>{});}
   }});
   assert.equal(roundtrip.postedEventsRevalidated,51);assert.equal(roundtrip.allDeclaredRowsPreserved,true);
   console.log(JSON.stringify({actualDatabaseRestoreFinancialControlsPassed:true,restrictedRestoredLogin:true,postedEvents:51,independentHostVerified:false,completeBackup:false}));
  }finally{await client.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
 }});
});
