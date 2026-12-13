import { includesOwnerRecords } from './book-source-columns.ts';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {parseCapitalRecognitionRequest,parseCapitalRecognitionOutcome} from './capital-recognition-contract.ts';
import {parseCapitalRecognitionHistory} from './capital-recognition-source.ts';
import {parseUnclassifiedCapitalRequest} from './unclassified-capital-contract.ts';
import {replayCapitalSourceCapacity} from './capital-source-capacity.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';

type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('CAPITAL_RECOGNITION_SOURCE_INTEGRITY_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
const json=(value:string|null|undefined)=>{require(typeof value==='string');return parseRecoveryJson(value);};
const sha=(value:unknown)=>createHash('sha256').update(postgresJsonb(value)).digest('hex');
const day=(instant:string,zone:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(instant));

// Reconstruct reviewed noncash recognition from original records. This does
// not estimate depreciation, market value or the completeness of Crest's books.
export function verifyCapitalRecognitionSourceIntegrity(capture:CurrentBusinessRows){
 require((includesOwnerRecords(capture.profile)||capture.profile==='crest.unclassified-business-candidate.v1')&&customerUuid(capture.businessId));
 const sources=new Map(capture.sources.map(source=>[source.source,source]));require(sources.size===capture.sources.length);
 const rows=(name:string)=>{const source=sources.get(name);require(source);return source.rows;};
 function index(name:string,key='id'){const result=new Map<string,Row>();for(const row of rows(name)){const id=text(row,key);require(customerUuid(id)&&!result.has(id));result.set(id,row);}return result;}
 function get(map:Map<string,Row>,id:unknown){require(typeof id==='string');const value=map.get(id);require(value);return value;}
 const resolutions=index('crest.unclassified_outflow_resolutions'),details=index('crest.unclassified_capital_resolutions'),events=index('crest.financial_events'),groups=index('crest.atomic_finance_groups'),operations=index('crest_private.operations','operation_id'),mappings=index('crest.account_mapping_versions'),accounts=index('crest.accounts'),periods=index('crest.accounting_periods');
 const business=rows('crest.businesses').find(row=>row.id===capture.businessId);require(business);const asOfOn=day(capture.observedAt,text(business,'timezone'));
 const seen=new Set<string>(),proofs=[];
 for(const root of resolutions.values()){
  if(root.action!=='classify'||!['fixed_asset','prepaid'].includes(text(root,'cause')))continue;
  const detail=get(details,root.id),origin=parseUnclassifiedCapitalRequest(json(detail.request),capture.businessId),rootEvent=get(events,root.event_id),rootGroup=get(groups,rootEvent.group_id),rootOperation=get(operations,root.operation_id);
  require(origin.action==='classify'&&origin.reference.resolutionId===root.id&&origin.cents===root.cents&&origin.cause===root.cause&&detail.mapping_id===origin.mappingId);
  const entries=rows('crest.capital_recognition_events').filter(row=>row.origin_id===root.id).sort((a,b)=>BigInt(text(get(groups,get(events,a.event_id).group_id),'commit_sequence'))<BigInt(text(get(groups,get(events,b.event_id).group_id),'commit_sequence'))?-1:1);require(entries.length<=10000);
  const corrections=[...resolutions.values()].filter(row=>row.reverses_id===root.id).sort((a,b)=>BigInt(text(get(groups,get(events,a.event_id).group_id),'commit_sequence'))<BigInt(text(get(groups,get(events,b.event_id).group_id),'commit_sequence'))?-1:1);
  const receipts:unknown[]=[],parents=new Map<string,{row:Row;body:ReturnType<typeof parseCapitalRecognitionRequest>;remaining:bigint}>(),active:{id:string;startsOn:string;throughOn:string}[]=[];
  let residual=origin.cause==='prepaid'?'0':origin.schedule.residualCents;
  for(const [position,h]of entries.entries()){
   const body=parseCapitalRecognitionRequest(json(h.request),capture.businessId),e=get(events,h.event_id),g=get(groups,e.group_id),op=get(operations,h.operation_id),period=get(periods,e.period_id),expense=get(mappings,h.expense_mapping_id),control=get(mappings,h.control_mapping_id),expenseAccount=get(accounts,expense.account_id),controlAccount=get(accounts,control.account_id);
   require(!seen.has(text(h,'id'))&&body.reference.recognitionId===h.id&&body.reference.operationId===h.operation_id&&body.reference.recoveryEpoch===op.recovery_epoch&&body.originId===root.id&&body.kind===h.kind&&body.action===h.action&&body.cents===h.cents&&body.startsOn===h.starts_on&&body.throughOn===h.through_on&&body.expenseMappingId===expense.id&&body.controlMappingId===control.id&&body.reversesId===h.reverses_id&&body.originalSourceSha256===h.original_source_sha256&&body.expectedRevision===position.toString());
   require((root.cause==='fixed_asset')===(h.kind==='depreciation')&&e.template===(h.kind==='depreciation'?'P25':'P32')&&e.template_version==='1'&&e.event_sequence==='1'&&e.zero_effect_reason===null&&e.effective_on===body.effectiveOn&&e.period_generation===body.expectedGeneration&&e.time_zone===period.time_zone&&e.effective_on!>=rootEvent.effective_on!&&e.effective_on!>=period.starts_on!&&e.effective_on!<=period.through_on!&&h.through_on!<=e.effective_on!);
   require(customerInstant(g.created_at)&&customerInstant(e.posted_at)&&period.created_at!<=g.created_at&&e.effective_on!<=day(g.created_at,text(e,'time_zone'))&&customerVersion(g.commit_sequence)&&BigInt(text(g,'commit_sequence'))>BigInt(text(rootGroup,'commit_sequence')));
   const generation=rows('crest.accounting_period_locks').filter(lock=>lock.period_id===period.id&&lock.created_at!<=g.created_at!).reduce((maximum,lock)=>BigInt(text(lock,'generation'))>maximum?BigInt(text(lock,'generation')):maximum,0n);require(generation%2n===0n&&e.period_generation===generation.toString()&&e.reopened_generation===(generation===0n?null:generation.toString()));
   for(const key of Object.keys(e))if(key.endsWith('_id')&&!['id','business_id','group_id','period_id'].includes(key))require(e[key]===null);
   require(g.operation_id===h.operation_id&&g.created_by===h.created_by&&g.recovery_epoch===op.recovery_epoch&&rows('crest.financial_events').filter(event=>event.group_id===g.id).length===1&&rows('crest.money_movements').every(movement=>movement.event_id!==e.id));
   require(op.command_type==='finance.capital.recognize'&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===h.created_by&&op.created_by===h.created_by&&op.origin==='manual'&&op.import_row_id===null&&customerInstant(op.created_at)&&customerInstant(op.committed_at)&&customerInstant(h.created_at)&&op.created_at<=h.created_at&&h.created_at<=e.posted_at&&e.posted_at<=op.committed_at);
   require(op.payload_hash===sha(['finance.capital.recognize',1,capture.businessId,h.created_by,op.recovery_epoch,body])&&h.source_sha256===sha(['crest.capital-recognition.v1',capture.businessId,h.created_by,op.recovery_epoch,e.id,e.period_id,e.period_generation,e.time_zone,root.source_sha256,body]));
   const receipt={schemaVersion:1,businessId:capture.businessId,recognitionId:h.id,originId:root.id,operationId:h.operation_id,eventId:e.id,body,sourceSha256:h.source_sha256,moneyMovementRecorded:false};require(isDeepStrictEqual(json(op.result),receipt));require(parseCapitalRecognitionOutcome({state:'committed',receipt},body).state==='committed');
   verifyRetainedFinancialSourceAudit(rows('crest_private.audit_events'),op,'capital_recognition_events',text(h,'id'),text(h,'action'),body.reason,receipt);receipts.push(receipt);
   require(expenseAccount.currency==='USD'&&expenseAccount.account_type==='expense'&&expenseAccount.normal_side==='debit'&&expenseAccount.control_kind===null&&expenseAccount.report_role==='expense'&&expense.account_id!==control.account_id&&text(expense,'effective_from')<=body.effectiveOn&&text(control,'effective_from')<=body.effectiveOn);
   if(h.kind==='depreciation'){
    require(expense.purpose==='depreciation_expense'&&expenseAccount.code==='6200'&&control.purpose==='accumulated_depreciation'&&controlAccount.code==='1590'&&controlAccount.account_type==='asset'&&controlAccount.normal_side==='credit'&&controlAccount.control_kind==='accumulated_depreciation'&&controlAccount.report_role==='contra_asset'&&controlAccount.currency==='USD'&&customerDate(origin.schedule.placedInServiceOn)&&h.starts_on!>=origin.schedule.placedInServiceOn&&(origin.schedule.residualCents===null||body.review.residualCents===origin.schedule.residualCents));
    residual??=body.review.residualCents;
   }else require(expense.purpose===body.categoryPurpose&&control.id===detail.mapping_id&&control.purpose==='prepaid'&&controlAccount.code==='1150'&&controlAccount.account_type==='asset'&&controlAccount.normal_side==='debit'&&controlAccount.control_kind==='prepaid'&&controlAccount.report_role==='prepaid'&&controlAccount.currency==='USD'&&customerDate(origin.schedule.benefitStartsOn)&&customerDate(origin.schedule.benefitThroughOn)&&h.starts_on!>=origin.schedule.benefitStartsOn&&h.through_on!<=origin.schedule.benefitThroughOn);
   for(const account of [expenseAccount,controlAccount]){const versions=rows('crest.account_versions').filter(version=>version.account_id===account.id&&version.created_at!<=g.created_at!).sort((a,b)=>BigInt(text(a,'version'))>BigInt(text(b,'version'))?-1:1);require(versions[0]?.active==='true');}
   if(h.action==='post'){
    const priorBasis=BigInt(text(root,'cents'))-corrections.filter(correction=>BigInt(text(get(groups,get(events,correction.event_id).group_id),'commit_sequence'))<BigInt(text(g,'commit_sequence'))).reduce((sum,correction)=>sum+BigInt(text(correction,'cents')),0n);require(body.review.basisCents===priorBasis.toString());
    for(const mapping of [expense,...(h.kind==='depreciation'?[control]:[])])require(![...mappings.values()].some(version=>version.purpose===mapping.purpose&&version.created_at!<=g.created_at!&&version.effective_from!<=body.effectiveOn&&version.effective_from!>mapping.effective_from!));
    let lower=0,upper=active.length;while(lower<upper){const middle=(lower+upper)>>>1;if(active[middle]!.startsOn<body.startsOn)lower=middle+1;else upper=middle;}
    require((lower===0||active[lower-1]!.throughOn<body.startsOn)&&(lower===active.length||active[lower]!.startsOn>body.throughOn));active.splice(lower,0,{id:text(h,'id'),startsOn:body.startsOn,throughOn:body.throughOn});parents.set(text(h,'id'),{row:h,body,remaining:BigInt(body.cents)});
   }else{
    const parent=parents.get(text(h,'reverses_id'));require(parent&&parent.row.action==='post'&&parent.row.kind===h.kind&&parent.row.source_sha256===h.original_source_sha256&&parent.remaining>=BigInt(body.cents)&&get(events,parent.row.event_id).effective_on!<=e.effective_on!&&parent.body.startsOn===body.startsOn&&parent.body.throughOn===body.throughOn&&parent.body.expenseMappingId===body.expenseMappingId&&parent.body.controlMappingId===body.controlMappingId&&parent.body.categoryPurpose===body.categoryPurpose&&isDeepStrictEqual(parent.body.review,body.review));
    parent.remaining-=BigInt(body.cents);if(parent.remaining===0n){const at=active.findIndex(interval=>interval.id===parent.row.id);require(at>=0);active.splice(at,1);}
   }
   const journals=rows('crest.journal_entries').filter(entry=>entry.event_id===e.id);require(journals.length===1&&journals[0]!.entry_sequence==='1');const lines=rows('crest.journal_lines').filter(line=>line.entry_id===journals[0]!.id);require(lines.length===2);
   for(const [expenseLine,accountId,mappingId,purpose]of [[true,expenseAccount.id,expense.id,'capital_recognition_expense'],[false,controlAccount.id,control.id,'capital_recognition_control']] as const){const debit=expenseLine===(h.action==='post'),found=lines.filter(line=>line.account_id===accountId&&line.fixed_mapping_id===mappingId&&line.purpose===purpose&&line.debit_cents===(debit?body.cents:'0')&&line.credit_cents===(debit?'0':body.cents));require(found.length===1);for(const key of Object.keys(found[0]!))if(key.endsWith('_id')&&!['id','business_id','entry_id','account_id','fixed_mapping_id'].includes(key))require(found[0]![key]===null);}
   seen.add(text(h,'id'));
  }
  residual??='0';const changes=[...corrections.map(row=>({id:text(row,'id'),kind:'basis_reverse' as const,cents:text(row,'cents'),effectiveOn:text(get(events,row.event_id),'effective_on'),groupSequence:text(get(groups,get(events,row.event_id).group_id),'commit_sequence')})),...entries.map(row=>({id:text(row,'id'),kind:row.action==='post'?'recognize' as const:'recognition_reverse' as const,cents:text(row,'cents'),effectiveOn:text(get(events,row.event_id),'effective_on'),groupSequence:text(get(groups,get(events,row.event_id).group_id),'commit_sequence')}))].sort((a,b)=>BigInt(a.groupSequence)<BigInt(b.groupSequence)?-1:BigInt(a.groupSequence)>BigInt(b.groupSequence)?1:0);
  const capacity=replayCapitalSourceCapacity({basisCents:text(root,'cents'),residualCents:residual,startsOn:text(rootEvent,'effective_on'),groupSequence:text(rootGroup,'commit_sequence'),asOfOn},changes);
  const basisCorrections=corrections.map(row=>{const event=get(events,row.event_id),group=get(groups,event.group_id);return{id:row.id,businessId:capture.businessId,itemId:row.item_id,operationId:row.operation_id,eventId:event.id,groupSequence:group.commit_sequence,eventSequence:Number(event.event_sequence),componentSequence:Number(row.component_sequence),action:row.action,cause:row.cause,cents:row.cents,effectiveOn:event.effective_on,economicOn:row.economic_on,reversesId:row.reverses_id,originalSourceSha256:row.original_source_sha256,sourceSha256:row.source_sha256,moneyEvidence:null};});
  const packet={profile:'crest.capital-recognition-history.v1',businessId:capture.businessId,originId:root.id,recoveryEpoch:rootOperation.recovery_epoch,asOfOn,originalSourceSha256:root.source_sha256,origin,entries:receipts,basisCorrections,revision:entries.length.toString(),capacity,postingAuthorized:false,cleanCloseEligible:false};
  parseCapitalRecognitionHistory({...packet,sourceSha256:sha(packet)},capture.businessId,text(rootOperation,'recovery_epoch'),text(root,'id'));
  proofs.push(Object.freeze({originId:text(root,'id'),recognitionEvents:entries.length,...capacity}));
 }
 require(seen.size===rows('crest.capital_recognition_events').length);
 return Object.freeze({origins:proofs.length,recognitionEvents:seen.size,proofs:Object.freeze(proofs),datedCapacityVerified:true as const,intervalsVerified:true as const,sourceAuthorityVerified:false as const,completeBackup:false as const});
}
