import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {saveDirectReceiptWithFeeIdentity,recoverDirectReceiptWithFee} from '../../src/bookkeeping/direct-receipt-fee-command.ts';
import {unclassifiedBusinessSourceInventory} from '../../src/bookkeeping/unclassified-source-columns.ts';
import {verifyUnclassifiedEmbeddedFeeHash} from '../../src/bookkeeping/unclassified-embedded-fee-hash.ts';
import {recoverSingleEmbeddedFeeOriginal} from '../../src/bookkeeping/embedded-fee-original.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';

assert.equal(process.env.CREST_ENV,'test');
const quote=value=>'"'+value.replaceAll('"','""')+'"';
test('retained172 fee and original attribution survive173 while the legacy duplicate handler remains fenced',{timeout:240000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const owner=await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  await admin.query("INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin) SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1",[owner.business,owner.actor]);
  const tx=async work=>{await finance.query('BEGIN');try{const result=await work();await finance.query('COMMIT');return result;}catch(error){await finance.query('ROLLBACK');throw error;}};
  const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
  const auth=()=>[...owner.auth(),owner.epoch];
  const save=async(name,args)=>tx(async()=>{const result=await query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS result',args);assert.equal(result.state,'committed');return result.receipt;});
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS day")).rows[0].day;
  const accountId=randomUUID(),channelId=randomUUID(),mapping={};
  for(const [purpose,code,accountType,normalSide,controlKind,reportRole]of [[null,'1000','asset','debit','bank','money'],['customer_funds','2000','liability','credit','customer_funds','customer_funds'],['fee','5300','expense','debit',null,'expense'],['ar','1100','asset','debit','ar','receivable']]){
   const id=purpose?randomUUID():accountId;
   await save('save_finance_account',[...auth(),randomUUID(),1,id,'0',{identity:{code,accountType,normalSide,controlKind,reportRole},name:'Synthetic retained-fee '+code,active:true,reason:null}]);
   if(purpose)mapping[purpose]=(await save('approve_fixed_finance_mapping',[...auth(),randomUUID(),purpose,'0',id,month,'Synthetic explicit retained-fee mapping'])).id;
  }
  await save('save_money_channel',[...auth(),randomUUID(),channelId,'0',{identity:{accountId,kind:'bank',ownershipScope:'dedicated_business',providerNamespace:'synthetic_retained_fee',maskedSuffix:'1234'},label:'Synthetic retained-fee bank',effectiveFrom:month,ownershipEvidence:'Synthetic dedicated bank verification',openingState:'verified_zero',openingOn:month,openingCents:'0',openingEvidence:'Synthetic independently verified zero',active:true,reason:'Synthetic retained-fee upgrade'}]);
  await save('configure_fictional_invoice_setup',[...auth(),randomUUID(),{kind:'accounting_period',startsOn:month,reason:'Synthetic reviewed opening month'}]);
  const request=()=>({receipt:{reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,paymentId:randomUUID()},customerId:owner.customer,channelId,channelVersion:'1',actualOn:month,grossCents:'100',confirmation:'Synthetic independently confirmed gross receipt',distinctReason:null,externalIdentity:{namespace:'SyntheticSettlement',id:randomUUID(),rawReference:'Synthetic independent settlement reference'},applications:{},fundsMappingId:mapping.customer_funds},embeddedFee:{cents:'100',netCents:'0',mappingId:mapping.fee,confirmation:'Synthetic provider retained all100 cents'},feeIdentity:{operationId:randomUUID(),componentId:randomUUID(),economicFee:{businessId:owner.business,providerNamespace:'synthetic_retained_fee',externalAccountId:accountId,namespace:'SyntheticFee',id:randomUUID(),normalizationRule:'exact_case_v1'},feeEvidence:{reference:'Synthetic independent fee document',sha256:'b'.repeat(64)},reason:'Synthetic retained fee upgrade'}});
  const original=request(),saved=await tx(()=>saveDirectReceiptWithFeeIdentity(query,owner.auth(),owner.business,owner.epoch,original));assert.equal(saved.state,'committed');
  const fingerprints=async()=>{
   const result=[];
   for(const name of ['fee_components','financial_events','journal_entries','journal_lines','payments','receipt_embedded_fees']){
    const rows=(await admin.query("SELECT (to_jsonb(t)-'unclassified_money_item_id')::text AS original FROM crest."+name+' t ORDER BY (to_jsonb(t)->>\'id\'),to_jsonb(t)::text')).rows;
    result.push({name,rows});
   }
   return result;
  };
  const before=await fingerprints();const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,173);
  assert.deepEqual(await fingerprints(),before);
  const recovered=await tx(()=>recoverDirectReceiptWithFee(query,owner.auth(),owner.business,owner.epoch,original.receipt.reference));assert.equal(recovered.state,'committed');assert.deepEqual(recovered.receipt,saved.receipt);
  const retainedAttribution=await tx(()=>recoverSingleEmbeddedFeeOriginal(query,owner.auth(),owner.business,owner.epoch,saved.receipt.eventId,'100',original.feeIdentity));
  assert.deepEqual(retainedAttribution,saved.feeAttribution);
  // Retain the reproduced production-handler regression until its edit is approved.
  await assert.rejects(tx(()=>saveDirectReceiptWithFeeIdentity(query,owner.auth(),owner.business,owner.epoch,original)),{message:'EMBEDDED_FEE_COMMAND_REVIEW_REQUIRED'});
  assert.deepEqual(await fingerprints(),before);
  const fresh=request(),freshSaved=await tx(()=>saveDirectReceiptWithFeeIdentity(query,owner.auth(),owner.business,owner.epoch,fresh));assert.equal(freshSaved.state,'committed');
  const reader=await sandbox.connect(target);await reader.query('SET ROLE crest_backup_reader');
  await assert.rejects(reader.query('UPDATE crest.fee_components SET id=id WHERE false'),{code:'42501'});
  await withRecoveryBackupLease(reader,randomUUID(),AbortSignal.timeout(90000),lease=>lease.capture(async(snapshot,signal)=>{
   const sources=new Map();
   for(const name of ['crest.financial_events','crest.journal_entries','crest.journal_lines','crest.account_mapping_versions']){
    signal.throwIfAborted();const descriptor=unclassifiedBusinessSourceInventory.find(source=>source.source===name);assert(descriptor);
    const columns=(await snapshot.query('SELECT attname AS name,format_type(atttypid,atttypmod) AS type FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped',[name])).rows;
    const types=Object.fromEntries(descriptor.columns.map(name=>[name,columns.find(column=>column.name===name).type]));
    const projection=descriptor.columns.map(name=>(types[name]==='timestamp with time zone'?"to_char("+quote(name)+" AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')":quote(name)+'::text')+' AS '+quote(name)).join(',');
    const rows=(await snapshot.query('SELECT '+projection+' FROM '+name+' LIMIT 10001')).rows;assert(rows.length<=10000);sources.set(name,{...descriptor,types,rows:new Map(rows.map(row=>[row.id,row]))});
   }
   const get=(name,id)=>{const source=sources.get(name),row=source.rows.get(id);assert(row);return {source,row};};
   for(const [input,expected]of [[original,'predecessor'],[fresh,'current173']]){
    const component=(await snapshot.query('SELECT event_id,journal_line_id,source_sha256 FROM crest.fee_components WHERE id=$1',[input.feeIdentity.componentId])).rows[0];assert(component);
    const event=get('crest.financial_events',component.event_id),line=get('crest.journal_lines',component.journal_line_id);
    assert.equal(verifyUnclassifiedEmbeddedFeeHash([event,get('crest.journal_entries',line.row.entry_id),line,get('crest.account_mapping_versions',line.row.fixed_mapping_id)],component.source_sha256),expected);
   }
  }));
  console.log(JSON.stringify({actualUpgrade:'172to173',retainedTables:6,originalReceiptRecovered:true,originalAttributionRecovered:true,legacyDuplicateHandlerStillFails:true,failedDuplicateCreatesNoPosting:true,oldFingerprint:'predecessor',newFingerprint:'current173',storedHashesChanged:false,restrictedBackupRole:true,normalFinancialAdmission:false,completeBackup:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
