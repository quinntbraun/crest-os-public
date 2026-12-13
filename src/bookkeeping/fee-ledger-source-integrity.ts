import {parseOwnerCustodyFeeSave,parseOwnerCustodyFeeOutcome} from './owner-custody-fee-contract.ts';
import {parseOwnerMixedFeeSave,parseOwnerMixedFeeOutcome} from './owner-mixed-fee-contract.ts';
import {parseOwnerPersonalFundingFields} from './owner-personal-funding-contract.ts';
// Independent held150 attribution/P20 proof. Receipt-fee posting remains separate.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseFeeAttributionOutcome} from './fee-attribution-contract.ts';
import {parseMoneyAccountFeeOutcome,parseMoneyAccountFeeSave} from './money-account-fee-command-contract.ts';
import {feeSourceJsonb,verifyFeeSourceHashes} from './fee-source-hashes.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('FEE_LEDGER_SOURCE_INTEGRITY_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
const hash=(value:string)=>createHash('sha256').update(value,'utf8').digest('hex');
const digest=(value:unknown)=>hash(feeSourceJsonb(value));
function json(value:string|null|undefined){require(typeof value==='string');return parseRecoveryJson(value);}
function money(value:unknown){require(typeof value==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(value)&&BigInt(value)<=9223372036854775807n);return BigInt(value);}
function note(value:unknown,max=1000){require(financeAccountReviewReason(value)&&[...value].length<=max);return value;}
export function verifyFeeLedgerSourceIntegrity(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>,candidate?:'ownerCustody'|'ownerFunding'|'ownerOpening'|'ownerActualReturn'|'ownerMixedFee',options:Readonly<{allowCustodyFees?:boolean;allowMixedFees?:boolean}>={}){
 require(!options.allowCustodyFees||candidate==='ownerActualReturn'||candidate==='ownerMixedFee');
 require((candidate==='ownerMixedFee')===(options.allowMixedFees===true)&&(!options.allowMixedFees||options.allowCustodyFees===true));
 verifyFeeSourceHashes(capture,candidate);
 const sourceMap=new Map(capture.sources.map(source=>[source.source,source]));
 const rows=(name:string)=>{const value=sourceMap.get(name);require(value);return value.rows;};
 function index(name:string,key='id'){const values=new Map<string,Row>();for(const row of rows(name)){const id=text(row,key);require(customerUuid(id)&&!values.has(id));values.set(id,row);}return values;}
 function get(values:Map<string,Row>,key:string|null|undefined){require(typeof key==='string');const value=values.get(key);require(value);return value;}
 const components=index('crest.fee_components'),fees=index('crest.money_account_fees'),accounts=index('crest.accounts'),channels=index('crest.money_channel_versions'),mappings=index('crest.account_mapping_versions'),events=index('crest.financial_events'),groups=index('crest.atomic_finance_groups'),entries=index('crest.journal_entries'),movements=index('crest.money_movements'),evidence=index('crest.external_money_evidence'),operations=index('crest_private.operations','operation_id'),periods=index('crest.accounting_periods'),payments=index('crest.payments'),legs=index('crest.business_transfer_legs'),settlements=index('crest.opening_transfer_settlements');
 const lines=rows('crest.journal_lines'),audits=rows('crest_private.audit_events'),selected=(list:Iterable<Row>,key:string,id:string)=>[...list].filter(row=>row[key]===id);
 const seenOps=new Set<string>(),seenAudits=new Set<string>(),seenEvents=new Set<string>(),seenFees=new Set<string>(),chains=new Map<string,Row[]>();let embedded=0,standalone=0,retirements=0,custodyStandalone=0,mixedStandalone=0;
 function operationProof(op:Row,actor:string,resultSchema='1'){
  require(customerUuid(op.id)&&customerUuid(op.operation_id)&&customerUuid(actor)&&op.actor_id===actor&&op.created_by===actor&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version===resultSchema&&op.origin==='manual'&&op.import_row_id===null&&customerUuid(op.recovery_epoch)&&customerInstant(op.created_at)&&customerInstant(op.committed_at)&&op.created_at<=op.committed_at&&!seenOps.has(text(op,'operation_id')));seenOps.add(text(op,'operation_id'));
 }
 function auditProof(op:Row,receipt:unknown,kind:string,id:string,action:string,reason:string,notBefore:string){
  note(reason);const found=selected(audits,'operation_id',text(op,'operation_id'));require(found.length===1);const a=found[0]!,delta={schemaVersion:1,before:null,after:receipt};
  require(customerUuid(a.id)&&!seenAudits.has(text(a,'id'))&&a.actor_id===op.actor_id&&a.created_by===op.actor_id&&a.entity_kind===kind&&a.entity_id===id&&a.entity_version==='1'&&a.action===action&&a.reason===reason&&a.origin==='manual'&&a.import_row_id===null&&isDeepStrictEqual(json(a.delta),delta)&&customerInstant(a.recorded_at)&&a.created_at===a.recorded_at&&a.recorded_at>=notBefore&&a.recorded_at<=text(op,'committed_at'));
  const payload={schemaVersion:1,hashFormat:'pg17-jsonb-text-utf8-v1',id:a.id,businessId:a.business_id,operationId:a.operation_id,actorId:a.actor_id,createdBy:a.created_by,entityKind:a.entity_kind,entityId:a.entity_id,entityVersion:a.entity_version,action:a.action,reason:a.reason,delta,origin:a.origin,importRowId:a.import_row_id,databasePrincipal:a.database_principal,recordedAt:a.recorded_at,effectiveAt:a.effective_at};
  require(a.hash_input===a.payload&&hash(text(a,'hash_input'))===a.event_hash&&isDeepStrictEqual(json(a.payload),payload));seenAudits.add(text(a,'id'));return a;
 }
 function noOtherIds(row:Row,allowed:readonly string[]){for(const key of Object.keys(row))if(key.endsWith('_id')&&!allowed.includes(key))require(row[key]===null);}
 function economic(c:Row){return{businessId:c.business_id,providerNamespace:c.provider_namespace,externalAccountId:c.economic_account_id,namespace:c.id_namespace,id:c.external_id,normalizationRule:c.normalization_rule};}
 function accountMatches(c:Row,e:Row){
  const matches=(v:Row)=>v.account_id===c.economic_account_id&&v.provider_namespace===c.provider_namespace;
  if(selected(movements.values(),'event_id',text(e,'id')).some(m=>{const x=evidence.get(m.evidence_id??'');return x!==undefined&&m.account_id===c.economic_account_id&&x.external_account_id===c.economic_account_id&&x.provider_namespace===c.provider_namespace;}))return true;
  if(e.template==='P03'&&e.payment_id!==null&&matches(get(channels,get(payments,e.payment_id).channel_version_id)))return true;
  if(e.business_transfer_leg_id!==null){const leg=get(legs,e.business_transfer_leg_id);if([leg.origin_version_id,leg.destination_version_id].some(id=>matches(get(channels,id))))return true;}
  return e.opening_transfer_settlement_id!==null&&matches(get(channels,get(settlements,e.opening_transfer_settlement_id).target_version_id));
 }
 for(const op of operations.values())if(op.command_type==='finance.owner.custody_fee.record'||op.command_type==='finance.owner.custody_fee.retire')require(options.allowCustodyFees===true);
 for(const op of operations.values())if(op.command_type==='finance.owner.mixed_fee.record'||op.command_type==='finance.owner.mixed_fee.retire')require(options.allowMixedFees===true);
 if(options.allowMixedFees){const fundingIds=new Set<string>(),feeIds=new Set<string>();for(const split of rows('crest.owner_funding_splits')){
  require(customerUuid(split.id)&&!fundingIds.has(text(split,'id')));fundingIds.add(text(split,'id'));const event=get(events,split.event_id);
  require((split.posted_expense_id===null)!==(split.money_account_fee_id===null));
  if(split.money_account_fee_id!==null){const fee=get(fees,split.money_account_fee_id);require(event.template==='P20'&&event.money_account_fee_id===fee.id&&get(operations,fee.operation_id).command_type==='finance.owner.mixed_fee.record'&&!feeIds.has(text(fee,'id')));feeIds.add(text(fee,'id'));}
  else require(event.template==='P12'&&event.posted_expense_id===split.posted_expense_id&&rows('crest.posted_expenses').some(expense=>expense.id===split.posted_expense_id));
 }}
 for(const c of components.values()){
  const op=get(operations,c.operation_id),e=get(events,c.event_id),entry=get(entries,lines.find(row=>row.id===c.journal_line_id)?.entry_id),line=lines.find(row=>row.id===c.journal_line_id);require(line);
  require(customerInstant(c.created_at)&&customerUuid(c.created_by)&&customerInstant(e.posted_at)&&customerVersion(e.template_version)&&customerUuid(e.group_id));
  const mapping=get(mappings,line.fixed_mapping_id),expense=get(accounts,mapping.account_id);require(expense.code==='5300'&&expense.account_type==='expense'&&expense.normal_side==='debit'&&expense.control_kind===null&&expense.currency==='USD'&&mapping.purpose==='fee');
  const mixedFee=c.mode==='standalone'&&op.command_type==='finance.owner.mixed_fee.record'&&options.allowMixedFees===true;
  const custodyFee=mixedFee||c.mode==='standalone'&&op.command_type==='finance.owner.custody_fee.record'&&options.allowCustodyFees===true;
  operationProof(op,text(c,'created_by'),mixedFee?'3':custodyFee?'2':'1');require(text(op,'created_at')<=c.created_at&&c.created_at<=text(op,'committed_at'));
  if(c.mode==='embedded'){
   embedded++;require(op.command_type==='finance.fee.attribute'&&entry.event_id===e.id&&accountMatches(c,e)&&!selected(groups.values(),'operation_id',text(op,'operation_id')).length&&!selected(fees.values(),'operation_id',text(op,'operation_id')).length);
   const remaining=money(c.expected_remaining_cents);require(remaining>=money(c.cents)&&remaining>0n);
   const body={componentId:c.id,eventId:c.event_id,journalLineId:c.journal_line_id,expectedRemainingCents:c.expected_remaining_cents,cents:c.cents,economicFee:economic(c),feeEvidence:{reference:c.evidence_reference,sha256:c.evidence_sha256},reason:c.reason};
   const receipt={schemaVersion:1,businessId:c.business_id,componentId:c.id,eventId:c.event_id,journalLineId:c.journal_line_id,operationId:c.operation_id,mode:'embedded',cents:c.cents,sourceSha256:c.source_sha256,economicFee:economic(c),feeEvidence:body.feeEvidence,reason:c.reason};
   const outcome=parseFeeAttributionOutcome({state:'committed',receipt:json(op.result)},capture.businessId,{operationId:text(op,'operation_id'),recoveryEpoch:text(op,'recovery_epoch'),componentId:text(c,'id')},text(op,'recovery_epoch'),'lookup');require(outcome.state==='committed'&&isDeepStrictEqual(outcome.receipt,receipt)&&digest(['finance.fee.attribute',1,capture.businessId,c.created_by,op.recovery_epoch,body])===op.payload_hash);
   auditProof(op,receipt,'fee_components',text(c,'id'),'record',text(c,'reason'),c.created_at);
   const id=text(line,'id'),chain=chains.get(id)??[];chain.push(c);chains.set(id,chain);
  }else{
   standalone++;require(c.mode==='standalone'&&c.expected_remaining_cents===null&&(custodyFee||op.command_type==='finance.money_account_fee.record')&&e.template==='P20'&&!seenEvents.has(text(e,'id')));seenEvents.add(text(e,'id'));
   const f=get(fees,e.money_account_fee_id),v=get(channels,f.channel_version_id),x=get(evidence,f.debit_evidence_id),g=get(groups,e.group_id),period=get(periods,e.period_id),bank=get(accounts,v.account_id);seenFees.add(text(f,'id'));
   require(f.fee_component_id===c.id&&f.operation_id===op.operation_id&&f.created_by===c.created_by&&customerInstant(f.created_at)&&text(op,'created_at')<=f.created_at&&f.created_at<=c.created_at&&f.created_at<=e.posted_at&&f.cents===c.cents&&customerDate(f.actual_on)&&f.actual_on>='1900-01-01'&&e.effective_on===f.actual_on&&e.template_version==='1'&&e.event_sequence==='1'&&e.zero_effect_reason===null);
   noOtherIds(e,['id','business_id','group_id','period_id','money_account_fee_id']);
   require(v.active==='true'&&v.ownership_scope===(custodyFee?'mixed_personal':'dedicated_business')&&(custodyFee?['bank','wallet','cash']:['bank','wallet']).includes(text(v,'kind'))&&v.effective_from!<=f.actual_on&&customerVersion(v.version)&&v.account_id===c.economic_account_id&&v.provider_namespace===c.provider_namespace);
   if(custodyFee)require(bank.account_type==='asset'&&bank.normal_side==='debit'&&bank.currency==='USD'&&bank.report_role==='owner_custody'&&bank.control_kind==='owner_custody'&&bank.id!==expense.id&&customerUuid(v.owner_actor_id)&&x.provider_namespace===v.provider_namespace&&x.external_account_id===v.account_id);else require(bank.account_type==='asset'&&bank.normal_side==='debit'&&bank.currency==='USD'&&bank.report_role==='money'&&bank.control_kind===v.kind&&bank.id!==expense.id&&(v.kind==='bank'?/^100[0-9]([.-][A-Za-z0-9]+)*$/.test(text(bank,'code')):/^(1030|1040|1050|1090)([.-][A-Za-z0-9]+)*$/.test(text(bank,'code'))));
   require(![...channels.values()].some(other=>other.channel_id===v.channel_id&&other.effective_from!<=f.actual_on!&&other.effective_from!>v.effective_from!));
   require(mapping.effective_from!<=f.actual_on&&![...mappings.values()].some(other=>other.purpose==='fee'&&other.effective_from!<=f.actual_on!&&other.effective_from!>mapping.effective_from!));
   require(e.time_zone===period.time_zone&&period.starts_on!<=f.actual_on&&f.actual_on<=period.through_on!&&customerVersion(e.period_generation,true)&&BigInt(e.period_generation)%2n===0n&&e.reopened_generation===(e.period_generation==='0'?null:e.period_generation)&&(e.period_generation==='0'||rows('crest.accounting_period_locks').some(lock=>lock.period_id===e.period_id&&lock.generation===e.period_generation&&lock.state==='reopened')));
   require(g.operation_id===f.operation_id&&g.created_by===f.created_by&&g.recovery_epoch===op.recovery_epoch&&customerVersion(g.commit_sequence)&&selected(events.values(),'group_id',text(g,'id')).length===1);
   require(x.confirmed_on===f.actual_on&&x.signed_cents===(-money(f.cents)).toString()&&x.currency==='USD'&&x.normalization_rule==='exact_case_v1'&&x.zero_net_receipt_payment_id===null);
   const body={feeId:f.id,componentId:c.id,actualOn:f.actual_on,channelId:v.channel_id,channelVersion:v.version,cents:f.cents,economicFee:economic(c),debitEvidence:{namespace:x.id_namespace,id:x.external_id,rawReference:x.raw_reference,confirmation:f.debit_confirmation},feeEvidence:{reference:c.evidence_reference,sha256:c.evidence_sha256},reason:c.reason},reference={operationId:text(op,'operation_id'),recoveryEpoch:text(op,'recovery_epoch'),feeId:text(f,'id'),componentId:text(c,'id')};
   if(custodyFee){
    if(mixedFee)mixedStandalone++;else custodyStandalone++;
    const fundingRows=rows('crest.owner_funding_splits').filter(row=>row.event_id===e.id);require(fundingRows.length===(mixedFee?1:0));
    const funding=mixedFee?fundingRows[0]!:null,custodyCents=funding?text(funding,'custody_cents'):text(f,'cents');
    let personal:ReturnType<typeof parseOwnerMixedFeeSave>['body']['personalFunding']|null=null,origin:Row|null=null;
    if(funding){
     require(funding.posted_expense_id===null&&funding.money_account_fee_id===f.id&&funding.owner_actor_id===v.owner_actor_id&&funding.dedicated_cents==='0'&&money(custodyCents)+money(funding.personal_cents)===money(f.cents)&&money(funding.personal_cents)>0n&&customerUuid(funding.id)&&customerInstant(funding.recorded_at)&&funding.recorded_at>=f.created_at&&funding.recorded_at<=text(op,'committed_at'));
     const fm=get(mappings,funding.mapping_id),fa=get(accounts,funding.account_id),contribution=funding.personal_kind==='contribution';require(contribution||funding.personal_kind==='reimbursement_due');
     require(fm.account_id===fa.id&&fm.purpose===(contribution?'owner_contribution':'due_owner')&&fm.effective_from!<=f.actual_on&&fa.code===(contribution?'3100':'2350')&&fa.account_type===(contribution?'equity':'liability')&&fa.normal_side==='credit'&&fa.currency==='USD'&&fa.id!==v.account_id&&fa.id!==expense.id);
     require(![...mappings.values()].some(other=>other.purpose===fm.purpose&&other.effective_from!<=f.actual_on!&&other.effective_from!>fm.effective_from!));
     const capital=rows('crest.owner_contribution_lots').filter(row=>row.event_id===e.id),debts=rows('crest.owner_obligations').filter(row=>row.event_id===e.id);require(capital.length===(contribution?1:0)&&debts.length===(contribution?0:1));origin=(contribution?capital:debts)[0]!;
     require(customerUuid(origin.id)&&origin.source_funding_split_id===funding.id&&origin.source_correction_id===null&&origin.owner_actor_id===v.owner_actor_id&&origin.account_id===fa.id&&origin.cents===funding.personal_cents&&customerInstant(origin.recorded_at)&&origin.recorded_at>=funding.recorded_at&&origin.recorded_at<=text(op,'committed_at'));
     if(contribution)require(origin.source_actual_return_id===null);else require(origin.source_opening_component_id===null);
     personal=parseOwnerPersonalFundingFields({kind:funding.personal_kind,cents:funding.personal_cents,mappingId:funding.mapping_id,confirmed:true,evidence:json(funding.evidence),reason:funding.reason});
    }
    const custodyMoves=rows('crest.owner_custody_movements').filter(row=>row.event_id===e.id),consumptions=rows('crest.owner_custody_consumptions');require(custodyMoves.length===(custodyCents==='0'?0:1)&&selected(movements.values(),'event_id',text(e,'id')).length===0);
    const move=custodyMoves[0]??null;if(move)require(move.channel_id===v.channel_id&&move.channel_version_id===v.id&&move.owner_actor_id===v.owner_actor_id&&move.account_id===v.account_id&&move.evidence_id===x.id&&move.cents===custodyCents&&move.direction==='decrease'&&move.cause==='fee'&&move.flow==='external'&&move.opening_component_id===null);
    const selectedRows=move?consumptions.filter(row=>row.movement_id===move.id):[],selectedSlices=selectedRows.map(row=>({lotId:text(row,'lot_id'),offsetCents:text(row,'offset_cents'),cents:text(row,'cents')}));
    const request=mixedFee?parseOwnerMixedFeeSave({operation:reference,body:{...body,selectedSlices,personalFunding:personal}},capture.businessId):parseOwnerCustodyFeeSave({operation:reference,body:{...body,selectedSlices}},capture.businessId);
    // Range lineage and global restored/consumed capacity are independently
    // replayed by the enclosing owner-source composition; retain each exact link.
    const rangeRows=rows('crest.owner_custody_range_movements');for(const row of selectedRows){require(move);const derived=rangeRows.filter(range=>range.source_consumption_id===row.id);require(derived.length===1);const range=derived[0]!;require(range.kind==='consume'&&range.event_id===e.id&&range.movement_id===move.id&&range.lot_id===row.lot_id&&range.offset_cents===row.offset_cents&&range.cents===row.cents&&range.channel_id===v.channel_id&&range.owner_actor_id===v.owner_actor_id&&range.account_id===v.account_id);}
    const receipt={schemaVersion:mixedFee?3:2,businessId:c.business_id,feeId:f.id,componentId:c.id,operationId:op.operation_id,eventId:e.id,actualOn:f.actual_on,channelId:v.channel_id,channelVersion:v.version,cents:f.cents,sourceSha256:c.source_sha256,economicFee:economic(c),feeEvidence:body.feeEvidence,reason:c.reason,custody:{movementId:move?.id??null,cents:custodyCents,selectedSlices:request.body.selectedSlices},...(funding&&origin?{personalFunding:{...personal,splitId:funding.id,originId:origin.id,ownerId:funding.owner_actor_id,accountId:funding.account_id}}:{})};
    const outcome=(mixedFee?parseOwnerMixedFeeOutcome:parseOwnerCustodyFeeOutcome)({state:'committed',receipt:json(op.result)},capture.businessId,reference,text(op,'recovery_epoch'),'lookup');require(outcome.state==='committed'&&isDeepStrictEqual(outcome.receipt,receipt)&&digest([mixedFee?'finance.owner.mixed_fee.record':'finance.owner.custody_fee.record',1,capture.businessId,c.created_by,op.recovery_epoch,request.body])===op.payload_hash);
    const journals=selected(entries.values(),'event_id',text(e,'id'));require(journals.length===1&&journals[0]!.entry_sequence==='1'&&entry.id===journals[0]!.id);const actual=selected(lines,'entry_id',text(entry,'id'));require(actual.length===(mixedFee?(move?3:2):2));
    const expected=[...(move?[{account_id:v.account_id,purpose:'money_account_fee_custody',debit_cents:'0',credit_cents:custodyCents,fixed_mapping_id:null,custody_movement_id:move.id,money_movement_id:null}]:[]),{account_id:expense.id,purpose:'money_account_fee_expense',debit_cents:f.cents,credit_cents:'0',fixed_mapping_id:mapping.id,custody_movement_id:null,money_movement_id:null},...(funding?[{account_id:funding.account_id,purpose:'money_account_fee_personal',debit_cents:'0',credit_cents:funding.personal_cents,fixed_mapping_id:funding.mapping_id,custody_movement_id:null,money_movement_id:null}]:[])];for(const item of expected)require(actual.filter(row=>Object.entries(item).every(([key,value])=>row[key]===value)&&row.money_account_fee_id===f.id).length===1);for(const row of actual)noOtherIds(row,['id','business_id','entry_id','account_id','fixed_mapping_id','custody_movement_id','money_account_fee_id']);
    require(line.purpose==='money_account_fee_expense');auditProof(op,receipt,'money_account_fees',text(f,'id'),'record',text(c,'reason'),c.created_at);
   }else{
   parseMoneyAccountFeeSave({operation:reference,body},capture.businessId);
   const receipt={schemaVersion:1,businessId:c.business_id,feeId:f.id,componentId:c.id,operationId:op.operation_id,eventId:e.id,actualOn:f.actual_on,channelId:v.channel_id,channelVersion:v.version,cents:f.cents,sourceSha256:c.source_sha256,economicFee:economic(c),feeEvidence:body.feeEvidence,reason:c.reason},outcome=parseMoneyAccountFeeOutcome({state:'committed',receipt:json(op.result)},capture.businessId,reference,text(op,'recovery_epoch'),'lookup');require(outcome.state==='committed'&&isDeepStrictEqual(outcome.receipt,receipt)&&digest(['finance.money_account_fee.record',1,capture.businessId,c.created_by,op.recovery_epoch,body])===op.payload_hash);
   const eventMoves=selected(movements.values(),'event_id',text(e,'id')),journals=selected(entries.values(),'event_id',text(e,'id'));require(eventMoves.length===1&&journals.length===1&&journals[0]!.entry_sequence==='1'&&entry.id===journals[0]!.id);
   const move=eventMoves[0]!;require(move.money_account_fee_id===f.id&&move.account_id===v.account_id&&move.evidence_id===x.id&&move.signed_cents===(-money(f.cents)).toString());noOtherIds(move,['id','business_id','event_id','account_id','evidence_id','money_account_fee_id']);
   const actual=selected(lines,'entry_id',text(entry,'id'));require(actual.length===2);
   const expected=[{account_id:v.account_id,purpose:'money_account_fee_money',debit_cents:'0',credit_cents:f.cents,fixed_mapping_id:null,money_movement_id:move.id},{account_id:expense.id,purpose:'money_account_fee_expense',debit_cents:f.cents,credit_cents:'0',fixed_mapping_id:mapping.id,money_movement_id:null}];
   for(const item of expected)require(actual.filter(row=>Object.entries(item).every(([key,value])=>row[key]===value)&&row.money_account_fee_id===f.id).length===1);
   for(const row of actual)noOtherIds(row,['id','business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','money_account_fee_id']);
   require(line.purpose==='money_account_fee_expense');auditProof(op,receipt,'money_account_fees',text(f,'id'),'record',text(c,'reason'),c.created_at);
   }
  }
 }
 for(const [id,chain]of chains){const line=lines.find(row=>row.id===id);require(line);let remaining=money(line.debit_cents);chain.sort((a,b)=>money(a.expected_remaining_cents)>money(b.expected_remaining_cents)?-1:1);for(const c of chain){require(money(c.expected_remaining_cents)===remaining);remaining-=money(c.cents);require(remaining>=0n);}}
 for(const op of operations.values())if(op.command_type==='finance.fee.attribute_retire'||op.command_type==='finance.money_account_fee.retire'||options.allowCustodyFees&&op.command_type==='finance.owner.custody_fee.retire'||options.allowMixedFees&&op.command_type==='finance.owner.mixed_fee.retire'){
  retirements++;operationProof(op,text(op,'actor_id'));const decision=json(op.result);require(decision&&typeof decision==='object'&&!Array.isArray(decision));const r=decision as Record<string,unknown>;require(customerUuid(r.originalEpoch)&&customerUuid(r.componentId));
  const reference={operationId:text(op,'operation_id'),recoveryEpoch:r.originalEpoch,componentId:r.componentId};
  if(op.command_type==='finance.fee.attribute_retire'){const outcome=parseFeeAttributionOutcome({state:'retired',receipt:decision},capture.businessId,reference,text(op,'recovery_epoch'),'lookup');require(outcome.state==='retired'&&outcome.receipt.reviewEpoch===op.recovery_epoch);}
  else{require(customerUuid(r.feeId));const outcome=parseMoneyAccountFeeOutcome({state:'retired',receipt:decision},capture.businessId,{...reference,feeId:r.feeId},text(op,'recovery_epoch'),'lookup');require(outcome.state==='retired'&&outcome.receipt.reviewEpoch===op.recovery_epoch);}
  require(!selected(components.values(),'operation_id',text(op,'operation_id')).length&&!selected(fees.values(),'operation_id',text(op,'operation_id')).length&&!selected(groups.values(),'operation_id',text(op,'operation_id')).length);
  const found=selected(audits,'operation_id',text(op,'operation_id'));require(found.length===1);const a=auditProof(op,decision,'operations',text(op,'id'),'retire',text(found[0]!,'reason'),text(op,'created_at'));require(a.id===r.auditEventId&&digest([op.command_type,1,capture.businessId,op.actor_id,decision,a.reason])===op.payload_hash);
 }
 for(const f of fees.values())require(seenFees.has(text(f,'id')));
 for(const e of events.values())if(e.template==='P20'||e.money_account_fee_id!==null)require(seenEvents.has(text(e,'id')));
 for(const move of movements.values())require(move.money_account_fee_id===get(events,move.event_id).money_account_fee_id);
 for(const line of lines)require(line.money_account_fee_id===get(events,get(entries,line.entry_id).event_id).money_account_fee_id);
 if(options.allowCustodyFees){const reservedFees=new Set<string>(),reservedComponents=new Set<string>();for(const op of operations.values())if(op.command_type==='finance.owner.custody_fee.retire'||options.allowMixedFees&&['finance.owner.mixed_fee.retire','finance.money_account_fee.retire'].includes(text(op,'command_type'))){const receipt=json(op.result) as {feeId:string;componentId:string};require(!reservedFees.has(receipt.feeId)&&!reservedComponents.has(receipt.componentId)&&!fees.has(receipt.feeId)&&!components.has(receipt.componentId));reservedFees.add(receipt.feeId);reservedComponents.add(receipt.componentId);}}
 for(const op of operations.values())if(['finance.fee.attribute','finance.fee.attribute_retire','finance.money_account_fee.record','finance.money_account_fee.retire',...(options.allowCustodyFees?['finance.owner.custody_fee.record','finance.owner.custody_fee.retire']:[]),...(options.allowMixedFees?['finance.owner.mixed_fee.record','finance.owner.mixed_fee.retire']:[])].includes(text(op,'command_type')))require(seenOps.has(text(op,'operation_id')));
 for(const a of audits)if(a.entity_kind==='fee_components'||a.entity_kind==='money_account_fees'||['finance.fee.attribute_retire','finance.money_account_fee.retire',...(options.allowCustodyFees?['finance.owner.custody_fee.retire']:[]),...(options.allowMixedFees?['finance.owner.mixed_fee.retire']:[])].includes(operations.get(a.operation_id??'')?.command_type??''))require(seenAudits.has(text(a,'id')));
 return Object.freeze({embeddedAttributions:embedded,standaloneFees:standalone,...(options.allowCustodyFees?{custodyStandaloneFees:custodyStandalone}:{}),...(options.allowMixedFees?{mixedStandaloneFees:mixedStandalone}:{}),retirements,receiptFeePostingProof:false as const,fullFeePostingProof:false as const,assurance:'internal_consistency_only' as const});
}
