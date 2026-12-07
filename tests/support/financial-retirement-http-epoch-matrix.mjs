import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const commands=[
 ['retire_fictional_refund_transfer_adjustment','uuid,uuid,uuid,uuid,text'],
 ['retire_fictional_collection_failure_recredit','uuid,uuid,uuid,uuid,text','epoch-first'],
 ['retire_fictional_collection_failure_held_recredit','uuid,uuid,uuid,uuid,text','epoch-first'],
 ['retire_fictional_collection_failure','uuid,uuid,uuid,uuid,text'],
 ['retire_fictional_tip_return','uuid,uuid,uuid,uuid,text'],
 ['retire_fictional_excess_return','uuid,uuid,uuid,uuid,text'],
 ['retire_fictional_service_refund','uuid,uuid,uuid,uuid,text'],
 ['retire_fictional_paired_invoice_credit','uuid,uuid,uuid,uuid,uuid,text','paired'],
 ['retire_fictional_invoice_credit','uuid,uuid,uuid,uuid,text'],
 ['retire_fictional_held_tip','uuid,uuid,uuid,uuid,text'],
 ['retire_fictional_same_day_expense','uuid,uuid,uuid,uuid,text'],
 ['retire_direct_fictional_receipt','uuid,uuid,uuid,uuid,text'],
 ['retire_invoice_issue','uuid,uuid,uuid,uuid,bigint,text','versioned'],
 ['retire_money_channel_operation','uuid,uuid,uuid,uuid,bigint,text','versioned'],
 ['retire_finance_tax_profile_approval','uuid,uuid,uuid,bigint,text','tax'],
 ['retire_fixed_finance_mapping_approval','uuid,uuid,uuid,text,bigint,text','mapping'],
 ['retire_finance_account_save','uuid,uuid,uuid,uuid,bigint,text','versioned'],
];
const configurationLookups={retire_money_channel_operation:'lookup_money_channel_operation',retire_finance_tax_profile_approval:'lookup_finance_tax_profile_approval',retire_fixed_finance_mapping_approval:'lookup_fixed_finance_mapping_operation',retire_finance_account_save:'lookup_finance_account_operation'};

// Existing restricted SQL authority; controlled epoch changes are not a restore drill.
export async function exerciseFinancialRetirementHttpEpochMatrix({admin,finance,owner}){
 let stage='initial';
 try{
 const transaction=async work=>{await finance.query('BEGIN');try{const result=await work();await finance.query('COMMIT');return result;}catch(error){await finance.query('ROLLBACK');throw error;}};
 const financial=async()=>{const result={};for(const table of ['financial_events','journal_entries','journal_lines','money_movements','funding_origins','funding_partitions'])result[table]=(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest.'+table+' t ORDER BY to_jsonb(t)::text')).rows;return result;};
 const before=await financial(),entries=[];
 for(const [name,types,mode]of commands){
  stage='initial:'+name;
  const operation=randomUUID(),entity=randomUUID(),reason='Synthetic confirmed absent '+name;
  const tail=mode==='epoch-first'?[owner.epoch,owner.epoch,operation,entity,reason]
   :mode==='paired'?[owner.epoch,operation,owner.epoch,entity,randomUUID(),reason]
   :mode==='versioned'?[owner.epoch,operation,owner.epoch,entity,name==='retire_invoice_issue'?'1':'0',reason]
   :mode==='tax'?[owner.epoch,operation,owner.epoch,'0',reason]
   :mode==='mapping'?[owner.epoch,operation,owner.epoch,'service_revenue','0',reason]
   :[owner.epoch,operation,owner.epoch,entity,reason];
  const allTypes=['bytea','uuid','uuid','text','uuid','uuid','timestamptz','uuid',...types.split(',')];
  const sql='SELECT crest_commands.'+name+'('+allTypes.map((type,index)=>'$'+(index+1)+'::'+type).join(',')+') AS result';
  const first=await transaction(async()=>(await finance.query(sql,[...owner.auth(),...tail])).rows[0].result);
  assert.equal(first.state,'retired',name);assert.equal(first.receipt.reviewEpoch,owner.epoch,name);entries.push({name,operation,sql,tail,first,types});
 }
 const facts=async()=>{const result={};for(const table of ['operations','audit_events'])result[table]=(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest_private.'+table+' t WHERE business_id=$1 AND operation_id=ANY($2::uuid[]) ORDER BY to_jsonb(t)::text',[owner.business,entries.map(entry=>entry.operation)])).rows;return result;};
 const recorded=await facts();assert.equal(recorded.operations.length,17);assert.equal(recorded.audit_events.length,17);
 const currentEpoch=randomUUID();await admin.query('UPDATE crest_private.business_recovery_authorities SET active_epoch=$2,version=version+1 WHERE business_id=$1',[owner.business,currentEpoch]);
 for(const {name,sql,tail,first,types}of entries){
  stage='duplicate:'+name;
  const next=[...tail];next[0]=currentEpoch;
  const duplicate=await transaction(async()=>(await finance.query(sql,[...owner.auth(),...next])).rows[0].result);
  if(Object.hasOwn(configurationLookups,name)){
   assert.deepEqual(duplicate,{state:'conflict',reason:'operation'},name+' preserves its stricter duplicate contract');
   const lookupTypes=['bytea','uuid','uuid','text','uuid','uuid','timestamptz','uuid',...types.split(',').slice(1,-1)];
   const lookupSql='SELECT crest_commands.'+configurationLookups[name]+'('+lookupTypes.map((type,index)=>'$'+(index+1)+'::'+type).join(',')+') AS result';
   const original=await transaction(async()=>(await finance.query(lookupSql,[...owner.auth(),...tail.slice(1,-1)])).rows[0].result);
   assert.deepEqual(original,first,name+' retains the original outcome through ordinary lookup');
  }else assert.deepEqual(duplicate,first,name);
 }
 assert.deepEqual(await facts(),recorded);assert.deepEqual(await financial(),before);
 const result={profile:'crest.financial-retirement-http-epoch-db-matrix.v1',commands:17,duplicateOriginalReceiptsPreserved:13,configurationDuplicateConflictsPreserved:4,configurationOriginalLookupsPreserved:4,operations:17,audits:17,retirementFactsUnchanged:true,financialFootprintUnchanged:true,controlledEpochChanges:1,genuineProviderHttp:false,operatorRecoveryDrill:false,productionActivation:false};
 console.log(JSON.stringify(result));return result;
 }catch(error){console.log(JSON.stringify({stage,sqlState:/^[A-Z0-9]{5}$/.test(error.code??'')?error.code:null,assertionCode:error.code==='ERR_ASSERTION',actualState:['absent','conflict','retired','committed'].includes(error.actual)?error.actual:null}));throw error;}
}
