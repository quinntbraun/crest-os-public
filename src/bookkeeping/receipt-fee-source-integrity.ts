import {unclassifiedSourceContext} from './unclassified-source-context.ts';
import {parseOwnerCustodyReceiptResult} from './owner-custody-receipt-contract.ts';
// Independent held150 P03 fee reconstruction; no database callbacks or flags.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {feeSourceJsonb,verifyFeeSourceHashes} from './fee-source-hashes.ts';
import {parseDirectReceiptFeeResult} from './direct-receipt-fee-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {calculateInclusiveFinanceCharge,isFinanceCents,isFinanceDecimalRate} from './finance-inclusive-charge.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('RECEIPT_FEE_SOURCE_INTEGRITY_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function money(value:unknown){require(isFinanceCents(value));return BigInt(value);}
function json(value:unknown){require(typeof value==='string');return parseRecoveryJson(value);}
const hash=(value:string)=>createHash('sha256').update(value,'utf8').digest('hex');
const digest=(value:unknown)=>hash(feeSourceJsonb(value));
function note(value:unknown,max=1000){require(financeAccountReviewReason(value)&&[...value].length<=max);}
function noOtherIds(row:Row,allowed:readonly string[]){for(const key of Object.keys(row))if(key.endsWith('_id')&&!allowed.includes(key))require(row[key]===null);}
function localDay(instant:string,zone:string){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(instant));
 const part=(type:string)=>parts.find(item=>item.type===type)?.value;return part('year')+'-'+part('month')+'-'+part('day');
}
export function verifyReceiptFeeSourceIntegrity(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>,candidate?:'ownerCustody'|'ownerFunding'|'ownerOpening'|'ownerActualReturn'|'ownerMixedFee'){
 verifyFeeSourceHashes(capture,candidate);
 const sources=new Map(capture.sources.map(source=>[source.source,source]));
 const rows=(name:string)=>{const source=sources.get('crest.'+name)??sources.get(name);require(source);return source.rows;};
 function index(name:string,key='id'){const result=new Map<string,Row>();for(const row of rows(name)){const id=text(row,key);require(customerUuid(id)&&!result.has(id));result.set(id,row);}return result;}
 function get(values:Map<string,Row>,id:string|null|undefined){require(typeof id==='string');const value=values.get(id);require(value);return value;}
 const payments=index('payments'),events=index('financial_events'),groups=index('atomic_finance_groups'),entries=index('journal_entries'),movements=index('money_movements'),evidence=index('external_money_evidence'),channels=index('money_channel_versions'),accounts=index('accounts'),mappings=index('account_mapping_versions'),taxProfiles=index('tax_profiles'),taxMappings=index('tax_payable_mapping_versions'),operations=index('crest_private.operations','operation_id'),periods=index('accounting_periods'),receivables=index('receivable_items'),origins=index('funding_origins'),partitions=index('funding_partitions'),allocations=index('allocation_events'),lots=index('customer_fund_lots'),tips=index('tip_realizations'),openingOrigins=index('opening_receivable_origins'),cutovers=index('opening_cutovers'),customers=index('customers');
 const custodyMovements=(candidate==='ownerCustody'||candidate==='ownerFunding'||candidate==='ownerOpening'||candidate==='ownerActualReturn'||candidate==='ownerMixedFee')?index('owner_custody_movements'):new Map<string,Row>(),custodyLots=(candidate==='ownerCustody'||candidate==='ownerFunding'||candidate==='ownerOpening'||candidate==='ownerActualReturn'||candidate==='ownerMixedFee')?index('owner_custody_lots'):new Map<string,Row>();
 const fees=index('receipt_embedded_fees','payment_id'),lines=rows('journal_lines'),audits=rows('crest_private.audit_events'),selected=(list:Iterable<Row>,key:string,id:string)=>[...list].filter(row=>row[key]===id);
 const seenEvents=new Set<string>(),seenOperations=new Set<string>(),seenZeroEvidence=new Set<string>(),seenFeeLines=new Set<string>(),checkedReceivables=new Set<string>();let positive=0,zero=0,unknown=0,unknownCustody=0,tipReceipts=0,custodyReceiptCount=0;
 function mappingAt(id:string|null|undefined,purpose:string,day:string){const m=get(mappings,id);require(m.purpose===purpose&&customerDate(m.effective_from)&&m.effective_from<=day&&![...mappings.values()].some(other=>other.purpose===purpose&&other.effective_from!<=day&&other.effective_from!>m.effective_from!));return m;}
 function fixedAccount(mapping:Row,code:string,type:string,side:string,control:string|null){const account=get(accounts,mapping.account_id);require(account.code===code&&account.account_type===type&&account.normal_side===side&&account.control_kind===control&&account.currency==='USD');return account;}
 // A dishonored payment can reopen AR after the approved opening.
 // Require the exact original 183 source already checked by the settlement replay.
 const retained=unclassifiedSourceContext(capture);
 const earlier=new Map<string,Row>();
 if(retained?.profile==='crest.settlement-close-business.v1'){
  const history=retained.sources.find(s=>s.source==='crest.legacy_settlements');
  require(history);
  for(const d of history.rows)if(d.kind==='charge_failure'){
   const id=text(d,'id');
   require(customerUuid(id)&&!earlier.has(id));
   earlier.set(id,d);
  }
 }
 function originEvent(r:Row){
  if(r.invoice_id!==null){const found=selected(events.values(),'invoice_id',text(r,'invoice_id')).filter(e=>e.template==='P01'||e.template==='P02');require(found.length===1);return found[0]!;}
  if(r.opening_origin_id===null){
   const d=get(earlier,r.id),event=get(events,d.event_id),group=get(groups,event.group_id);
   require(d.business_id===capture.businessId&&d.id===d.event_id&&d.customer_id===r.customer_id&&d.cents===r.original_cents
    &&event.template==='P11'&&event.effective_on===d.effective_on&&group.operation_id===d.operation_id);
   return event;
  }
  const opening=get(openingOrigins,r.opening_origin_id),cutover=get(cutovers,opening.cutover_id);require(opening.customer_id===r.customer_id&&rows('opening_posted_components').some(c=>c.id===opening.component_id&&c.receivable_id===r.id&&c.account_id===r.account_id&&c.source_kind==='receivable'));return get(events,cutover.event_id);
 }
 function receivableHistory(r:Row){
  if(checkedReceivables.has(text(r,'id')))return;checkedReceivables.add(text(r,'id'));const original=money(r.original_cents),origin=originEvent(r),deltas=new Map<string,{day:string;sequence:bigint;eventSequence:bigint;cents:bigint}>();
  for(const l of selected(lines,'receivable_id',text(r,'id'))){const e=get(events,get(entries,l.entry_id).event_id);if(e.id===origin.id)continue;const g=get(groups,e.group_id),id=text(e,'id'),value=deltas.get(id)??{day:text(e,'effective_on'),sequence:BigInt(text(g,'commit_sequence')),eventSequence:BigInt(text(e,'event_sequence')),cents:0n};value.cents+=money(l.debit_cents)-money(l.credit_cents);deltas.set(id,value);}
  let outstanding=original;for(const delta of [...deltas.values()].sort((a,b)=>a.day.localeCompare(b.day)||(a.sequence<b.sequence?-1:a.sequence>b.sequence?1:a.eventSequence<b.eventSequence?-1:a.eventSequence>b.eventSequence?1:0))){outstanding+=delta.cents;require(outstanding>=0n&&outstanding<=original);}
 }
 for(const fee of fees.values()){
  const p=get(payments,fee.payment_id),found=selected(events.values(),'payment_id',text(p,'id'));require(found.length===1);const e=found[0]!,g=get(groups,e.group_id),op=get(operations,p.operation_id),channel=get(channels,p.channel_version_id),bank=get(accounts,p.account_id),period=get(periods,e.period_id),gross=money(p.gross_cents),net=money(fee.net_cents),cents=money(fee.cents);
  const custodyMode=(candidate==='ownerCustody'||candidate==='ownerFunding'||candidate==='ownerOpening'||candidate==='ownerActualReturn'||candidate==='ownerMixedFee')&&channel.ownership_scope==='mixed_personal';if(custodyMode)custodyReceiptCount++;
  require(gross>0n&&cents>0n&&gross===net+cents&&fee.operation_id===p.operation_id&&fee.created_by===p.created_by&&customerInstant(p.created_at)&&customerInstant(fee.created_at)&&customerInstant(e.posted_at)&&p.created_at<=fee.created_at&&fee.created_at<=e.posted_at&&customerDate(p.actual_on)&&p.actual_on>='1900-01-01'&&p.actual_on<=localDay(e.posted_at,text(e,'time_zone'))&&customers.has(text(p,'customer_id')));
  require(!seenEvents.has(text(e,'id'))&&!seenOperations.has(text(op,'operation_id'))&&e.template==='P03'&&e.template_version==='1'&&e.event_sequence==='1'&&e.effective_on===p.actual_on&&e.zero_effect_reason===null);seenEvents.add(text(e,'id'));seenOperations.add(text(op,'operation_id'));noOtherIds(e,['id','business_id','group_id','period_id','payment_id','tip_realization_id']);
  require(op.command_type==='finance.receipt.record'&&op.schema_version==='1'&&op.state==='committed'&&op.result_schema_version===(custodyMode?'7':net===0n?'5':'4')&&op.actor_id===p.created_by&&op.created_by===p.created_by&&op.origin==='manual'&&op.import_row_id===null&&customerUuid(op.recovery_epoch)&&customerInstant(op.created_at)&&customerInstant(op.committed_at)&&op.created_at<=p.created_at&&e.posted_at<=op.committed_at);
  require(g.operation_id===op.operation_id&&g.created_by===p.created_by&&g.recovery_epoch===op.recovery_epoch&&customerVersion(g.commit_sequence)&&selected(events.values(),'group_id',text(g,'id')).length===1);
  require(e.time_zone===period.time_zone&&period.starts_on!<=p.actual_on&&p.actual_on<=period.through_on!&&customerVersion(e.period_generation,true)&&BigInt(e.period_generation)%2n===0n&&e.reopened_generation===(e.period_generation==='0'?null:e.period_generation)&&(e.period_generation==='0'||rows('accounting_period_locks').some(lock=>lock.period_id===e.period_id&&lock.generation===e.period_generation&&lock.state==='reopened')));
  require(channel.account_id===p.account_id&&channel.active==='true'&&channel.ownership_scope===(custodyMode?'mixed_personal':'dedicated_business')&&['bank','wallet'].includes(text(channel,'kind'))&&customerVersion(channel.version)&&channel.effective_from!<=p.actual_on&&![...channels.values()].some(v=>v.channel_id===channel.channel_id&&v.effective_from!<=p.actual_on!&&v.effective_from!>channel.effective_from!));
  require(bank.account_type==='asset'&&bank.normal_side==='debit'&&bank.control_kind===(custodyMode?'owner_custody':channel.kind)&&bank.report_role===(custodyMode?'owner_custody':'money')&&bank.currency==='USD');
  const feeMapping=mappingAt(fee.mapping_id,'fee',p.actual_on),expense=fixedAccount(feeMapping,'5300','expense','debit',null);require(expense.id!==p.account_id);note(fee.confirmation);note(p.confirmation);if(p.distinct_reason!==null)note(p.distinct_reason);
  const actualMoves=selected(movements.values(),'event_id',text(e,'id'));require(actualMoves.length===(custodyMode?0:net===0n?0:1));const move=actualMoves[0]??null;
  const actualCustody=selected(custodyMovements.values(),'event_id',text(e,'id'));require(actualCustody.length===(custodyMode&&net>0n?1:0));const custodyMove=actualCustody[0]??null;
  const receiptCustodyLots=custodyMove?selected(custodyLots.values(),'movement_id',text(custodyMove,'id')):[];require(receiptCustodyLots.length===(custodyMove?1:0));const custodyLot=receiptCustodyLots[0]??null;
  if(custodyMove)require(custodyMove.channel_id===channel.channel_id&&custodyMove.channel_version_id===channel.id&&custodyMove.owner_actor_id===channel.owner_actor_id&&custodyMove.account_id===p.account_id&&custodyMove.direction==='increase'&&custodyMove.cause==='receipt'&&custodyMove.flow==='external'&&custodyMove.cents===net.toString()&&custodyLot?.cents===net.toString()&&fee.zero_net_evidence_id===null);
  if(net>0n)positive++;else zero++;
  if(move){require(move.account_id===p.account_id&&move.signed_cents===net.toString()&&fee.zero_net_evidence_id===null);noOtherIds(move,['id','business_id','event_id','account_id','evidence_id']);}
  const evidenceId=move?.evidence_id??custodyMove?.evidence_id??fee.zero_net_evidence_id,external=evidenceId===null?null:get(evidence,evidenceId);
  if(external){require(external.external_account_id===p.account_id&&external.provider_namespace===channel.provider_namespace&&external.confirmed_on===p.actual_on&&external.signed_cents===net.toString()&&external.currency==='USD'&&external.normalization_rule==='exact_case_v1'&&external.zero_net_receipt_payment_id===(net===0n?p.id:null)&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(text(external,'id_namespace')));note(external.external_id,200);note(external.raw_reference);if(net===0n){require(!seenZeroEvidence.has(text(external,'id')));seenZeroEvidence.add(text(external,'id'));}}else if(custodyMode)unknownCustody++;else unknown++;
  const currentSequence=BigInt(text(g,'commit_sequence')),paymentDay=Date.parse(p.actual_on+'T00:00:00Z');
  if(p.distinct_reason===null)for(const earlier of payments.values())if(earlier.id!==p.id&&earlier.customer_id===p.customer_id&&earlier.gross_cents===p.gross_cents&&Math.abs(Date.parse(text(earlier,'actual_on')+'T00:00:00Z')-paymentDay)<=86400000&&get(channels,earlier.channel_version_id).kind===channel.kind){
   const previousEvents=selected(events.values(),'payment_id',text(earlier,'id'));require(previousEvents.length===1);const previous=previousEvents[0]!,previousGroup=get(groups,previous.group_id);if(BigInt(text(previousGroup,'commit_sequence'))>=currentSequence)continue;
   const previousMoves=selected(movements.values(),'event_id',text(previous,'id'));require(previousMoves.length<=1);const previousCustody=selected(custodyMovements.values(),'event_id',text(previous,'id'));require(previousCustody.length<=1);const previousEvidence=previousMoves[0]?.evidence_id??previousCustody[0]?.evidence_id??fees.get(text(earlier,'id'))?.zero_net_evidence_id??null;require(evidenceId!==null&&previousEvidence!==null);
  }
  const rootRows=selected(origins.values(),'payment_id',text(p,'id')),journals=selected(entries.values(),'event_id',text(e,'id'));require(rootRows.length===1&&journals.length===1&&journals[0]!.entry_sequence==='1');const root=rootRows[0]!,journal=journals[0]!;require(root.customer_id===p.customer_id&&root.cents===p.gross_cents&&root.currency==='USD'&&root.opening_root_id===null&&root.opening_cutover_id===null);
  const actualLines=selected(lines,'entry_id',text(journal,'id')),expectedLines:Record<string,string|null>[]=[];
  const expected=(fields:Record<string,string|null>)=>expectedLines.push({debit_cents:'0',credit_cents:'0',...fields});
  if(custodyMove)expected({purpose:'receipt_custody',account_id:p.account_id!,custody_movement_id:custodyMove.id!,debit_cents:net.toString()});
  if(move)expected({purpose:'receipt_money',account_id:p.account_id!,money_movement_id:move.id!,debit_cents:net.toString()});
  expected({purpose:'receipt_fee',account_id:expense.id!,fixed_mapping_id:feeMapping.id!,debit_cents:cents.toString()});
  const heldRows=selected(lots.values(),'receipt_event_id',text(e,'id')),tipLots=selected(lots.values(),'receipt_tip_event_id',text(e,'id'));require(heldRows.length<=1&&tipLots.length<=1);const held=heldRows[0]??null,tipLot=tipLots[0]??null;require((e.tip_realization_id===null)===(tipLot===null));
  function fundsLot(lot:Row,kind:'receipt_event_id'|'receipt_tip_event_id'){
   require(lot.origin_id===root.id&&lot.customer_id===p.customer_id&&lot[kind]===e.id&&money(lot.original_cents)>0n);noOtherIds(lot,['id','business_id','origin_id','parent_partition_id','customer_id','account_id','mapping_id',kind]);
   const mapping=mappingAt(lot.mapping_id,'customer_funds',p.actual_on!),account=fixedAccount(mapping,'2000','liability','credit','customer_funds');require(account.id===lot.account_id&&lot.opening_refundable_cents===null&&lot.opening_refund_evidence===null);return mapping;
  }
  let fundsMapping:Row|null=null,tip:Row|null=null,tipSnapshot:Record<string,unknown>|null=null,tipInput:Record<string,unknown>|null=null;
  if(held){fundsMapping=fundsLot(held,'receipt_event_id');expected({purpose:'receipt_funds',account_id:held.account_id!,fixed_mapping_id:held.mapping_id!,fund_lot_id:held.id!,credit_cents:held.original_cents!});}
  if(tipLot){
   tipReceipts++;const mapping=fundsLot(tipLot,'receipt_tip_event_id');if(fundsMapping)require(fundsMapping.id===mapping.id);fundsMapping=mapping;tip=get(tips,e.tip_realization_id);
   require(tip.fund_lot_id===tipLot.id&&tip.inclusive_cents===tipLot.original_cents&&tip.operation_id===p.operation_id&&tip.created_by===p.created_by&&tip.reason===p.confirmation&&tip.restored_settlement_component_id===null&&customerInstant(tip.created_at)&&tip.created_at>=e.posted_at&&tip.created_at<=op.committed_at);note(tip.customer_intent_evidence);
   const profile=get(taxProfiles,tip.tax_profile_id);require(profile.applicability==='tip'&&profile.service_id===null&&profile.jurisdiction===tip.jurisdiction&&profile.synthetic==='true'&&profile.effective_from!<=p.actual_on&&![...taxProfiles.values()].some(other=>other.applicability==='tip'&&other.service_id===null&&other.jurisdiction===tip!.jurisdiction&&other.effective_from!<=p.actual_on!&&other.effective_from!>profile.effective_from!));note(profile.verification_evidence);
   const revenueMapping=mappingAt(tip.revenue_mapping_id,'tips_revenue',p.actual_on),revenue=fixedAccount(revenueMapping,'4100','revenue','credit',null);require(revenue.id===tip.revenue_account_id);
   let rate='0';if(profile.treatment==='inclusive_single'){const tax=get(taxMappings,tip.tax_mapping_id);require(isFinanceDecimalRate(profile.rate)&&profile.rate!=='0'&&tax.account_id===tip.tax_account_id&&tax.jurisdiction===tip.jurisdiction&&tax.effective_from!<=p.actual_on&&![...taxMappings.values()].some(other=>other.jurisdiction===tax.jurisdiction&&other.effective_from!<=p.actual_on!&&other.effective_from!>tax.effective_from!));rate=profile.rate;}else require(profile.treatment==='non_taxable'&&profile.rate===null&&tip.tax_mapping_id===null&&tip.tax_account_id===null);
   const charge=calculateInclusiveFinanceCharge(text(tip,'inclusive_cents'),'0',rate);require(charge.netCents===tip.net_cents&&charge.taxCents===tip.tax_cents&&money(tip.last_cent)-money(tip.first_cent)+1n===money(tip.inclusive_cents));
   const claims=selected(rows('fund_lot_range_consumptions'),'tip_realization_id',text(tip,'id'));require(claims.length===1&&claims[0]!.fund_lot_id===tipLot.id&&claims[0]!.first_cent===tip.first_cent&&claims[0]!.last_cent===tip.last_cent);noOtherIds(claims[0]!,['id','business_id','fund_lot_id','tip_realization_id']);
   if(charge.netCents!=='0')expected({purpose:'tip_revenue',account_id:tip.revenue_account_id!,fixed_mapping_id:tip.revenue_mapping_id!,tip_realization_id:tip.id!,credit_cents:tip.net_cents!});
   if(charge.taxCents!=='0')expected({purpose:'tip_tax',account_id:tip.tax_account_id!,tip_realization_id:tip.id!,credit_cents:tip.tax_cents!});
   tipSnapshot={tipRealizationId:tip.id,fundingPartitionId:tipLot.parent_partition_id,firstCent:tip.first_cent,lastCent:tip.last_cent,inclusiveCents:tip.inclusive_cents,netCents:tip.net_cents,taxCents:tip.tax_cents,jurisdiction:tip.jurisdiction,taxProfileId:tip.tax_profile_id,revenueMappingId:tip.revenue_mapping_id,taxMappingId:tip.tax_mapping_id,confirmation:tip.customer_intent_evidence};
   tipInput={tipRealizationId:tip.id,cents:tip.inclusive_cents,jurisdiction:tip.jurisdiction,taxProfileId:tip.tax_profile_id,revenueMappingId:tip.revenue_mapping_id,taxMappingId:tip.tax_mapping_id,confirmation:tip.customer_intent_evidence};
  }
  const split=selected(partitions.values(),'origin_id',text(root,'id')).sort((a,b)=>Number(a.position)-Number(b.position)),applications:Record<string,string|null>[]=[],requestApplications:Record<string,string>=Object.create(null) as Record<string,string>;let used=0n;
  require(split.length>=1&&split.length<=180);const usedAllocations=new Set<string>();
  for(const [position,part]of split.entries()){
   const first=money(part.first_cent),last=money(part.last_cent),length=last-first+1n;require(part.position===String(position+1)&&first===used+1n&&length>0n&&last<=gross);used=last;
   const partApplications=selected(allocations.values(),'partition_id',text(part,'id'));
   if(held&&part.id===held.parent_partition_id){require(partApplications.length===0&&position===split.length-1&&length===money(held.original_cents));}
   else if(tipLot&&part.id===tipLot.parent_partition_id){require(partApplications.length===0&&position===split.length-1-Number(held!==null)&&tip&&first===money(tip.first_cent)&&last===money(tip.last_cent)&&length===money(tipLot.original_cents));}
   else{
    require(partApplications.length===1);const a=partApplications[0]!,r=get(receivables,a.receivable_id),origin=originEvent(r),originalGroup=get(groups,origin.group_id);require(a.event_id===e.id&&money(a.cents)===length&&r.customer_id===p.customer_id&&origin.effective_on!<=p.actual_on&&BigInt(text(originalGroup,'commit_sequence'))<currentSequence&&!Object.hasOwn(requestApplications,text(r,'id')));receivableHistory(r);usedAllocations.add(text(a,'id'));
    requestApplications[text(r,'id')]=text(a,'cents');applications.push({id:a.id!,receivableId:r.id!,fundingPartitionId:part.id!,cents:a.cents!});expected({purpose:'receipt_ar',account_id:r.account_id!,receivable_id:r.id!,allocation_event_id:a.id!,credit_cents:a.cents!});
   }
  }
  require(used===gross&&selected(allocations.values(),'event_id',text(e,'id')).every(a=>usedAllocations.has(text(a,'id'))));
  require(actualLines.length===expectedLines.length);const usedLines=new Set<string>();
  for(const item of expectedLines){const found=actualLines.filter(row=>Object.entries(item).every(([key,value])=>row[key]===value)&&Object.keys(row).every(key=>!key.endsWith('_id')||['business_id','entry_id'].includes(key)||row[key]===(item[key]??null)));require(found.length===1&&!usedLines.has(text(found[0]!,'id')));usedLines.add(text(found[0]!,'id'));if(item.purpose==='receipt_fee'){seenFeeLines.add(text(found[0]!,'id'));const components=rows('fee_components').filter(c=>c.event_id===e.id&&c.journal_line_id===found[0]!.id&&c.mode==='embedded');require(components.length>0&&components.reduce((sum,c)=>sum+money(c.cents),0n)===cents);}}
  const baseVersion=tip?3:held?2:1;require(fee.base_schema_version===String(baseVersion));const receipt={schemaVersion:net===0n?5:4,businessId:p.business_id,paymentId:p.id,eventId:e.id,customerId:p.customer_id,channelVersionId:p.channel_version_id,accountId:p.account_id,actualOn:p.actual_on,grossCents:p.gross_cents,fundingOriginId:root.id,moneyMovementId:move?.id??null,externalEvidenceId:evidenceId,applications,...held?{heldFunds:{lotId:held.id,fundingPartitionId:held.parent_partition_id,mappingId:held.mapping_id,cents:held.original_cents}}:{},...tip?{heldFunds:held?{lotId:held.id,fundingPartitionId:held.parent_partition_id,mappingId:held.mapping_id,cents:held.original_cents}:null,tip:tipSnapshot}:{},embeddedFee:{baseSchemaVersion:baseVersion,cents:fee.cents,netCents:fee.net_cents,mappingId:fee.mapping_id,accountId:expense.id,evidenceId,confirmation:fee.confirmation},...custodyMode?{schemaVersion:7,custody:{baseSchemaVersion:baseVersion,movementId:custodyMove?.id??null,lotId:custodyLot?.id??null,cents:net.toString()}}:{}};
  const input={state:'committed',receipt:json(op.result)},reference={operationId:text(op,'operation_id'),recoveryEpoch:text(op,'recovery_epoch'),paymentId:text(p,'id')};const parsed=custodyMode?parseOwnerCustodyReceiptResult(input,capture.businessId,reference):parseDirectReceiptFeeResult(input,capture.businessId,reference);require(parsed.outcome.state==='committed'&&isDeepStrictEqual(json(op.result),receipt));
  const fields:unknown[]=['finance.receipt.record',baseVersion,p.business_id,p.created_by,op.recovery_epoch,p.id,p.customer_id,channel.channel_id,BigInt(text(channel,'version')),p.actual_on,p.gross_cents,p.confirmation,p.distinct_reason,external?{namespace:external.id_namespace,id:external.external_id,rawReference:external.raw_reference}:null,requestApplications];if(fundsMapping)fields.push(fundsMapping.id);if(tipInput)fields.push(tipInput);
  require(digest(['crest.receipt-fee-request.v1',fields,{cents:fee.cents,netCents:fee.net_cents,mappingId:fee.mapping_id,confirmation:fee.confirmation}])===op.payload_hash);
  const paymentAudits=selected(audits,'operation_id',text(op,'operation_id'));require(paymentAudits.length===1);const audit=paymentAudits[0]!,delta={schemaVersion:1,before:null,after:receipt};
  require(customerUuid(audit.id)&&audit.entity_kind==='payments'&&audit.entity_id===p.id&&audit.entity_version==='1'&&audit.action==='record'&&audit.reason===p.confirmation&&audit.actor_id===p.created_by&&audit.created_by===p.created_by&&audit.origin==='manual'&&audit.import_row_id===null&&customerInstant(audit.recorded_at)&&audit.created_at===audit.recorded_at&&e.posted_at<=audit.recorded_at&&audit.recorded_at<=op.committed_at&&isDeepStrictEqual(json(audit.delta),delta));
  const payload={schemaVersion:1,hashFormat:'pg17-jsonb-text-utf8-v1',id:audit.id,businessId:audit.business_id,operationId:audit.operation_id,actorId:audit.actor_id,createdBy:audit.created_by,entityKind:audit.entity_kind,entityId:audit.entity_id,entityVersion:audit.entity_version,action:audit.action,reason:audit.reason,delta,origin:audit.origin,importRowId:audit.import_row_id,databasePrincipal:audit.database_principal,recordedAt:audit.recorded_at,effectiveAt:audit.effective_at};require(audit.payload===audit.hash_input&&hash(text(audit,'hash_input'))===audit.event_hash&&isDeepStrictEqual(json(audit.payload),payload));
 }
 for(const x of evidence.values())if(x.signed_cents==='0'||x.zero_net_receipt_payment_id!==null)require(x.signed_cents==='0'&&seenZeroEvidence.has(text(x,'id')));
 for(const move of movements.values())require(move.signed_cents!=='0');
 for(const op of operations.values())if(op.command_type==='finance.receipt.record'&&(op.result_schema_version==='4'||op.result_schema_version==='5'||(candidate==='ownerCustody'||candidate==='ownerFunding'||candidate==='ownerOpening'||candidate==='ownerActualReturn'||candidate==='ownerMixedFee')&&op.result_schema_version==='7'))require(seenOperations.has(text(op,'operation_id')));
 for(const line of lines)if(line.purpose==='receipt_fee')require(seenFeeLines.has(text(line,'id')));
 for(const e of events.values())if(e.payment_id!==null&&fees.has(text(e,'payment_id')))require(seenEvents.has(text(e,'id')));
 return Object.freeze({feeReceipts:fees.size,positiveNetReceipts:positive,zeroNetReceipts:zero,unknownBankReferences:unknown,...(candidate==='ownerCustody'||candidate==='ownerFunding'||candidate==='ownerOpening'||candidate==='ownerActualReturn'||candidate==='ownerMixedFee'&&custodyReceiptCount>0)?{unknownCustodyReferences:unknownCustody}:{},tipReceipts,receiptFeePostingProof:true as const,assurance:'internal_consistency_only' as const,completeBackup:false as const});
}
