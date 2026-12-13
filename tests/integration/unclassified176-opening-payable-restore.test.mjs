import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {assembleCurrentAccounting175} from '../../scripts/assemble-current-accounting175.mjs';
import {assembleResolutionReference176} from '../../scripts/assemble-resolution-reference176.mjs';
import {seedOpeningPayableWithdrawal176,verifyOpeningPayableWithdrawal176} from '../support/opening-payable-withdrawal176.mjs';
import {saveUnclassifiedPayable} from '../../src/bookkeeping/unclassified-payable-command.ts';
import {readUnclassifiedTransferHistory} from '../../src/bookkeeping/unclassified-transfer-history.ts';
import {verifyUnclassified173RoundTrip} from '../support/unclassified173-roundtrip.mjs';
assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_FORWARD,undefined);process.env.CREST_TEST_UNCLASSIFIED_FORWARD='174';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');
test('held176 preserves posted opening supplier applications and exact corrections through a complete database restore',{timeout:300000},async()=>{
 let baseline;const permissions="SELECT p.oid::regprocedure::text AS signature,has_function_privilege('crest_finance_preview',p.oid,'EXECUTE') AS allowed FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY p.oid::regprocedure::text";
 await exerciseUnclassifiedMoneyWorkflow({installed174:true,afterBaseInstalled:async({admin})=>{baseline=new Map((await admin.query(permissions)).rows.map(row=>[row.signature,row.allowed]));},afterWorkflow:async({sandbox,target,admin,finance,web,owner:previous})=>{
  for(const row of(await admin.query(permissions)).rows){assert(baseline.has(row.signature));if(!baseline.get(row.signature)&&row.allowed)await admin.query('REVOKE EXECUTE ON FUNCTION '+row.signature+' FROM crest_finance_preview');}
  for(const compile of[assembleCurrentAccounting175,assembleResolutionReference176]){const next=await compile();await sandbox.applyHeldSql(admin,next.sql+"\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES('"+next.migrationVersion+"','"+next.migrationName+"');");}
  const owner=await seedOpeningPayableWithdrawal176({admin,finance,web,owner:previous,withdrawalCents:'100'}),tx=async work=>{await finance.query('BEGIN');try{const result=await work();await finance.query('COMMIT');return result;}catch(error){await finance.query('ROLLBACK');throw error;}},query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
  const item=(await admin.query('SELECT id FROM crest.unclassified_money_items WHERE business_id=$1',[owner.business])).rows[0].id,payable=(await admin.query("SELECT id FROM crest.supplier_payables WHERE business_id=$1 AND opening_cutover_id IS NOT NULL AND gross_cents=2000",[owner.business])).rows[0].id;
  const beforeMoney=(await admin.query('SELECT count(*)::int AS count FROM crest.money_movements WHERE business_id=$1',[owner.business])).rows[0].count;
  async function prepare(parent){
   const source=(await admin.query('SELECT crest_private.supplier_payable_capacity_context($1,$2,NULL) AS result',[owner.business,payable])).rows[0].result,history=await tx(()=>readUnclassifiedTransferHistory(query,owner.auth(),owner.business,owner.epoch,item));
   return{schemaVersion:1,businessId:owner.business,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,resolutionId:randomUUID()},itemId:item,action:parent?'reverse':'classify',cents:'41',effectiveOn:'2026-06-02',expectedGeneration:'0',payableId:payable,payableHistorySha256:source.sourceSha256,expectedPayableCents:source.remainingCents,historySha256:history.historySha256,expectedRevision:history.revision,reversesId:parent?.receipt.resolutionId??null,originalSourceSha256:parent?.receipt.sourceSha256??null,evidence:{reference:'Synthetic exact opening supplier match or correction',sha256:'c'.repeat(64)},reason:'Synthetic explicitly reviewed opening supplier match with no repeated cash or expense'};
  }
  for(let cycle=0;cycle<2;cycle++){
   const body=await prepare(null),saved=await tx(()=>saveUnclassifiedPayable(query,owner.auth(),owner.business,owner.epoch,body));assert.equal(saved.state,'committed');assert.deepEqual(await tx(()=>saveUnclassifiedPayable(query,owner.auth(),owner.business,owner.epoch,body)),saved);
   const correction=await prepare(saved),reversed=await tx(()=>saveUnclassifiedPayable(query,owner.auth(),owner.business,owner.epoch,correction));assert.equal(reversed.state,'committed');assert.deepEqual(await tx(()=>saveUnclassifiedPayable(query,owner.auth(),owner.business,owner.epoch,correction)),reversed);
  }
  assert.equal((await admin.query('SELECT count(*)::int AS count FROM crest.money_movements WHERE business_id=$1',[owner.business])).rows[0].count,beforeMoney);await verifyOpeningPayableWithdrawal176({admin,owner});
  const proof=await verifyUnclassified173RoundTrip({sandbox,target,resolutionReference176:true,afterRestore:async destination=>{const restored=await sandbox.connect(destination);try{await verifyOpeningPayableWithdrawal176({admin:restored,owner});}finally{await restored.end();}}});
  assert.equal(proof.postedEventsRevalidated,57);assert.equal(proof.allDeclaredRowsPreserved,true);assert.equal(proof.allDatabaseTablesPreserved,true);assert.equal(proof.routines.routineCount,2100);assert.equal(proof.completeBackup,false);assert.equal(proof.productionActivation,false);
  console.log(JSON.stringify({openingSupplierRestore:true,declaredSources:252,postedEvents:57,originalOpeningAndPayableControlPreserved:true,duplicateOperationsDoNotPost:true,independentHostVerified:false,completeBackup:false,productionActivation:false}));
 }});
});
