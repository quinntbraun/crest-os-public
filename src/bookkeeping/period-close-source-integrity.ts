import {physicalContext} from './physical-source-evidence.ts';
import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parsePeriodCloseCountReceipt,parsePeriodCloseCountOutcome} from './period-close-count-command-contract.ts';
import {periodCloseSourceAdditions} from './period-close-source-columns.ts';
import {parseHistoryJson,historyJsonEqual} from '../security/history-evidence-json.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=Readonly<Record<string,string|null>>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_SOURCE_INTEGRITY_REQUIRED');}
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const money=(v:unknown):v is string=>typeof v==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(v);
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function document(reference:unknown,sha:unknown){require(financeAccountReviewReason(reference)&&[...reference].length<=200&&hash(sha));}
// PostgreSQL JSONB text for this closed command format only: its sole JSON
// numeric token is schemaVersion/command version1. Exact money stays strings.
function commandJsonb(value:unknown):string{
 if(value===null)return 'null';if(typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
 if(typeof value==='number'){require(value===1);return '1';}
 if(Array.isArray(value))return '['+value.map(commandJsonb).join(', ')+']';
 require(value&&typeof value==='object');const record=value as Record<string,unknown>;
 const keys=Object.keys(record).sort((a,b)=>Buffer.byteLength(a)-Buffer.byteLength(b)||Buffer.compare(Buffer.from(a),Buffer.from(b)));
 return '{'+keys.map(key=>JSON.stringify(key)+': '+commandJsonb(record[key])).join(', ')+'}';
}
const payloadHash=(value:unknown)=>createHash('sha256').update(commandJsonb(value),'utf8').digest('hex');
export function verifyPeriodCloseSourceIntegrity(capture:CurrentBusinessRows){
 require(((capture.profile==='crest.owner-actual-return-business-candidate.v1'||capture.profile==='crest.current-business-rows.v15')||capture.profile==='crest.current-business-rows.v14'||capture.profile==='crest.current-business-rows.v7'||capture.profile==='crest.current-business-rows.v8'||(capture.profile==='crest.current-business-rows.v9'||(capture.profile==='crest.current-business-rows.v10'||(capture.profile==='crest.owner-custody-business-candidate.v1'||(capture.profile==='crest.owner-funding-business-candidate.v1'||capture.profile==='crest.owner-opening-business-candidate.v1')))))&&customerUuid(capture.businessId));
 const physical=physicalContext(capture);
 const sources=new Map(capture.sources.map(source=>[source.source,source]));require(sources.size===capture.sources.length);
 for(const descriptor of periodCloseSourceAdditions){const source=sources.get(descriptor.source);require(source&&isDeepStrictEqual(source.columns,descriptor.columns));for(const row of source.rows)require(Object.keys(row).length===descriptor.columns.length&&descriptor.columns.every(key=>Object.hasOwn(row,key)&&(row[key]===null||typeof row[key]==='string'))&&row.business_id===capture.businessId);}
 function rows(name:string){const source=sources.get(name);require(source);return source.rows;}
 function indexed(name:string,key:string){const map=new Map<string,Row>();for(const row of rows(name)){const id=text(row,key);require(!map.has(id)&&row.business_id===capture.businessId);map.set(id,row);}return map;}
 const periods=indexed('crest.accounting_periods','id'),accounts=indexed('crest.accounts','id'),operations=indexed('crest_private.operations','operation_id'),audits=indexed('crest_private.audit_events','id');
 const headers=indexed('crest.period_close_physical_counts','id'),cash=rows('crest.period_close_cash_count_locations'),checks=rows('crest.period_close_check_count_items'),history=new Set<string>(),countOps=new Set<string>();
 require(cash.every(row=>row.kind==='cash_count')&&checks.every(row=>row.kind==='check_inventory'));
 for(const row of headers.values()){require(customerUuid(row.id)&&customerUuid(row.period_id)&&customerUuid(row.account_id)&&customerUuid(row.operation_id)&&customerUuid(row.recovery_epoch)&&customerUuid(row.audit_event_id)&&customerUuid(row.recorded_by)&&customerVersion(row.revision)&&customerVersion(row.period_generation,true)&&BigInt(row.period_generation)%2n===0n&&hash(row.source_sha256)&&customerDate(row.as_of_on)&&customerInstant(row.observed_at)&&customerInstant(row.recorded_at)&&row.observed_at<=row.recorded_at&&financeAccountReviewReason(row.reason)&&money(row.book_cents)&&money(row.counted_cents)&&BigInt(row.counted_cents)>=0n&&money(row.difference_cents));
  const account=accounts.get(row.account_id),period=periods.get(row.period_id);require(account&&period&&period.through_on===row.as_of_on&&period.time_zone===row.time_zone&&account.currency==='USD'&&account.account_type==='asset'&&account.normal_side==='debit'&&(row.kind==='cash_count'?account.control_kind==='cash':row.kind==='check_inventory'&&account.control_kind==='checks'));
  const dateParts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:text(row,'time_zone'),calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(row.observed_at)).map(part=>[part.type,part.value]));require([dateParts.year!.padStart(4,'0'),dateParts.month,dateParts.day].join('-')===row.as_of_on);
  const key=JSON.stringify([row.period_id,row.account_id,row.revision]);require(!history.has(key)&&!countOps.has(row.operation_id));history.add(key);countOps.add(row.operation_id);require(row.prior_revision===(row.revision==='1'?null:(BigInt(row.revision)-1n).toString()));document(row.evidence_reference,row.evidence_sha256);
 }
 function auditProof(a:Row,op:Row,entityKind:string,entityId:string,version:string,reason:string,receipt:object,action:string){
  require(a.operation_id===op.operation_id&&a.actor_id===op.actor_id&&a.created_by===op.actor_id&&a.entity_kind===entityKind&&a.entity_id===entityId&&a.entity_version===version&&a.reason===reason&&a.action===action&&a.origin==='manual'&&a.import_row_id===null&&customerInstant(a.recorded_at)&&a.created_at===a.recorded_at&&a.recorded_at>=text(op,'created_at')&&a.recorded_at<=text(op,'committed_at'));
  const delta={schemaVersion:1,before:null,after:receipt};require(historyJsonEqual(parseHistoryJson(text(a,'delta')),parseHistoryJson(JSON.stringify(delta))));
  const expected={schemaVersion:1,hashFormat:'pg17-jsonb-text-utf8-v1',id:a.id,businessId:a.business_id,operationId:a.operation_id,actorId:a.actor_id,createdBy:a.created_by,entityKind:a.entity_kind,entityId:a.entity_id,entityVersion:a.entity_version,action:a.action,reason:a.reason,delta,origin:a.origin,importRowId:a.import_row_id,databasePrincipal:a.database_principal,recordedAt:a.recorded_at,effectiveAt:a.effective_at};
  require(a.hash_input===a.payload&&hash(a.event_hash)&&createHash('sha256').update(text(a,'hash_input'),'utf8').digest('hex')===a.event_hash&&historyJsonEqual(parseHistoryJson(text(a,'payload')),parseHistoryJson(JSON.stringify(expected))));
 }
 for(const row of headers.values()){
  if(row.prior_revision!==null)require(history.has(JSON.stringify([row.period_id,row.account_id,row.prior_revision])));
  const selected=(row.kind==='cash_count'?cash:checks).filter(item=>item.count_id===row.id),identities=new Set<string>(),ids=new Set<string>(),sequence=new Set<string>();let sum=0n,postdated=false;
  require(selected.length<=(row.kind==='cash_count'?128:1000)&&(row.kind!=='cash_count'||selected.length>0));
  for(const item of selected){require(item.kind===row.kind&&customerUuid(item.item_id)&&!ids.has(item.item_id)&&customerVersion(item.sequence)&&BigInt(item.sequence)<=BigInt(selected.length)&&!sequence.has(item.sequence)&&money(item.amount_cents)&&BigInt(item.amount_cents)>=0n&&BigInt(item.amount_cents)<=9223372036854775807n);ids.add(item.item_id);sequence.add(item.sequence);sum+=BigInt(item.amount_cents);
   if(row.kind==='cash_count'){require(financeAccountReviewReason(item.location)&&[...item.location].length<=200&&!identities.has(item.location));identities.add(item.location);}
   else{const key=JSON.stringify([item.source_namespace,item.external_id]);require(typeof item.source_namespace==='string'&&/^[a-z][a-z0-9_.-]{0,99}$/.test(item.source_namespace)&&financeAccountReviewReason(item.external_id)&&[...item.external_id].length<=200&&financeAccountReviewReason(item.payer)&&[...item.payer].length<=200&&!identities.has(key)&&BigInt(item.amount_cents)>0n&&customerDate(item.received_on)&&item.received_on<=text(row,'as_of_on')&&customerDate(item.dated_on));identities.add(key);postdated||=item.dated_on>text(row,'as_of_on');document(item.evidence_reference,item.evidence_sha256);}
  }
  require(sum.toString()===row.counted_cents&&(sum-BigInt(text(row,'book_cents'))).toString()===row.difference_cents&&['matched','mismatch','unavailable','economic_violation'].includes(text(row,'source_state'))&&(row.source_state!=='matched'||BigInt(text(row,'book_cents'))>=0n));
  const basicMatch=row.source_state==='matched'&&sum===BigInt(text(row,'book_cents'))&&!postdated;
  // A stricter check-by-check decision is part of the authenticated receipt.
  // Re-evaluating today's custody would rewrite prior review outcomes.
  require(row.review_state===(basicMatch?'review_ready':'needs_review')||
   (physical&&row.kind==='check_inventory'&&row.review_state==='needs_review'));
  const op=operations.get(text(row,'operation_id')),audit=audits.get(text(row,'audit_event_id'));require(op&&audit&&op.command_type==='finance.period_close_count.save'&&op.actor_id===row.recorded_by&&op.recovery_epoch===row.recovery_epoch&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.state==='committed'&&customerInstant(op.created_at)&&customerInstant(op.committed_at)&&op.created_at<=text(row,'recorded_at')&&op.committed_at>=text(row,'recorded_at')&&op.origin==='manual'&&op.import_row_id===null&&hash(op.payload_hash));
  const ordered=[...selected].sort((a,b)=>Number(text(a,'sequence'))-Number(text(b,'sequence')));
  const detail=row.kind==='cash_count'?{kind:'cash_count',locations:ordered.map(item=>({itemId:item.item_id,location:item.location,amountCents:item.amount_cents}))}:{kind:'check_inventory',checks:ordered.map(item=>({itemId:item.item_id,sourceNamespace:item.source_namespace,externalId:item.external_id,payer:item.payer,receivedOn:item.received_on,datedOn:item.dated_on,amountCents:item.amount_cents,evidence:{reference:item.evidence_reference,sha256:item.evidence_sha256}}))};
  const body={schemaVersion:1,businessId:capture.businessId,periodId:row.period_id,periodGeneration:row.period_generation,accountId:row.account_id,sourceSha256:row.source_sha256,asOfOn:row.as_of_on,observedAt:row.observed_at,reason:row.reason,evidence:{reference:row.evidence_reference,sha256:row.evidence_sha256},detail};
  require(payloadHash(['finance.period_close_count.save',1,capture.businessId,row.recorded_by,row.recovery_epoch,(BigInt(text(row,'revision'))-1n).toString(),body])===op.payload_hash);
  const receipt=parsePeriodCloseCountReceipt(JSON.parse(text(op,'result')),capture.businessId,{periodId:text(row,'period_id'),accountId:text(row,'account_id')});
  for(const [field,key]of Object.entries({countId:'id',operationId:'operation_id',recoveryEpoch:'recovery_epoch',revision:'revision',periodGeneration:'period_generation',sourceSha256:'source_sha256',asOfOn:'as_of_on',bookCents:'book_cents',countedCents:'counted_cents',differenceCents:'difference_cents',reviewState:'review_state',auditEventId:'audit_event_id'}))require(receipt[field as keyof typeof receipt]===row[key]);
  auditProof(audit,op,'period_close_physical_counts',text(row,'id'),text(row,'revision'),text(row,'reason'),receipt,'review');
 }
 for(const item of [...cash,...checks])require(customerUuid(item.count_id)&&headers.has(item.count_id)&&headers.get(item.count_id)!.kind===item.kind);
 let retirements=0;for(const op of operations.values())if(op.command_type==='finance.period_close_count.save')require(countOps.has(text(op,'operation_id')));else if(op.command_type==='finance.period_close_count.retire'){
  require(op.schema_version==='1'&&op.result_schema_version==='1'&&op.state==='committed'&&!countOps.has(text(op,'operation_id'))&&customerInstant(op.created_at)&&customerInstant(op.committed_at)&&hash(op.payload_hash));const r=JSON.parse(text(op,'result')) as Record<string,unknown>;
  require(customerUuid(r.originalEpoch)&&customerUuid(r.periodId)&&periods.has(r.periodId)&&customerUuid(r.accountId)&&['cash','checks'].includes(text(accounts.get(r.accountId)??{},'control_kind')));
  const outcome=parsePeriodCloseCountOutcome({state:'retired',receipt:r},capture.businessId,{operationId:text(op,'operation_id'),recoveryEpoch:r.originalEpoch,periodId:r.periodId,accountId:r.accountId},text(op,'recovery_epoch'),'lookup');require(outcome.state==='retired'&&outcome.receipt.reviewEpoch===op.recovery_epoch);
  const audit=audits.get(outcome.receipt.auditEventId);require(audit&&financeAccountReviewReason(audit.reason)&&payloadHash(['finance.period_close_count.retire',1,capture.businessId,op.actor_id,outcome.receipt,audit.reason])===op.payload_hash);auditProof(audit,op,'operations',text(op,'id'),'1',text(audit,'reason'),outcome.receipt,'retire');retirements++;
 }
 const expectedAudits=new Set([...headers.values()].map(row=>row.audit_event_id));
 for(const op of operations.values())if(op.command_type==='finance.period_close_count.retire'){const receipt=JSON.parse(text(op,'result')) as {auditEventId:string};expectedAudits.add(receipt.auditEventId);}
 for(const audit of audits.values()){
  const op=audit.operation_id===null?undefined:operations.get(text(audit,'operation_id'));
  if(audit.entity_kind==='operations'&&audit.action==='retire')require(op);
  if(audit.entity_kind==='period_close_physical_counts'||op?.command_type==='finance.period_close_count.save'||op?.command_type==='finance.period_close_count.retire')require(expectedAudits.has(text(audit,'id')));
 }
 return Object.freeze({countRecords:headers.size,cashItems:cash.length,checkItems:checks.length,retirements,financialPostingAuthorized:false as const,completeBackup:false as const});
}
