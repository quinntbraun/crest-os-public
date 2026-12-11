import assert from 'node:assert/strict';
import {test} from 'node:test';
import {unclassified173FinancialRootsSql,verifyRecoveryUnclassified173Sources} from '../../src/tooling/recovery-unclassified173-sources.ts';

assert.equal(process.env.CREST_ENV,'test');
assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
process.env.CREST_TEST_UNCLASSIFIED_CURRENT='173';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');

test('proposed173 source roots survive component grouping and reject broken event and dispatch links under the read-only backup role',{timeout:240000},async()=>{
 await exerciseUnclassifiedMoneyWorkflow({afterWorkflow:async({sandbox,target})=>{
  const client=await sandbox.connect(target);let phase='clone';
  try{
  const relations=['unclassified_money_items','unclassified_outflow_resolutions','capital_recognition_events','financial_events','business_transfer_legs','unclassified_transfer_dispatch_resolutions'];
  let sql=unclassified173FinancialRootsSql;
  for(const name of relations){
   await client.query('CREATE TEMP TABLE probe_'+name+' AS SELECT * FROM crest.'+name);
   await client.query('GRANT SELECT ON pg_temp.probe_'+name+' TO crest_backup_reader');
   sql=sql.replaceAll('crest.'+name,'pg_temp.probe_'+name);
  }
  const eventCount=(await client.query('SELECT count(*)::int AS n FROM pg_temp.probe_financial_events')).rows[0].n;
  phase='eventCount';assert.equal(eventCount,51);
  const check=async(mutation,expected)=>{
   await client.query('BEGIN');
   try{
    phase='mutation';if(mutation)await client.query(mutation);
    phase='backupRole';
    await client.query('SET LOCAL ROLE crest_backup_reader');
    await client.query('SET TRANSACTION READ ONLY');
    phase='query';assert.equal((await client.query(sql)).rows[0].valid,expected);
   }finally{await client.query('ROLLBACK');}
  };
  await check(null,true);
  await check("INSERT INTO pg_temp.probe_unclassified_outflow_resolutions SELECT (jsonb_populate_record(NULL::pg_temp.probe_unclassified_outflow_resolutions,to_jsonb(r)||jsonb_build_object('id',gen_random_uuid(),'component_sequence',999))).* FROM pg_temp.probe_unclassified_outflow_resolutions r LIMIT 1",true);
  await check("DELETE FROM pg_temp.probe_financial_events WHERE template='P33'",false);
  await check("DELETE FROM pg_temp.probe_unclassified_outflow_resolutions",false);
  await check("UPDATE pg_temp.probe_capital_recognition_events SET business_id=gen_random_uuid()",false);
  await check("UPDATE pg_temp.probe_financial_events SET unclassified_money_item_id=NULL WHERE template='P33'",false);
  await check("UPDATE pg_temp.probe_financial_events SET template_version=2 WHERE template='P34'",false);
  await check("INSERT INTO pg_temp.probe_capital_recognition_events SELECT * FROM pg_temp.probe_capital_recognition_events LIMIT 1",false);
  await check("DELETE FROM pg_temp.probe_unclassified_transfer_dispatch_resolutions",false);
  await check("UPDATE pg_temp.probe_business_transfer_legs SET unclassified_dispatch_resolution_id=NULL WHERE unclassified_dispatch_resolution_id IS NOT NULL",false);
  await check("UPDATE pg_temp.probe_unclassified_money_items SET kind='inflow'",false);
  await assert.rejects(()=>verifyRecoveryUnclassified173Sources({},AbortSignal.timeout(1000)),{message:'RECOVERY_UNCLASSIFIED173_SOURCES_REVIEW_REQUIRED'});
  console.log(JSON.stringify({postedEvents:eventCount,sourceRootChecks:11,backupRoleSelect:true,financialExecuteGranted:false,normalRecoveryAdmission:false,completeBackup:false}));
  }catch(error){console.log(JSON.stringify({rootPhase:phase,code:/^[A-Z0-9]{5}$/.test(error.code??'')?error.code:null,assertion:error.name==='AssertionError'?{actual:error.actual,expected:error.expected}:null}));throw error;}
 }});
});
