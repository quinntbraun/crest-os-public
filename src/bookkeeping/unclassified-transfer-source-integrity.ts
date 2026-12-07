import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {parseUnclassifiedTransferRequest,parseUnclassifiedTransferOutcome} from './unclassified-transfer-contract.ts';
import {unclassifiedSourceContext,unclassifiedSourceRow} from './unclassified-source-context.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';

type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_TRANSFER_SOURCE_INTEGRITY_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function money(value:unknown){require(typeof value==='string'&&/^[1-9][0-9]{0,18}$/.test(value)&&BigInt(value)<=9223372036854775807n);return BigInt(value);}
const sha=(value:unknown)=>createHash('sha256').update(postgresJsonb(value)).digest('hex');

// Interpret the noncash P34 dispatch; subsequent real-money legs retain the
// ordinary transfer verifier. The original P33 withdrawal is never replayed.
export function inspectUnclassifiedTransfer(capture:CurrentBusinessRows,transfer:Row,projectedLeg:Row){
 const retained=unclassifiedSourceRow(capture,'crest.business_transfer_legs',projectedLeg);
 if(!retained||retained.row.unclassified_dispatch_resolution_id===null)return undefined;
 const full=unclassifiedSourceContext(capture)!;unclassifiedSourceRow(capture,'crest.business_money_transfers',transfer);
 const sources=new Map(full.sources.map(source=>[source.source,source]));
 const rows=(name:string)=>{const source=sources.get(name);require(source);return source.rows;};
 function index(name:string,key='id'){const result=new Map<string,Row>();for(const row of rows(name)){const id=text(row,key);require(customerUuid(id)&&!result.has(id));result.set(id,row);}return result;}
 function get(map:Map<string,Row>,id:unknown){require(typeof id==='string');const row=map.get(id);require(row);return row;}
 const details=index('crest.unclassified_transfer_dispatch_resolutions'),resolutions=index('crest.unclassified_outflow_resolutions'),items=index('crest.unclassified_money_items'),events=index('crest.financial_events'),groups=index('crest.atomic_finance_groups'),operations=index('crest_private.operations','operation_id');
 const channels=index('crest.money_channel_versions'),accounts=index('crest.accounts'),mappings=index('crest.account_mapping_versions'),periods=index('crest.accounting_periods');
 const first=retained.row,initial=get(resolutions,first.unclassified_dispatch_resolution_id),detail=get(details,initial.id),item=get(items,initial.item_id),origin=get(channels,item.channel_version_id),destination=get(channels,first.destination_version_id);
 require(first.kind==='dispatch'&&initial.action==='classify'&&initial.cause==='transfer_dispatch'&&item.kind==='outflow'&&detail.transfer_id===transfer.id&&detail.leg_id===first.id&&first.transfer_id===transfer.id);
 require(first.origin_version_id===origin.id&&origin.channel_id===transfer.origin_channel_id&&origin.account_id===transfer.origin_account_id&&destination.channel_id===transfer.destination_channel_id&&destination.account_id===transfer.destination_account_id&&origin.account_id!==destination.account_id);
 for(const channel of [origin,destination]){const account=get(accounts,channel.account_id);require(channel.ownership_scope==='dedicated_business'&&['bank','wallet'].includes(text(channel,'kind'))&&account.account_type==='asset'&&account.normal_side==='debit'&&account.currency==='USD'&&account.report_role==='money'&&account.control_kind===channel.kind);}
 require(first.gross_cents===transfer.gross_cents&&first.gross_cents===initial.cents&&first.operation_id===transfer.operation_id&&first.operation_id===initial.operation_id&&first.created_by===transfer.created_by&&first.created_by===initial.created_by);
 require(first.net_cents===null&&first.fee_cents===null&&first.fee_state===null&&first.fee_mapping_id===null&&first.fee_confirmation===null&&first.inflow_evidence_id===null&&first.inflow_confirmation===null);
 const initialBody=parseUnclassifiedTransferRequest(parseRecoveryJson(text(detail,'request')),capture.businessId),transit=get(mappings,detail.transit_mapping_id),transitAccount=get(accounts,transit.account_id),clearing=get(mappings,item.clearing_mapping_id);
 require(transit.purpose==='transfer_transit'&&transitAccount.code==='1060'&&transitAccount.account_type==='asset'&&transitAccount.normal_side==='debit'&&transitAccount.control_kind==='transfer_transit'&&transitAccount.currency==='USD'&&![origin.account_id,destination.account_id].includes(transitAccount.id));
 require(first.transit_mapping_id===transit.id&&first.outflow_evidence_id===item.evidence_id&&first.actual_on===initialBody.effectiveOn&&transfer.fee_expectation_cents===initialBody.feeExpectationCents&&first.outflow_confirmation===initialBody.evidence.reference&&first.settlement_reference===initialBody.evidence.reference&&first.settlement_sha256===initialBody.evidence.sha256&&first.reason===initialBody.reason);
 const relevant=[...details.values()].filter(row=>row.transfer_id===transfer.id),reversals:{sequence:bigint;cents:bigint;id:string}[]=[];
 require(relevant.length>0&&relevant.length<=10000);let initialEvent:Row|undefined,initialAuditId:string|undefined;
 for(const d of relevant){
  const r=get(resolutions,d.id),e=get(events,r.event_id),g=get(groups,e.group_id),op=get(operations,r.operation_id),period=get(periods,e.period_id),body=parseUnclassifiedTransferRequest(parseRecoveryJson(text(d,'request')),capture.businessId);
  const amount=money(r.cents);require(r.cause==='transfer_dispatch'&&r.item_id===item.id&&r.money_movement_id===null&&r.external_evidence_id===null&&r.economic_on===item.actual_on&&d.leg_id===first.id&&d.transit_mapping_id===transit.id);
  require(body.itemId===item.id&&body.transferId===transfer.id&&body.legId===first.id&&body.transitMappingId===transit.id&&body.reference.resolutionId===r.id&&body.reference.operationId===r.operation_id&&body.reference.recoveryEpoch===op.recovery_epoch&&body.action===r.action&&body.cents===r.cents&&body.reversesId===r.reverses_id&&body.originalSourceSha256===r.original_source_sha256);
  require(body.destinationChannelId===destination.channel_id&&body.destinationVersion===destination.version&&body.feeExpectationCents===transfer.fee_expectation_cents&&customerDate(e.effective_on)&&body.effectiveOn===e.effective_on&&e.effective_on>=text(item,'actual_on')&&e.effective_on>=text(period,'starts_on')&&e.effective_on<=text(period,'through_on'));
  require(e.template==='P34'&&e.template_version==='1'&&e.event_sequence==='1'&&e.zero_effect_reason===null&&e.time_zone===period.time_zone&&e.period_generation===body.expectedGeneration&&customerVersion(e.period_generation,true)&&BigInt(e.period_generation)%2n===0n&&e.reopened_generation===(e.period_generation==='0'?null:e.period_generation));
  if(e.period_generation!=='0')require(rows('crest.accounting_period_locks').some(lock=>lock.period_id===e.period_id&&lock.generation===e.period_generation&&lock.state==='reopened'));
  for(const key of Object.keys(e))if(key.endsWith('_id')&&!['id','business_id','group_id','period_id'].includes(key))require(e[key]===null);
  require(g.operation_id===r.operation_id&&g.created_by===r.created_by&&g.recovery_epoch===op.recovery_epoch&&customerVersion(g.commit_sequence)&&rows('crest.financial_events').filter(event=>event.group_id===g.id).length===1);
  require(op.command_type==='finance.unclassified_outflow.transfer'&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===r.created_by&&op.created_by===r.created_by&&op.origin==='manual'&&op.import_row_id===null&&customerUuid(op.recovery_epoch)&&customerInstant(op.created_at)&&customerInstant(op.committed_at)&&customerInstant(r.created_at)&&customerInstant(e.posted_at)&&op.created_at<=r.created_at&&r.created_at<=e.posted_at&&e.posted_at<=op.committed_at);
  require(op.payload_hash===sha(['finance.unclassified_outflow.transfer',1,capture.businessId,r.created_by,op.recovery_epoch,body]));
  require(r.source_sha256===sha(['crest.unclassified-transfer-dispatch.v1',capture.businessId,r.created_by,op.recovery_epoch,e.id,e.period_id,e.period_generation,e.time_zone,item.actual_on,clearing.id,transit.id,body]));
  const receipt={schemaVersion:1,businessId:capture.businessId,resolutionId:r.id,itemId:item.id,operationId:r.operation_id,eventId:e.id,body,sourceSha256:r.source_sha256,revision:r.revision,historySha256:r.history_sha256,unresolvedCents:r.unresolved_after,moneyMovementRecorded:false};
  const parsed=parseRecoveryJson(text(op,'result'));require(isDeepStrictEqual(parsed,receipt));require(parseUnclassifiedTransferOutcome({state:'committed',receipt:parsed},body).state==='committed');
  require(r.previous_revision===(body.expectedRevision==='0'?null:body.expectedRevision)&&BigInt(text(r,'revision'))===BigInt(body.expectedRevision)+1n);
  const audit=verifyRetainedFinancialSourceAudit(rows('crest_private.audit_events'),op,'unclassified_outflow_resolutions',text(r,'id'),text(r,'action'),body.reason,receipt);
  require(rows('crest.money_movements').every(movement=>movement.event_id!==e.id));
  const journals=rows('crest.journal_entries').filter(entry=>entry.event_id===e.id);require(journals.length===1&&journals[0]!.entry_sequence==='1');
  const lines=rows('crest.journal_lines').filter(line=>line.entry_id===journals[0]!.id);require(lines.length===2);
  for(const [mapping,purpose]of [[transit,'unclassified_transfer_target'],[clearing,'unclassified_transfer_clearing']] as const){
   const debit=(mapping===transit)===(r.action==='classify'),found=lines.filter(line=>line.account_id===mapping.account_id&&line.fixed_mapping_id===mapping.id&&line.purpose===purpose&&line.debit_cents===(debit?amount.toString():'0')&&line.credit_cents===(debit?'0':amount.toString()));require(found.length===1);
   for(const key of Object.keys(found[0]!))if(key.endsWith('_id')&&!['id','business_id','entry_id','account_id','fixed_mapping_id'].includes(key))require(found[0]![key]===null);
  }
  require(text(transit,'effective_from')<=body.effectiveOn);
  if(r.id===initial.id){
   require(r.action==='classify'&&r.reverses_id===null&&r.original_source_sha256===null&&first.created_at!<=e.posted_at&&transfer.created_at!<=e.posted_at&&destination.active==='true'&&text(destination,'effective_from')<=body.effectiveOn);
   require(![...channels.values()].some(version=>version.channel_id===destination.channel_id&&version.created_at!<=g.created_at!&&version.effective_from!<=body.effectiveOn&&(version.effective_from!>destination.effective_from!||version.effective_from===destination.effective_from&&BigInt(text(version,'version'))>BigInt(text(destination,'version')))));
   require(![...mappings.values()].some(mapping=>mapping.purpose==='transfer_transit'&&mapping.created_at!<=g.created_at!&&mapping.effective_from!<=body.effectiveOn&&mapping.effective_from!>transit.effective_from!));
   initialEvent=e;initialAuditId=text(audit,'id');
  }else{require(r.action==='reverse'&&r.reverses_id===initial.id&&r.original_source_sha256===initial.source_sha256&&e.effective_on>=text(first,'actual_on'));reversals.push({sequence:BigInt(text(g,'commit_sequence')),cents:amount,id:text(r,'id')});}
 }
 require(initialEvent&&initialAuditId&&reversals.reduce((sum,row)=>sum+row.cents,0n)<=money(initial.cents));
 const initialSequence=BigInt(text(get(groups,initialEvent.group_id),'commit_sequence'));require(reversals.every(row=>row.sequence>initialSequence));
 return Object.freeze({event:initialEvent,auditId:initialAuditId,transitAccountId:text(transitAccount,'id'),originalWithdrawalOn:text(item,'actual_on'),reversals:Object.freeze(reversals.map(row=>Object.freeze(row)))});
}
