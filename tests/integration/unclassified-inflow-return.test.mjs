import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {assembleUnclassifiedInflowReturn} from '../../scripts/assemble-unclassified-inflow-return.mjs';
import {reviewUnclassifiedMoney} from '../../src/bookkeeping/unclassified-money-source.ts';
import {saveUnclassifiedInflow} from '../../src/bookkeeping/unclassified-inflow-command.ts';
import {saveUnclassifiedInflowReturn,recoverUnclassifiedInflowReturn} from '../../src/bookkeeping/unclassified-inflow-return-command.ts';
import {readUnclassifiedInflowReturnPreparation} from '../../src/bookkeeping/unclassified-inflow-return-source.ts';

assert.equal(process.env.CREST_ENV,'test');
export async function exerciseUnclassifiedInflowReturn({afterWorkflow,currentInstallation,afterDeposit}={}){
 let cluster,sandbox;let stage='setup';
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  let assembly;
  if(currentInstallation){
    await sandbox.apply(target,await sandbox.prefix(176));
    const current=await currentInstallation(sandbox,admin,target);
    assembly={sha256:current.migration.sha256};
  }else{
    await sandbox.apply(target,await sandbox.prefix(172));
    const staged=await stageUnclassified173(sandbox);
    await sandbox.apply(target,staged.directory);
    assembly=await assembleUnclassifiedInflowReturn();await sandbox.applyHeldSql(admin,assembly.sql);
  }
  const signatures=[
   'crest_commands.record_fictional_unclassified_inflow(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
   'crest_commands.read_fictional_unclassified_money_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,date)',
   'crest_commands.read_fictional_unclassified_inflow_return_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,date,text,bigint,uuid)',
   'crest_commands.record_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
   'crest_commands.lookup_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'];
  for(const signature of signatures){
    for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview']){
      const result=await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature]);
      assert.equal(result.rows[0].allowed,role==='crest_finance_preview'&&Boolean(currentInstallation));
    }
    if(!currentInstallation)await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');
  }
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id,owner=await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  await admin.query("INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin) SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1",[owner.business,owner.actor]);
  const tx=async work=>{await finance.query('BEGIN');try{const result=await work();await finance.query('COMMIT');return result;}catch(error){await finance.query('ROLLBACK');throw error;}};
  const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result,auth=()=>[...owner.auth(),owner.epoch];
  const call=async(name,args)=>query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS result',args);
  const save=async(name,args)=>tx(async()=>{const result=await call(name,args);assert.equal(result.state,'committed');return result.receipt;});
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS day")).rows[0].day,accountId=randomUUID(),clearingId=randomUUID(),channelId=randomUUID();
  for(const [id,code,accountType,normalSide,controlKind,reportRole]of [[accountId,'1000','asset','debit','bank','money'],[clearingId,'2390','liability','credit','unidentified_inflow','unidentified_inflow']])await save('save_finance_account',[...auth(),randomUUID(),1,id,'0',{identity:{code,accountType,normalSide,controlKind,reportRole},name:'Synthetic incoming return '+code,active:true,reason:null}]);
  await save('approve_fixed_finance_mapping',[...auth(),randomUUID(),'unidentified_inflow','0',clearingId,month,'Synthetic owner-reviewed incoming control']);
  await save('save_money_channel',[...auth(),randomUUID(),channelId,'0',{identity:{accountId,kind:'bank',ownershipScope:'dedicated_business',providerNamespace:'synthetic_inflow_return',maskedSuffix:'1234'},label:'Synthetic verified incoming bank',effectiveFrom:month,ownershipEvidence:'Synthetic verified dedicated business account',openingState:'verified_zero',openingOn:month,openingCents:'0',openingEvidence:'Synthetic independently verified zero',active:true,reason:'Synthetic return workflow setup'}]);
  await save('configure_fictional_invoice_setup',[...auth(),randomUUID(),{kind:'accounting_period',startsOn:month,reason:'Synthetic owner-reviewed period'}]);
  const evidence={reference:'Synthetic independently confirmed bank evidence',sha256:'a'.repeat(64)};
  const draft={schemaVersion:1,businessId:owner.business,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,itemId:randomUUID(),fundingOriginId:randomUUID()},kind:'inflow',actualOn:month,channel:{channelId,version:'1'},cents:'1000',externalEvidence:{envelopeId:randomUUID(),identity:{namespace:'SyntheticBankTxn',id:randomUUID()},rawReference:'Synthetic unidentified actual bank deposit',confirmedOn:month,signedCents:'1000',providerStatus:'confirmed',evidence},approval:{actorId:owner.actor,evidence},resolutionTask:{taskId:randomUUID(),assignedActorId:owner.actor,dueOn:month,reason:'Synthetic owner investigation'},reason:'Synthetic actual deposit awaiting economic classification'};
  stage='deposit';const plan=await tx(()=>reviewUnclassifiedMoney(query,owner.auth(),owner.business,owner.epoch,draft));const initial=await tx(()=>saveUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,{...draft,sourceSha256:plan.sourceSha256}));assert.equal(initial.state,'committed');
  const context=async(action,cents,parent=null,on=month)=>tx(()=>readUnclassifiedInflowReturnPreparation(query,owner.auth(),owner.business,owner.epoch,{itemId:draft.reference.itemId,fundingOriginId:draft.reference.fundingOriginId,channelId,effectiveOn:on,action,cents,reversesId:parent}));
  const prepare=async(action,cents,parent=null,on=month)=>{const c=await context(action,cents,parent,on);return {schemaVersion:1,businessId:owner.business,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,returnId:randomUUID(),moneyMovementId:randomUUID()},itemId:draft.reference.itemId,fundingOriginId:draft.reference.fundingOriginId,action,cents,effectiveOn:on,channel:{channelId,version:'1'},expectedRevision:c.revision,sourceSha256:c.sourceSha256,rangeSelectionSha256:c.selection.sha256,reversesId:parent,originalSourceSha256:c.parent?.sourceSha256??null,externalEvidence:{envelopeId:randomUUID(),identity:{namespace:'SyntheticBankTxn',id:randomUUID()},rawReference:'Synthetic independently documented '+action,confirmedOn:on,signedCents:action==='return'?'-'+cents:cents,providerStatus:'confirmed',evidence},confirmation:{kind:action==='return'?'mistaken_incoming':'linked_bank_recredit',confirmed:true,evidence},approval:{actorId:owner.actor,evidence},reason:'Synthetic owner-confirmed '+action};};
  const record=body=>tx(()=>saveUnclassifiedInflowReturn(query,owner.auth(),owner.business,owner.epoch,body));
  const recover=body=>tx(()=>recoverUnclassifiedInflowReturn(query,owner.auth(),owner.business,owner.epoch,body));
  if(afterDeposit){
    stage='identification';
    return await afterDeposit({sandbox,target,admin,web,finance,owner,query,auth,call,save,tx,
      month,accountId,clearingId,channelId,evidence,draft,initial,prepare,record,recover});
  }
  const footprint=async()=>{const result=[];for(const source of ['unclassified_money_items','unclassified_inflow_returns','funding_origins','funding_partitions','financial_events','money_movements','journal_entries','journal_lines'])result.push({source,rows:(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest.'+source+' t ORDER BY to_jsonb(t)::text')).rows});return result;};
  const balances=async cents=>{assert.equal((await admin.query('SELECT sum(signed_cents)::text AS n FROM crest.money_movements WHERE business_id=$1',[owner.business])).rows[0].n,cents);assert.equal((await admin.query('SELECT sum(credit_cents-debit_cents)::text AS n FROM crest.journal_lines WHERE(business_id,account_id)=($1,$2)',[owner.business,clearingId])).rows[0].n,cents);};
  stage='return';const returned=await prepare('return','300');assert.equal((await recover(returned)).state,'absent');const saved=await record(returned);assert.equal(saved.state,'committed');assert.deepEqual(saved.receipt.ranges,[{offsetCents:'0',cents:'300'}]);assert.equal(saved.receipt.unidentifiedCents,'700');await balances('700');
  stage='duplicate';const posted=await footprint();assert.deepEqual(await record(returned),saved);assert.deepEqual(await recover(returned),saved);assert.deepEqual(await footprint(),posted);assert.equal((await record({...returned,reason:'Synthetic changed submitted body'})).state,'conflict');assert.deepEqual(await footprint(),posted);
  stage='capacity';await assert.rejects(context('return','701'),{code:'23514',message:'UNCLASSIFIED_INFLOW_RETURN_CAPACITY_REQUIRED'});assert.deepEqual(await footprint(),posted);
  stage='stale';const stale=await prepare('return','10');const recredit=await prepare('bank_recredit','100',saved.receipt.returnId);const credited=await record(recredit);assert.equal(credited.state,'committed');assert.deepEqual(credited.receipt.ranges,[{offsetCents:'0',cents:'100'}]);assert.equal(credited.receipt.unidentifiedCents,'800');await balances('800');
  const afterCredit=await footprint();await assert.rejects(record(stale),{code:'40001',message:'UNCLASSIFIED_INFLOW_RETURN_SOURCE_CHANGED'});assert.deepEqual(await footprint(),afterCredit);assert.deepEqual(await recover(returned),saved);assert.deepEqual(await record(recredit),credited);assert.deepEqual(await recover(recredit),credited);
  stage='parent capacity';await assert.rejects(context('bank_recredit','201',saved.receipt.returnId),{code:'23514',message:'UNCLASSIFIED_INFLOW_RETURN_CAPACITY_REQUIRED'});assert.deepEqual(await footprint(),afterCredit);
  stage='duplicate bank evidence';const duplicate=await prepare('return','10');duplicate.externalEvidence.identity=structuredClone(returned.externalEvidence.identity);await assert.rejects(record(duplicate),{code:'23505'});assert.deepEqual(await footprint(),afterCredit);
  stage='late rollback';const aborted=await prepare('return','10');await finance.query('BEGIN');try{assert.equal((await saveUnclassifiedInflowReturn(query,owner.auth(),owner.business,owner.epoch,aborted)).state,'committed');await finance.query('SET CONSTRAINTS ALL IMMEDIATE');}finally{await finance.query('ROLLBACK');}assert.deepEqual(await footprint(),afterCredit);assert.equal((await recover(aborted)).state,'absent');
  stage='journal tampering';const tampered=await prepare('return','10');await admin.query('BEGIN');try{
   const result=(await admin.query('SELECT crest_commands.record_fictional_unclassified_inflow_return('+auth().map((_,i)=>'$'+(i+1)).join(',')+',$10,$11) AS result',[...auth(),tampered.reference.operationId,JSON.stringify(tampered)])).rows[0].result;assert.equal(result.state,'committed');
   await admin.query("INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id) SELECT business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id FROM crest.journal_lines WHERE purpose='unclassified_inflow_return_clearing' AND entry_id=(SELECT id FROM crest.journal_entries WHERE event_id=$1) UNION ALL SELECT business_id,entry_id,account_id,purpose,credit_cents,debit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id FROM crest.journal_lines WHERE purpose='unclassified_inflow_return_clearing' AND entry_id=(SELECT id FROM crest.journal_entries WHERE event_id=$1)",[result.receipt.eventId]);
   await assert.rejects(admin.query('COMMIT'),{code:'23514',message:'UNCLASSIFIED_INFLOW_RETURN_JOURNAL_REQUIRED'});
  }finally{await admin.query('ROLLBACK');}assert.deepEqual(await footprint(),afterCredit);
  stage='backdated reuse';const later=(await admin.query("SELECT ($1::date+2)::text AS day",[month])).rows[0].day;const future=await prepare('bank_recredit','100',saved.receipt.returnId,later);assert.equal((await record(future)).state,'committed');await balances('900');await assert.rejects(context('return','801'),{code:'23514',message:'UNCLASSIFIED_INFLOW_RETURN_CAPACITY_REQUIRED'});const historical=await context('return','800');assert.deepEqual(historical.selection.ranges,[{offsetCents:'0',cents:'100'},{offsetCents:'300',cents:'700'}]);
  stage='retention';for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview','crest_finance_account_owner'])assert.equal((await admin.query("SELECT has_table_privilege($1,'crest.unclassified_inflow_returns','UPDATE,DELETE,TRUNCATE') AS unsafe",[role])).rows[0].unsafe,false);
  stage='concurrent returns';const first=await prepare('return','600',null,later),second=await prepare('return','600',null,later),other=await sandbox.connect(target);await other.query('SET ROLE crest_finance_preview');const pid=(await other.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  await finance.query('BEGIN');await other.query('BEGIN');let waiting;
  try{
   const accepted=await saveUnclassifiedInflowReturn(query,owner.auth(),owner.business,owner.epoch,first);assert.equal(accepted.state,'committed');
   waiting=saveUnclassifiedInflowReturn(async(sql,args)=>(await other.query(sql,args)).rows[0].result,owner.auth(),owner.business,owner.epoch,second).then(value=>({value}),error=>({error}));
   let blocked=false;for(let observation=0;observation<100;observation++){blocked=(await admin.query("SELECT wait_event_type='Lock' AS waiting FROM pg_stat_activity WHERE pid=$1",[pid])).rows[0]?.waiting===true;if(blocked)break;await delay(10);}assert.equal(blocked,true);
   await finance.query('COMMIT');const refused=await waiting;assert.equal(refused.error?.code,'40001');assert.equal(refused.error?.message,'UNCLASSIFIED_INFLOW_RETURN_SOURCE_CHANGED');
  }finally{await finance.query('ROLLBACK');await other.query('ROLLBACK');await waiting;}
  await balances('300');assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.unclassified_inflow_returns WHERE operation_id=$1',[second.reference.operationId])).rows[0].n,0);
  assert.equal((await admin.query('SELECT cents::text AS n FROM crest.funding_origins WHERE id=$1',[draft.reference.fundingOriginId])).rows[0].n,'1000');assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.customer_fund_lots WHERE origin_id=$1',[draft.reference.fundingOriginId])).rows[0].n,0);
  if(afterWorkflow)await afterWorkflow({sandbox,target,admin,owner,finance,web,query,auth,call,save,tx,prepare,record,month,later,draft,initial,channelId,requests:[returned,recredit,future,first],absentRequests:[aborted,second],rootId:draft.reference.fundingOriginId,expectedMoneyCents:'300'});
  console.log(JSON.stringify({sourceSha256:assembly.sha256,actualDeposit:'1000',actualReturn:'900',actualBankRecredit:'200',remainingUnidentified:'300',duplicateNoPosting:true,originalReceiptUnchanged:true,staleReviewRefused:true,parentCapacityEnforced:true,duplicateBankEvidenceRefused:true,lateRollback:true,extraJournalRefused:true,backdatedReuseRefused:true,concurrentReturnsSerialized:true,rootPreserved:true,normalRuntimeEnabled:false,completeBackup:false}));
 }catch(error){console.error('SYNTHETIC_INFLOW_RETURN_STAGE',stage);throw error;}finally{await sandbox?.close();await cluster?.close();}
}
test('held incoming-deposit return and actual bank recredit preserve exact portions and original receipts',{timeout:240000},()=>exerciseUnclassifiedInflowReturn());
