import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import pg from 'pg';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {unclassifiedInflowJournalSql,verifyUnclassifiedInflowJournal} from '../../src/tooling/recovery-unclassified-inflow-journal.ts';
import {postgresTool} from './recovery-drill.mjs';

export async function exerciseUnclassifiedInflowJournal({sandbox,target,admin}){
 const login='inflow_journal_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let reader,created=false;
 try{
  await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');created=true;
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  const migrations=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  const observe=async(url,makeDump=false)=>{
   const connection=new URL(url);connection.username=login;connection.password=password;
   reader=new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});await reader.connect();
   try{
    await verifyRecoveryBackupReader(reader,migrations);
    return(await withRecoveryBackupLease(reader,randomUUID(),AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>({
     evidence:await verifyUnclassifiedInflowJournal(snapshot,signal),
     dump:makeDump?await postgresTool('pg_dump',connection.toString(),['--role','crest_backup_reader','--format=custom','--no-tablespaces','--snapshot',snapshot.id]):null,
    })))).value;
   }finally{await reader.end();reader=null;}
  };
  const before=await observe(target,true),restored=await sandbox.database();
  await postgresTool('pg_restore',restored,['--clean','--if-exists','--exit-on-error','--single-transaction'],before.dump);
  const after=await observe(restored);assert.deepEqual(after.evidence,before.evidence);
  assert.deepEqual(before.evidence,{events:5,lines:10,deposits:1,returns:2,bankRecredits:2,expectedPostingLinesVerified:true,fullFinancialInterpretationVerified:false,completeBackup:false});
  const client=await sandbox.connect(target);let sql=unclassifiedInflowJournalSql;
  const relations=[...new Set([...sql.matchAll(/\bcrest\.([a-z_]+)/g)].map(match=>match[1]))];
  for(const relation of relations){await client.query('CREATE TEMP TABLE probe_'+relation+' AS SELECT * FROM crest.'+relation);await client.query('GRANT SELECT ON pg_temp.probe_'+relation+' TO crest_backup_reader');sql=sql.replaceAll('crest.'+relation,'pg_temp.probe_'+relation);}
  let checks=0;
  const check=async(mutation,valid)=>{
   await client.query('BEGIN');try{
    if(mutation)await client.query(mutation);
    await client.query('SET LOCAL ROLE crest_backup_reader');await client.query('SET TRANSACTION READ ONLY');
    const result=(await client.query(sql)).rows[0];assert.equal(result.valid,valid);checks++;
   }finally{await client.query('ROLLBACK');}
  };
  const entry=kind=>"(SELECT j.id FROM pg_temp.probe_journal_entries j JOIN "+(kind==='deposit'?"pg_temp.probe_unclassified_money_items s ON(s.business_id,s.event_id)=(j.business_id,j.event_id) WHERE s.kind='inflow'":"pg_temp.probe_unclassified_inflow_returns s ON(s.business_id,s.event_id)=(j.business_id,j.event_id) WHERE s.action='"+kind+"'")+" LIMIT 1)";
  await check(null,true);
  for(const kind of ['deposit','return','bank_recredit']){
   const selected=entry(kind);
   await check('UPDATE pg_temp.probe_journal_lines SET debit_cents=CASE WHEN debit_cents>0 THEN debit_cents+1 ELSE 0 END,credit_cents=CASE WHEN credit_cents>0 THEN credit_cents+1 ELSE 0 END WHERE entry_id='+selected,false);
   await check('UPDATE pg_temp.probe_journal_lines SET debit_cents=credit_cents,credit_cents=debit_cents WHERE entry_id='+selected,false);
   await check('UPDATE pg_temp.probe_journal_lines SET account_id=gen_random_uuid() WHERE entry_id='+selected,false);
  }
  const selected=entry('return');
  await check('UPDATE pg_temp.probe_journal_lines SET fixed_mapping_id=gen_random_uuid() WHERE fixed_mapping_id IS NOT NULL AND entry_id='+selected,false);
  await check('UPDATE pg_temp.probe_journal_lines SET money_movement_id=gen_random_uuid() WHERE money_movement_id IS NOT NULL AND entry_id='+selected,false);
  await check('UPDATE pg_temp.probe_journal_lines SET unclassified_money_item_id=NULL WHERE entry_id='+selected,false);
  await check("UPDATE pg_temp.probe_journal_lines SET purpose='unclassified_inflow_clearing' WHERE entry_id="+selected,false);
  await check('INSERT INTO pg_temp.probe_journal_lines SELECT * FROM pg_temp.probe_journal_lines WHERE entry_id='+selected+' LIMIT 1',false);
  await check('DELETE FROM pg_temp.probe_journal_lines WHERE entry_id='+selected,false);
  await check('UPDATE pg_temp.probe_journal_lines SET invoice_item_id=gen_random_uuid() WHERE entry_id='+selected,false);
  await check('UPDATE pg_temp.probe_journal_entries SET entry_sequence=2 WHERE id='+selected,false);
  await check('UPDATE pg_temp.probe_journal_entries SET event_id=gen_random_uuid() WHERE id='+selected,false);
  await check("UPDATE pg_temp.probe_unclassified_inflow_returns SET action='unsupported' WHERE action='return'",false);
  await check("DELETE FROM pg_temp.probe_unclassified_inflow_returns WHERE action='bank_recredit'",false);
  await check('UPDATE pg_temp.probe_money_movements SET signed_cents=-signed_cents',false);
  await check("UPDATE pg_temp.probe_account_mapping_versions SET purpose='service_revenue' WHERE purpose='unidentified_inflow'",false);
  await check('UPDATE pg_temp.probe_financial_events SET template_version=2 WHERE template=\'P35\'',false);
  await check('UPDATE pg_temp.probe_unclassified_inflow_returns SET funding_origin_id=gen_random_uuid()',false);
  await check('DELETE FROM pg_temp.probe_funding_origins',false);
  assert.equal((await admin.query(unclassifiedInflowJournalSql)).rows[0].valid,true);
  const result={events:5,lines:10,postingChecks:checks,actualRestrictedLogin:true,liveSnapshotVerified:true,actualPgDumpRestore:true,sameCluster:true,temporaryCopiesOnly:true,originalPostingPreserved:true,fullFinancialInterpretationVerified:false,completeBackup:false};console.log(JSON.stringify(result));return result;
 }finally{await reader?.end().catch(()=>{});if(created)await sandbox.admin.query('DROP ROLE "'+login+'"');}
}
