import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
assert.equal(process.env.CREST_ENV,'test');
assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
assert(process.env.CREST_TEST_UNCLASSIFIED_FORWARD===undefined||process.env.CREST_TEST_UNCLASSIFIED_FORWARD==='174');
process.env.CREST_TEST_UNCLASSIFIED_FORWARD='174';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');
test('successor174 retains the complete transaction-resolution workflow after a genuine CLI upgrade',{timeout:300000},async()=>{
 let proof;
 await exerciseUnclassifiedMoneyWorkflow({installed174:true,afterWorkflow:async({admin,owner})=>{
  const row=(await admin.query("SELECT (SELECT count(*)::integer FROM supabase_migrations.schema_migrations) AS migrations,(SELECT count(*)::integer FROM crest.financial_events WHERE business_id=$1) AS events",[owner.business])).rows[0];
  assert.equal(row.migrations,174);assert.equal(row.events,51);
  proof={schemaVersion:174,fullRetainedWorkflowPassed:true,postedEvents:row.events,originalFinancialFragmentsChanged:false,registered:false,productionActivation:false,completeBackup:false};
 }});
 assert(proof);const directory='.local/unclassified174-workflow-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,...proof}));
});
