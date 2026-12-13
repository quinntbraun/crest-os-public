import {financeAccountReviewReason} from './finance-account-contract.ts';
// Independent source verification: no database callbacks, triggers or readiness flags.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,customerDate,customerInstant,customerVersion} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {openingTransferSourceAdditions,openingTransferSourceExtensions} from './opening-transfer-source-columns.ts';
import {parseOpeningTransferSaveRequest,parseOpeningTransferReceipt,openingTransferReceiptMatches,parseOpeningTransferOutcome} from './opening-transfer-command-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=Readonly<Record<string,string|null>>;
function require(value:unknown):asserts value{if(!value)throw Error('OPENING_TRANSFER_SOURCE_INTEGRITY_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function amount(value:unknown){require(isFinanceCents(value));return BigInt(value);}
function parsed(value:unknown){require(typeof value==='string');return parseRecoveryJson(value);}
const sha=(value:string)=>createHash('sha256').update(value,'utf8').digest('hex');
// Closed commands use numeric1 only; cents and versions remain exact strings.
function jsonb(value:unknown):string{
 if(value===null||typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
 if(typeof value==='number'){require(value===1);return '1';}
 if(Array.isArray(value))return '['+value.map(jsonb).join(', ')+']';
 require(value&&typeof value==='object');const record=value as Record<string,unknown>;
 const keys=Object.keys(record).sort((a,b)=>Buffer.byteLength(a)-Buffer.byteLength(b)||Buffer.compare(Buffer.from(a),Buffer.from(b)));
 return '{'+keys.map(key=>JSON.stringify(key)+': '+jsonb(record[key])).join(', ')+'}';
}
// This proves this source family only. The complete finance and opening kernels
// must also run before an export/recovery can claim complete source consistency.
export function verifyOpeningTransferSourceIntegrity(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>){
 require(customerUuid(capture.businessId));const sources=new Map(capture.sources.map(source=>[source.source,source]));require(sources.size===capture.sources.length);
 for(const descriptor of openingTransferSourceAdditions){const source=sources.get(descriptor.source);require(source&&isDeepStrictEqual(source.columns,descriptor.columns));}
 for(const descriptor of openingTransferSourceExtensions){const source=sources.get(descriptor.source);require(source&&descriptor.columns.every(column=>source.columns.includes(column)));}
 for(const source of sources.values())for(const row of source.rows)require((source.source==='crest.businesses'?row.id:row.business_id)===capture.businessId&&Object.keys(row).length===source.columns.length&&source.columns.every(key=>Object.hasOwn(row,key)&&(row[key]===null||typeof row[key]==='string')));
 const rows=(name:string)=>{const source=sources.get(name);require(source);return source.rows;};
 function index(name:string,key='id'){const map=new Map<string,Row>();for(const row of rows(name)){const id=text(row,key);require(customerUuid(id)&&!map.has(id));map.set(id,row);}return map;}
 const settlements=index('crest.opening_transfer_settlements'),components=index('crest.opening_posted_components'),cutovers=index('crest.opening_cutovers'),channels=index('crest.money_channel_versions'),accounts=index('crest.accounts'),mappings=index('crest.account_mapping_versions'),events=index('crest.financial_events'),groups=index('crest.atomic_finance_groups'),entries=index('crest.journal_entries'),movements=index('crest.money_movements'),evidence=index('crest.external_money_evidence'),operations=index('crest_private.operations','operation_id'),periods=index('crest.accounting_periods');
 const audits=rows('crest_private.audit_events'),lines=rows('crest.journal_lines'),selected=(list:Iterable<Row>,key:string,id:string)=>[...list].filter(row=>row[key]===id);
 const seenOps=new Set<string>(),seenEvents=new Set<string>(),seenAudits=new Set<string>(),seenSequences=new Set<string>();
 const identityKeys=new Set<string>();for(const row of evidence.values()){const key=JSON.stringify([row.provider_namespace,row.external_account_id,row.id_namespace,row.external_id]);require(!identityKeys.has(key));identityKeys.add(key);}
 function auditProof(op:Row,receipt:unknown,kind:string,id:string,action:string,reason:string){
  require(financeAccountReviewReason(reason)&&[...reason].length<=1000);
  const found=selected(audits,'operation_id',text(op,'operation_id'));require(found.length===1);const a=found[0]!,delta={schemaVersion:1,before:null,after:receipt};
  require(customerUuid(a.id)&&!seenAudits.has(text(a,'id'))&&a.actor_id===op.actor_id&&a.created_by===op.actor_id&&a.entity_kind===kind&&a.entity_id===id&&a.entity_version==='1'&&a.action===action&&a.reason===reason&&a.origin==='manual'&&a.import_row_id===null&&isDeepStrictEqual(parsed(a.delta),delta)&&customerInstant(a.recorded_at)&&a.created_at===a.recorded_at&&a.recorded_at>=text(op,'created_at')&&a.recorded_at<=text(op,'committed_at'));
  const payload={schemaVersion:1,hashFormat:'pg17-jsonb-text-utf8-v1',id:a.id,businessId:a.business_id,operationId:a.operation_id,actorId:a.actor_id,createdBy:a.created_by,entityKind:a.entity_kind,entityId:a.entity_id,entityVersion:a.entity_version,action:a.action,reason:a.reason,delta,origin:a.origin,importRowId:a.import_row_id,databasePrincipal:a.database_principal,recordedAt:a.recorded_at,effectiveAt:a.effective_at};
  require(a.hash_input===a.payload&&sha(text(a,'hash_input'))===a.event_hash&&isDeepStrictEqual(parsed(a.payload),payload));seenAudits.add(text(a,'id'));return a;
 }
 function operationProof(op:Row){require(op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&customerUuid(op.actor_id)&&op.created_by===op.actor_id&&customerUuid(op.recovery_epoch)&&op.origin==='manual'&&op.import_row_id===null&&customerInstant(op.created_at)&&customerInstant(op.committed_at)&&op.created_at<=op.committed_at);}
 let principal=0n,remainingTotal=0n,feeTotal=0n,settledLots=0;
 for(const c of components.values())if(c.source_kind==='transfer_transit'){
  const cutover=cutovers.get(text(c,'cutover_id'));require(cutover&&customerDate(cutover.cutover_on)&&customerInstant(cutover.posted_at)&&amount(c.debit_cents)>0n&&c.credit_cents==='0');
  const basis=parsed(c.basis);require(basis&&typeof basis==='object'&&!Array.isArray(basis));const source=(basis as Record<string,unknown>).source;require(source&&typeof source==='object'&&!Array.isArray(source));const detail=(source as Record<string,unknown>).detail;require(detail&&typeof detail==='object'&&!Array.isArray(detail));const d=detail as Record<string,unknown>;
  require((source as Record<string,unknown>).amountCents===c.debit_cents&&customerUuid(d.originAccountId)&&customerUuid(d.destinationAccountId)&&d.originAccountId!==d.destinationAccountId&&customerInstant(d.departedAt));
  const transit=accounts.get(text(c,'account_id'));require(transit&&transit.code==='1060'&&transit.account_type==='asset'&&transit.normal_side==='debit'&&transit.control_kind==='transfer_transit'&&transit.currency==='USD');
  const history=selected(settlements.values(),'component_id',text(c,'id'));require(history.length<=10000);
  const eventFor=new Map<string,Row>();for(const s of history){const found=selected(events.values(),'opening_transfer_settlement_id',text(s,'id'));require(found.length===1);eventFor.set(text(s,'id'),found[0]!);}
  const sequence=(s:Row)=>{const g=groups.get(text(eventFor.get(text(s,'id'))!,'group_id'));require(g&&customerVersion(g.commit_sequence));return BigInt(g.commit_sequence);};history.sort((a,b)=>sequence(a)<sequence(b)?-1:1);
  let remaining=amount(c.debit_cents);
  for(const s of history){
   const e=eventFor.get(text(s,'id'))!,g=groups.get(text(e,'group_id')),op=operations.get(text(s,'operation_id')),target=channels.get(text(s,'target_version_id'));require(g&&op&&target&&!seenOps.has(text(s,'operation_id'))&&!seenEvents.has(text(e,'id'))&&!seenSequences.has(text(g,'commit_sequence')));
   seenOps.add(text(s,'operation_id'));seenEvents.add(text(e,'id'));seenSequences.add(text(g,'commit_sequence'));operationProof(op);
   require(op.command_type==='finance.opening_transfer.record'&&op.actor_id===s.created_by&&g.operation_id===s.operation_id&&g.created_by===s.created_by&&g.recovery_epoch===op.recovery_epoch&&customerUuid(s.created_by)&&customerInstant(s.created_at)&&s.created_at>=cutover.posted_at&&s.created_at>=text(op,'created_at')&&customerInstant(e.posted_at)&&e.posted_at>=s.created_at&&e.posted_at<=text(op,'committed_at'));
   require(s.expected_remaining_cents===remaining.toString()&&customerDate(s.actual_on)&&s.actual_on>=cutover.cutover_on&&target.account_id===d[s.kind==='return'?'originAccountId':'destinationAccountId']&&target.account_id!==c.account_id&&target.ownership_scope==='dedicated_business'&&['bank','wallet'].includes(text(target,'kind'))&&target.active==='true'&&customerVersion(target.version)&&target.effective_from!<=s.actual_on);
   require(![...channels.values()].some(v=>v.channel_id===target.channel_id&&v.effective_from!<=s.actual_on!&&v.effective_from!>target.effective_from!));
   const account=accounts.get(text(target,'account_id'));require(account&&account.account_type==='asset'&&account.normal_side==='debit'&&account.report_role==='money'&&account.currency==='USD'&&account.control_kind===target.kind&&(target.kind==='bank'?/^100[0-9]([.-][A-Za-z0-9]+)*$/.test(text(account,'code')):/^(1030|1040|1050|1090)([.-][A-Za-z0-9]+)*$/.test(text(account,'code'))));
   const x=s.inflow_evidence_id===null?null:evidence.get(text(s,'inflow_evidence_id'));if(s.net_cents!=='0')require(x&&x.external_account_id===target.account_id&&x.provider_namespace===target.provider_namespace&&x.signed_cents===s.net_cents&&x.confirmed_on===s.actual_on&&x.normalization_rule==='exact_case_v1'&&x.currency==='USD');else require(s.inflow_evidence_id===null&&s.inflow_confirmation===null);
   const request=parseOpeningTransferSaveRequest({operation:{operationId:s.operation_id,recoveryEpoch:op.recovery_epoch,componentId:c.id,settlementId:s.id},body:{settlementId:s.id,componentId:c.id,kind:s.kind,actualOn:s.actual_on,targetChannelId:target.channel_id,targetVersion:target.version,expectedRemainingCents:s.expected_remaining_cents,grossCents:s.gross_cents,netCents:s.net_cents,feeState:s.fee_state,feeCents:s.fee_cents,feeConfirmation:s.fee_confirmation,inflowEvidence:x?{namespace:x.id_namespace,id:x.external_id,rawReference:x.raw_reference,confirmation:s.inflow_confirmation}:null,settlementEvidence:{reference:s.settlement_reference,sha256:s.settlement_sha256},reason:s.reason}});
   remaining-=amount(s.gross_cents);feeTotal+=amount(s.fee_cents);require(remaining>=0n);
   const receipt=parseOpeningTransferReceipt(parsed(op.result),capture.businessId,request.operation);openingTransferReceiptMatches(receipt,request);require(receipt.openingCutoverId===c.cutover_id&&receipt.eventId===e.id&&receipt.remainingTransitCents===remaining.toString()&&sha(jsonb(['finance.opening_transfer.record',1,capture.businessId,s.created_by,op.recovery_epoch,request.body]))===op.payload_hash);
   const p=periods.get(text(e,'period_id'));require(p&&e.time_zone===p.time_zone&&e.time_zone===cutover.time_zone&&e.effective_on===s.actual_on&&e.effective_on!>=p.starts_on!&&e.effective_on!<=p.through_on!&&customerVersion(e.period_generation,true)&&BigInt(e.period_generation)%2n===0n&&e.template==='P18'&&e.template_version==='1'&&e.event_sequence==='1'&&e.reopened_generation===(e.period_generation==='0'?null:e.period_generation)&&(e.period_generation==='0'||rows('crest.accounting_period_locks').some(lock=>lock.period_id===e.period_id&&lock.generation===e.period_generation&&lock.state==='reopened'))&&e.zero_effect_reason===null&&selected(events.values(),'group_id',text(g,'id')).length===1);
   for(const key of Object.keys(e))if(key.endsWith('_id')&&!['id','business_id','group_id','period_id','opening_transfer_settlement_id'].includes(key))require(e[key]===null);
   const ms=selected(movements.values(),'event_id',text(e,'id'));require(ms.length===(s.net_cents==='0'?0:1));for(const m of ms){require(m.opening_transfer_settlement_id===s.id&&m.account_id===target.account_id&&m.evidence_id===s.inflow_evidence_id&&m.signed_cents===s.net_cents);for(const key of Object.keys(m))if(key.endsWith('_id')&&!['id','business_id','event_id','account_id','evidence_id','opening_transfer_settlement_id'].includes(key))require(m[key]===null);}
   const js=selected(entries.values(),'event_id',text(e,'id'));require(js.length===1&&js[0]!.entry_sequence==='1');
   const expected=[{account:c.account_id,purpose:'opening_transfer_transit',debit:'0',credit:s.gross_cents,mapping:null as string|null,movement:null as string|null}];
   for(const m of ms)expected.push({account:target.account_id,purpose:'opening_transfer_money',debit:text(s,'net_cents'),credit:'0',mapping:null,movement:text(m,'id')});
   if(s.fee_cents!=='0'){
    const mapping=mappings.get(text(s,'fee_mapping_id'));require(mapping&&mapping.purpose==='fee'&&mapping.effective_from!<=s.actual_on&&!([...mappings.values()].some(v=>v.purpose==='fee'&&v.effective_from!<=s.actual_on!&&v.effective_from!>mapping.effective_from!)));
    const a=accounts.get(text(mapping,'account_id'));require(a&&a.code==='5300'&&a.account_type==='expense'&&a.normal_side==='debit'&&a.currency==='USD'&&a.control_kind===null&&a.id!==target.account_id&&a.id!==c.account_id);expected.push({account:a.id,purpose:'opening_transfer_fee',debit:text(s,'fee_cents'),credit:'0',mapping:text(mapping,'id'),movement:null});
   }else require(s.fee_mapping_id===null);
   const actual=selected(lines,'entry_id',text(js[0]!,'id'));require(actual.length===expected.length);
   for(const ex of expected)require(actual.filter(l=>l.opening_transfer_settlement_id===s.id&&l.account_id===ex.account&&l.purpose===ex.purpose&&l.debit_cents===ex.debit&&l.credit_cents===ex.credit&&l.fixed_mapping_id===ex.mapping&&l.money_movement_id===ex.movement).length===1);
   for(const l of actual)for(const key of Object.keys(l))if(key.endsWith('_id')&&!['id','business_id','entry_id','account_id','money_movement_id','fixed_mapping_id','opening_transfer_settlement_id'].includes(key))require(l[key]===null);
   auditProof(op,receipt,'opening_transfer_settlements',text(s,'id'),'record',text(s,'reason'));
  }
  principal+=amount(c.debit_cents);remainingTotal+=remaining;if(history.length)settledLots++;
 }
 for(const s of settlements.values())require(seenOps.has(text(s,'operation_id')));
 for(const e of events.values())if(e.opening_transfer_settlement_id!==null)require(settlements.has(text(e,'opening_transfer_settlement_id'))&&seenEvents.has(text(e,'id')));
 for(const m of movements.values())require(m.opening_transfer_settlement_id===(events.get(text(m,'event_id'))?.opening_transfer_settlement_id??null));
 for(const l of lines){const j=entries.get(text(l,'entry_id'));require(j&&l.opening_transfer_settlement_id===(events.get(text(j,'event_id'))?.opening_transfer_settlement_id??null));}
 let retirements=0;for(const op of operations.values()){
  if(op.command_type==='finance.opening_transfer.record')require(seenOps.has(text(op,'operation_id')));
  if(op.command_type!=='finance.opening_transfer.retire')continue;operationProof(op);require(!seenOps.has(text(op,'operation_id'))&&!([...groups.values()].some(g=>g.operation_id===op.operation_id)));
  const raw=parsed(op.result);require(raw&&typeof raw==='object'&&!Array.isArray(raw));const r=raw as Record<string,unknown>,operation={operationId:op.operation_id,recoveryEpoch:r.originalEpoch,componentId:r.componentId,settlementId:r.settlementId};
  const result=parseOpeningTransferOutcome({state:'retired',receipt:raw},capture.businessId,operation,text(op,'recovery_epoch'),'lookup');require(result.state==='retired'&&result.receipt.reviewEpoch===op.recovery_epoch);
  const audit=selected(audits,'operation_id',text(op,'operation_id'));require(audit.length===1);const a=auditProof(op,raw,'operations',text(op,'id'),'retire',text(audit[0]!,'reason'));require(a.id===result.receipt.auditEventId&&sha(jsonb(['finance.opening_transfer.retire',1,capture.businessId,op.actor_id,raw,a.reason]))===op.payload_hash);retirements++;
 }
 for(const a of audits)if(a.entity_kind==='opening_transfer_settlements'||operations.get(a.operation_id??'')?.command_type==='finance.opening_transfer.retire')require(seenAudits.has(text(a,'id')));
 return Object.freeze({settlements:settlements.size,settledLots,retirements,openingPrincipalCents:principal.toString(),remainingTransitCents:remainingTotal.toString(),feeCents:feeTotal.toString(),assurance:'internal_consistency_only' as const,completeBackup:false as const});
}
