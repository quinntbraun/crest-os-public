import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {normalizeUnclassified173SchemaPresentation} from '../../src/tooling/unclassified173-schema-normalization.ts';
import {captureUnclassifiedInflowReturnReferences,captureUnclassifiedInflowReturnInventory} from '../../src/tooling/recovery-unclassified-inflow-return-inventory.ts';
import {recoverUnclassifiedInflowReturn} from '../../src/bookkeeping/unclassified-inflow-return-command.ts';
import {inventory,postgresTool} from './recovery-drill.mjs';

// Synthetic same-cluster rehearsal. It never grants normal runtime admission.
export async function verifyUnclassifiedInflowReturnRoundtrip({sandbox,target,admin,owner,requests,absentRequests,rootId,expectedMoneyCents}){
 assert.equal(process.env.CREST_ENV,'test');let phase='close_test_grants',created=false;const login='return_restore_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
 const signatures=[
  'crest_commands.record_fictional_unclassified_inflow(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
  'crest_commands.read_fictional_unclassified_money_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,date)',
  'crest_commands.read_fictional_unclassified_inflow_return_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,date,text,bigint,uuid)',
  'crest_commands.record_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
  'crest_commands.lookup_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'];
 const originals=async client=>{
  const result=[];for(const body of [...requests,...absentRequests]){
   await client.query('BEGIN');try{const query=async(sql,args)=>(await client.query(sql,args)).rows[0].result;result.push(await recoverUnclassifiedInflowReturn(query,owner.auth(),owner.business,owner.epoch,body));await client.query('COMMIT');}catch(error){await client.query('ROLLBACK');throw error;}
  }return result;
 };
 const financial=async client=>{const events=(await client.query('SELECT business_id,id FROM crest.financial_events ORDER BY business_id,id')).rows;assert.equal(events.length,5);for(const event of events)await client.query('SELECT crest_private.verify_finance_event_posting($1,$2)',[event.business_id,event.id]);assert.equal((await client.query('SELECT sum(signed_cents)::text AS cents FROM crest.money_movements WHERE business_id=$1',[owner.business])).rows[0].cents,expectedMoneyCents);assert.equal((await client.query('SELECT cents::text AS cents FROM crest.funding_origins WHERE id=$1',[rootId])).rows[0].cents,'1000');return events.length;};
 try{
  for(const signature of signatures)await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_finance_preview');
  const beforeOriginals=await originals(admin);assert(beforeOriginals.slice(0,requests.length).every(value=>value.state==='committed'));assert(beforeOriginals.slice(requests.length).every(value=>value.state==='absent'));
  const eventCount=await financial(admin),migrations=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');created=true;await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  const observe=async(url,makeDump=false)=>{
   const connection=new URL(url);connection.username=login;connection.password=password;
   const client=new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});await client.connect();
   try{await verifyRecoveryBackupReader(client,migrations);for(const signature of signatures)assert.equal((await client.query("SELECT has_function_privilege(current_user,$1,'EXECUTE') AS allowed",[signature])).rows[0].allowed,false);
    let rawSchema;const originalQuery=client.query.bind(client);client.query=async(...args)=>{const value=await originalQuery(...args);if(String(args[0]).startsWith('WITH namespaces AS'))rawSchema=structuredClone(value.rows);return value;};
    return (await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>{let captureStage='inventory';try{
     const captured=await captureUnclassifiedInflowReturnInventory(snapshot,signal);captureStage='references';const references=await captureUnclassifiedInflowReturnReferences(snapshot,signal);captureStage='routines';const routines=await captureRecoveryRoutineCatalog(snapshot,signal);captureStage='schema';const schema=await captureRecoverySchemaCatalog(snapshot,signal,'unclassifiedInflowReturn');captureStage='tables';const tables=await inventory(snapshot);captureStage='history';const history=(await snapshot.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
     captureStage='identity';
     assert.equal(captured.sourceCount,253);assert.equal(captured.sources.find(source=>source.source==='crest.unclassified_inflow_returns').rows,4);assert.equal(references.length,1095);assert.equal(routines.routineCount,2098);assert.equal(routines.sha256,'77074650a0bbe91093ec924792f8be558d44b261410182c9b33f76fcec3641a0');assert.equal(schema.objectCount,20976);
     if(makeDump){captureStage='protection_tampering';
      const alteredRls=structuredClone(rawSchema);alteredRls.find(row=>row.kind==='relation'&&row.name==='crest.unclassified_inflow_returns').definition.forceRowSecurity=false;
      assert.notEqual((await normalizeUnclassified173SchemaPresentation(snapshot,alteredRls,signal,'unclassifiedInflowReturn')).sha256,schema.sha256);
      const alteredGrant=structuredClone(rawSchema);alteredGrant.find(row=>row.kind==='relation'&&row.name==='crest.unclassified_inflow_returns').definition.grants.push([false,'crest_web','crest_schema_owner','SELECT',false]);
      assert.notEqual((await normalizeUnclassified173SchemaPresentation(snapshot,alteredGrant,signal,'unclassifiedInflowReturn')).sha256,schema.sha256);
      const alteredRetention=structuredClone(rawSchema);alteredRetention.find(row=>row.kind==='trigger'&&row.name==='crest.unclassified_inflow_returns.retained_update').definition.enabled='D';
      assert.notEqual((await normalizeUnclassified173SchemaPresentation(snapshot,alteredRetention,signal,'unclassifiedInflowReturn')).sha256,schema.sha256);
      const alteredPolicy=structuredClone(rawSchema),policy=alteredPolicy.find(row=>row.kind==='policy'&&String(row.definition.check).includes("'finance.unclassified_inflow.retire'"));assert(policy);policy.definition.roles=['PUBLIC'];
      await assert.rejects(()=>normalizeUnclassified173SchemaPresentation(snapshot,alteredPolicy,signal,'unclassifiedInflowReturn'));
      await assert.rejects(()=>normalizeUnclassified173SchemaPresentation(snapshot,rawSchema.slice(1),signal,'unclassifiedInflowReturn'));
     }
     captureStage='dump';const dump=makeDump?await postgresTool('pg_dump',connection.toString(),['--role','crest_backup_reader','--format=custom','--no-tablespaces','--snapshot',snapshot.id]):null;
     return {captured,references,routines,schema,tables,history,dump};
     }catch(error){console.error(JSON.stringify({inflowReturnCaptureStage:captureStage,name:/^[A-Za-z]{1,50}$/.test(error.name??'')?error.name:null,stage:/^[a-z_]{1,50}$/.test(error.stage??'')?error.stage:null}));throw error;}
    }))).value;
   }finally{await client.end().catch(()=>{});}
  };
  phase='capture';const before=await observe(target,true);phase='restore';const restored=await sandbox.database();await postgresTool('pg_restore',restored,['--clean','--if-exists','--exit-on-error','--single-transaction'],before.dump);
  phase='compare';const after=await observe(restored);for(const key of ['captured','references','routines','schema','tables','history'])assert.deepEqual(after[key],before[key],key+' must survive actual restoration');
  phase='restored_financial_and_originals';const restoredAdmin=await sandbox.connect(restored);assert.equal(await financial(restoredAdmin),eventCount);assert.deepEqual(await originals(restoredAdmin),beforeOriginals);
  const result={profile:'crest.held-inflow-return-populated-roundtrip.v1',sources:253,foreignKeys:1095,returnRecords:4,postedEventsVerified:eventCount,committedOriginals:requests.length,absentOriginals:absentRequests.length,actualRestrictedLogin:true,restrictedRoleDump:true,csvRoundtrip:true,allTableFingerprintsPreserved:true,migrationHistoryPreserved:true,newTableRlsCompared:true,newTableGrantsCompared:true,retentionTriggerCompared:true,alteredKnownPolicyRefused:true,missingCatalogObjectRefused:true,routineCatalog:after.routines,schemaCatalog:after.schema,actualPgDumpRestore:true,sameCluster:true,independentHost:false,closedRoleRecreation:false,normalRecoveryAdmission:false,completeBackup:false};
  const directory='.local/inflow-return-populated-restore-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({directory,...result}));return result;
 }catch(error){console.error(JSON.stringify({inflowReturnRoundtripPhase:phase,code:/^[A-Z0-9]{5}$/.test(error.code??'')?error.code:null}));throw error;}finally{if(created)await admin.query('DROP ROLE "'+login+'"');}
}
