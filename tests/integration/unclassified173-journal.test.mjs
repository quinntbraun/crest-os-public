import assert from 'node:assert/strict';
import {test} from 'node:test';
import {unclassifiedJournalSql} from '../../src/tooling/recovery-unclassified-journal.ts';

assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
process.env.CREST_TEST_UNCLASSIFIED_CURRENT='173';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');

test('held173 independently matches every new posting line and rejects balanced but incorrect journals',{timeout:240000},async()=>{
 await exerciseUnclassifiedMoneyWorkflow({afterWorkflow:async({sandbox,target})=>{
  const client=await sandbox.connect(target);let sql=unclassifiedJournalSql;
  const relations=[...new Set([...sql.matchAll(/\bcrest\.([a-z_]+)/g)].map(match=>match[1]))];
  for(const relation of relations){await client.query('CREATE TEMP TABLE probe_'+relation+' AS SELECT * FROM crest.'+relation);await client.query('GRANT SELECT ON pg_temp.probe_'+relation+' TO crest_backup_reader');sql=sql.replaceAll('crest.'+relation,'pg_temp.probe_'+relation);}
  let checks=0;
  const check=async(mutation,valid)=>{
   await client.query('BEGIN');
   try{
    if(mutation)await client.query(mutation);
    await client.query('SET LOCAL ROLE crest_backup_reader');await client.query('SET TRANSACTION READ ONLY');
    const result=(await client.query(sql)).rows[0];assert.equal(result.valid,valid);if(!mutation){assert.equal(result.events,42);assert.equal(result.lines,84);}checks++;
   }finally{await client.query('ROLLBACK');}
  };
  const entry="(SELECT j.id FROM pg_temp.probe_journal_entries j JOIN pg_temp.probe_financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE e.template='P33' LIMIT 1)";
  await check(null,true);
  await check('UPDATE pg_temp.probe_journal_lines SET debit_cents=CASE WHEN debit_cents>0 THEN debit_cents+1 ELSE 0 END,credit_cents=CASE WHEN credit_cents>0 THEN credit_cents+1 ELSE 0 END WHERE entry_id='+entry,false);
  await check('UPDATE pg_temp.probe_journal_lines SET account_id=gen_random_uuid() WHERE entry_id='+entry,false);
  await check('UPDATE pg_temp.probe_journal_lines SET fixed_mapping_id=gen_random_uuid() WHERE fixed_mapping_id IS NOT NULL AND entry_id='+entry,false);
  await check('UPDATE pg_temp.probe_journal_lines SET money_movement_id=gen_random_uuid() WHERE money_movement_id IS NOT NULL AND entry_id='+entry,false);
  await check('UPDATE pg_temp.probe_journal_lines SET unclassified_money_item_id=NULL WHERE entry_id='+entry,false);
  await check("UPDATE pg_temp.probe_journal_lines SET purpose='unclassified_outflow_money' WHERE entry_id="+entry,false);
  await check('INSERT INTO pg_temp.probe_journal_lines SELECT * FROM pg_temp.probe_journal_lines WHERE entry_id='+entry+' LIMIT 1',false);
  await check('DELETE FROM pg_temp.probe_journal_lines WHERE entry_id='+entry,false);
  await check('UPDATE pg_temp.probe_journal_lines SET invoice_item_id=gen_random_uuid() WHERE entry_id='+entry,false);
  await check("UPDATE pg_temp.probe_unclassified_outflow_resolutions SET cause='debt_principal' WHERE cause='owner_distribution'",false);
  await check('DELETE FROM pg_temp.probe_unclassified_expense_resolutions',false);
  await check("UPDATE pg_temp.probe_capital_recognition_events SET action=CASE WHEN action='post' THEN 'reverse' ELSE 'post' END",false);
  await check('UPDATE pg_temp.probe_journal_entries SET event_id=gen_random_uuid() WHERE id='+entry,false);
  await check('UPDATE pg_temp.probe_journal_entries SET entry_sequence=2 WHERE id='+entry,false);
  console.log(JSON.stringify({events:42,lines:84,postingChecks:checks,balancedWrongAmountRefused:true,typedPostingLinesVerified:true,restrictedRoleSelect:true,fullFinancialInterpretationVerified:false,completeBackup:false}));
 }});
});
