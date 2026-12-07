import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {unclassified173RoutineIdentitySql} from '../../scripts/unclassified173-predecessor.mjs';
import {assembleUnclassifiedInflow} from '../../scripts/assemble-unclassified-inflow.mjs';
import {reviewUnclassifiedMoney} from '../../src/bookkeeping/unclassified-money-source.ts';
import {saveUnclassifiedInflow,recoverUnclassifiedInflow} from '../../src/bookkeeping/unclassified-inflow-command.ts';
import {saveDirectReceiptWithFeeIdentity,recoverDirectReceiptWithFee} from '../../src/bookkeeping/direct-receipt-fee-command.ts';

assert.equal(process.env.CREST_ENV,'test');
test('held P35 posts actual incoming money once, keeps its unknown root and recovers the original',{timeout:240000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);
  const assembly=await assembleUnclassifiedInflow(),before=(await admin.query(unclassified173RoutineIdentitySql)).rows;
  await admin.query('BEGIN');let scoped;try{await admin.query('SET LOCAL search_path=pg_catalog');scoped=(await admin.query(unclassified173RoutineIdentitySql)).rows;}finally{await admin.query('ROLLBACK');}
  const baseline=JSON.parse(await readFile(new URL('../../planning/UNCLASSIFIED_INFLOW_PREDECESSOR.json',import.meta.url)));
  assert.deepEqual(before,[baseline.routineIdentity]);assert.deepEqual(scoped,[baseline.comparisonRoutineIdentity]);
  await admin.query('ALTER ROLE crest_finance_integrity_owner BYPASSRLS');
  try{await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql),{code:'42501',message:'UNCLASSIFIED_INFLOW_ROLES_REQUIRED'});}finally{await admin.query('ALTER ROLE crest_finance_integrity_owner NOBYPASSRLS');}
  await admin.query('GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_outflow(uuid,uuid) TO crest_web');
  try{await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql),{code:'42501',message:'UNCLASSIFIED_INFLOW_ROUTINES_REQUIRED'});}finally{await admin.query('REVOKE EXECUTE ON FUNCTION crest_private.verify_unclassified_outflow(uuid,uuid) FROM crest_web');}
  assert.deepEqual((await admin.query(unclassified173RoutineIdentitySql)).rows,before);
  await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql+"\nDO $abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='INFLOW_COMPLETE_ROLLBACK';END $abort$;"),{code:'P0001',message:'INFLOW_COMPLETE_ROLLBACK'});
  assert.deepEqual((await admin.query(unclassified173RoutineIdentitySql)).rows,before);
  assert.equal((await admin.query("SELECT to_regprocedure('crest_private.verify_unclassified_inflow(uuid,uuid)') IS NULL AS absent")).rows[0].absent,true);
  for(const pin of baseline.constraints)assert.equal((await admin.query("SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') AS hash FROM pg_constraint WHERE conrelid=$1::regclass AND conname=$2",[pin.source,pin.name])).rows[0].hash,pin.definitionSha256);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,173);
  const signatures=['crest_commands.record_fictional_unclassified_inflow(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','crest_commands.lookup_fictional_unclassified_inflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid)','crest_commands.retire_fictional_unclassified_inflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)'];
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id,owner=await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  await admin.query("INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin) SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1",[owner.business,owner.actor]);
  const tx=async work=>{await finance.query('BEGIN');try{const result=await work();await finance.query('COMMIT');return result;}catch(error){await finance.query('ROLLBACK');throw error;}};
  const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result,auth=()=>[...owner.auth(),owner.epoch];
  const save=async(name,args)=>tx(async()=>{const result=await query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS result',args);assert.equal(result.state,'committed');return result.receipt;});
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS day")).rows[0].day,accountId=randomUUID(),clearingId=randomUUID(),channelId=randomUUID();
  const fundsId=randomUUID(),arId=randomUUID(),feeId=randomUUID();
  for(const [id,code,accountType,normalSide,controlKind,reportRole]of [[accountId,'1000','asset','debit','bank','money'],[clearingId,'2390','liability','credit','unidentified_inflow','unidentified_inflow'],[fundsId,'2000','liability','credit','customer_funds','customer_funds'],[arId,'1100','asset','debit','ar','receivable'],[feeId,'5300','expense','debit',null,'expense']])await save('save_finance_account',[...auth(),randomUUID(),1,id,'0',{identity:{code,accountType,normalSide,controlKind,reportRole},name:'Synthetic incoming-money '+code,active:true,reason:null}]);
  const mappings={};for(const [purpose,id]of [['customer_funds',fundsId],['ar',arId],['fee',feeId]])mappings[purpose]=(await save('approve_fixed_finance_mapping',[...auth(),randomUUID(),purpose,'0',id,month,'Synthetic reviewed existing receipt mapping'])).id;
  await save('approve_fixed_finance_mapping',[...auth(),randomUUID(),'unidentified_inflow','0',clearingId,month,'Synthetic explicitly reviewed unidentified incoming control']);
  await save('save_money_channel',[...auth(),randomUUID(),channelId,'0',{identity:{accountId,kind:'bank',ownershipScope:'dedicated_business',providerNamespace:'synthetic_unidentified_inflow',maskedSuffix:'1234'},label:'Synthetic incoming-money bank',effectiveFrom:month,ownershipEvidence:'Synthetic dedicated business bank verification',openingState:'verified_zero',openingOn:month,openingCents:'0',openingEvidence:'Synthetic independently verified zero',active:true,reason:'Synthetic incoming money test'}]);
  await save('configure_fictional_invoice_setup',[...auth(),randomUUID(),{kind:'accounting_period',startsOn:month,reason:'Synthetic reviewed incoming-money period'}]);
  const legacy={receipt:{reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,paymentId:randomUUID()},customerId:owner.customer,channelId,channelVersion:'1',actualOn:month,grossCents:'100',confirmation:'Synthetic independently confirmed existing customer receipt',distinctReason:null,externalIdentity:{namespace:'SyntheticZeroNetSettlement',id:randomUUID(),rawReference:'Synthetic provider retained all actual customer receipt cents'},applications:{},fundsMappingId:mappings.customer_funds},embeddedFee:{cents:'100',netCents:'0',mappingId:mappings.fee,confirmation:'Synthetic confirmed provider fee'},feeIdentity:{operationId:randomUUID(),componentId:randomUUID(),economicFee:{businessId:owner.business,providerNamespace:'synthetic_unidentified_inflow',externalAccountId:accountId,namespace:'SyntheticFee',id:randomUUID(),normalizationRule:'exact_case_v1'},feeEvidence:{reference:'Synthetic independently verified receipt fee',sha256:'c'.repeat(64)},reason:'Synthetic retained ordinary receipt fee'}};
  const legacySaved=await tx(()=>saveDirectReceiptWithFeeIdentity(query,owner.auth(),owner.business,owner.epoch,legacy));assert.equal(legacySaved.state,'committed');
  const legacyFootprint=async()=>{const result=[];for(const name of ['payments','fee_components','funding_origins','funding_partitions','financial_events','journal_entries','journal_lines'])result.push({name,rows:(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest.'+name+' t ORDER BY to_jsonb(t)::text')).rows});return result;};
  const legacyBefore=await legacyFootprint();
  await sandbox.applyHeldSql(admin,assembly.sql);assert.deepEqual(await legacyFootprint(),legacyBefore);
  assert.deepEqual(await tx(()=>saveDirectReceiptWithFeeIdentity(query,owner.auth(),owner.business,owner.epoch,legacy)),legacySaved);
  assert.deepEqual((await tx(()=>recoverDirectReceiptWithFee(query,owner.auth(),owner.business,owner.epoch,legacy.receipt.reference))).receipt,legacySaved.receipt);assert.deepEqual(await legacyFootprint(),legacyBefore);
  const freshReceipt=structuredClone(legacy);freshReceipt.receipt.reference.operationId=randomUUID();freshReceipt.receipt.reference.paymentId=randomUUID();freshReceipt.receipt.externalIdentity.id=randomUUID();freshReceipt.feeIdentity.operationId=randomUUID();freshReceipt.feeIdentity.componentId=randomUUID();freshReceipt.feeIdentity.economicFee.id=randomUUID();
  const freshSaved=await tx(()=>saveDirectReceiptWithFeeIdentity(query,owner.auth(),owner.business,owner.epoch,freshReceipt));assert.equal(freshSaved.state,'committed');assert.deepEqual(await tx(()=>saveDirectReceiptWithFeeIdentity(query,owner.auth(),owner.business,owner.epoch,freshReceipt)),freshSaved);
  for(const signature of signatures){for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');}
  await admin.query('GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_unclassified_money_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,date) TO crest_finance_preview');
  const draft={schemaVersion:1,businessId:owner.business,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,itemId:randomUUID(),fundingOriginId:randomUUID()},kind:'inflow',actualOn:month,channel:{channelId,version:'1'},cents:'1000',externalEvidence:{envelopeId:randomUUID(),identity:{namespace:'SyntheticBankTransaction',id:randomUUID()},rawReference:'Synthetic confirmed incoming transaction, economic cause unknown',confirmedOn:month,signedCents:'1000',providerStatus:'confirmed',evidence:{reference:'Synthetic independent statement evidence',sha256:'a'.repeat(64)}},approval:{actorId:owner.actor,evidence:{reference:'Synthetic owner confirmed actual incoming business money',sha256:'b'.repeat(64)}},resolutionTask:{taskId:randomUUID(),assignedActorId:owner.actor,dueOn:month,reason:'Synthetic owner investigation of unknown economic cause'},reason:'Synthetic confirmed actual business deposit, classification pending'};
  const plan=await tx(()=>reviewUnclassifiedMoney(query,owner.auth(),owner.business,owner.epoch,draft));assert.equal(plan.template,'P35');assert.equal(plan.postingAuthorized,false);
  const body={...draft,sourceSha256:plan.sourceSha256};
  const saved=await tx(()=>saveUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,body));assert.equal(saved.state,'committed');assert.equal(saved.receipt.fundingOriginId,draft.reference.fundingOriginId);assert.equal(saved.receipt.cleanCloseEligible,false);assert.equal(saved.receipt.classificationResolved,false);
  const footprint=async()=>{
   const result=[];for(const name of ['unclassified_money_items','funding_origins','funding_partitions','financial_events','journal_entries','journal_lines','money_movements'])result.push({name,rows:(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest.'+name+' t ORDER BY to_jsonb(t)::text')).rows});return result;
  };
  const posted=await footprint();assert.deepEqual(await tx(()=>saveUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,body)),saved);assert.deepEqual(await footprint(),posted);
  assert.deepEqual(await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,draft.reference)),saved);
  assert.equal((await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,{...draft.reference,fundingOriginId:randomUUID()}))).state,'conflict');
  assert.equal((await admin.query("SELECT count(*)::int AS n FROM crest.financial_events WHERE template='P35'")).rows[0].n,1);
  assert.deepEqual((await admin.query('SELECT l.account_id,l.debit_cents::text,l.credit_cents::text FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE j.event_id=$1 ORDER BY l.debit_cents DESC',[saved.receipt.eventId])).rows,[{account_id:accountId,debit_cents:'1000',credit_cents:'0'},{account_id:clearingId,debit_cents:'0',credit_cents:'1000'}]);
  assert.equal((await admin.query('SELECT sum(signed_cents)::text AS cents FROM crest.money_movements')).rows[0].cents,'1000');
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.payments')).rows[0].n,2);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.customer_fund_lots WHERE origin_id=$1',[draft.reference.fundingOriginId])).rows[0].n,0);
  await admin.query('BEGIN');try{await admin.query("INSERT INTO crest.funding_origins(business_id,cents,currency) VALUES($1,1,'USD')",[owner.business]);await assert.rejects(admin.query('COMMIT'),{code:'23514',message:'UNCLASSIFIED_INFLOW_ORIGIN_REQUIRED'});}finally{await admin.query('ROLLBACK');}
  assert.deepEqual(await footprint(),posted);
  const absentDraft={...draft,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,itemId:randomUUID(),fundingOriginId:randomUUID()},externalEvidence:{...draft.externalEvidence,envelopeId:randomUUID(),identity:{namespace:'SyntheticBankTransaction',id:randomUUID()}}};
  const absentPlan=await tx(()=>reviewUnclassifiedMoney(query,owner.auth(),owner.business,owner.epoch,absentDraft)),absentBody={...absentDraft,sourceSha256:absentPlan.sourceSha256};
  assert.equal((await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,absentDraft.reference))).state,'absent');
  const retired=await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,absentDraft.reference,'Synthetic explicitly reviewed absent incoming-money attempt'));
  assert.equal(retired.state,'retired');assert.equal(retired.receipt.fundingOriginId,absentDraft.reference.fundingOriginId);
  assert.deepEqual(await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,absentDraft.reference)),retired);
  assert.deepEqual(await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,absentDraft.reference,'Synthetic duplicate reviewed retirement')),retired);
  assert.equal((await tx(()=>saveUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,absentBody))).state,'conflict');
  assert.deepEqual(await footprint(),posted);
  assert.deepEqual(await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,owner.epoch,draft.reference,'Synthetic posted source must remain unchanged')),saved);
  console.log(JSON.stringify({heldP35Posted:true,actualMoneyCents:'1000',unidentifiedLiabilityCents:'1000',rootCount:1,partitionCount:1,legacyReceiptPreserved:true,legacyFeeFingerprintPreserved:true,newCustomerReceiptStillPosts:true,duplicateCreatesNoPosting:true,originalRecovered:true,wrongRootRefused:true,orphanRootRefused:true,completeRollback:true,absentAttemptRetired:true,retiredRootPreserved:true,retiredOperationReuseRefused:true,postedSourceNeverRetired:true,fabricatedCustomerPayment:false,normalRuntimeEnabled:false,completeBackup:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
