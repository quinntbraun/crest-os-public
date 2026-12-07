import {captureOwnerWorkspaceBusinessRows167} from '../security/current-business-source.ts';
import {ownerWorkspace167BusinessSourceInventory} from './owner-workspace167-source-columns.ts';
import {verifyOwnerWorkspace167Source} from './owner-workspace167-source.ts';
export const ownerWorkspace167FinanceProfile='crest.posted-finance-source.v36';
import {captureCustodyIntervalReviewRows165} from '../security/current-business-source.ts';
import {ownerCustodyIntervalReviewBusinessSourceInventory} from './owner-custody-interval-review-source-columns.ts';
import {verifyCustodyIntervalReviewCandidateSource} from './owner-custody-interval-review-source.ts';
export const custodyIntervalReviewFinanceProfile='crest.posted-finance-source.v35';
import {captureOwnerExternalAliasRows163} from '../security/current-business-source.ts';
import {ownerExternalAliasBusinessSourceInventory} from './owner-external-alias-source-columns.ts';
import {verifyOwnerExternalAliasSource} from './owner-external-alias-source.ts';
import {captureOwnerFeeBusinessRows161,captureFeeOriginalBusinessRows162} from '../security/current-business-source.ts';
import {ownerMixedFeeBusinessSourceInventory} from './owner-mixed-fee-source-columns.ts';
import {verifyOwnerMixedFeeSource} from './owner-mixed-fee-source.ts';
import {captureOwnerExternalMatchBusinessRows160} from '../security/current-business-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from './owner-external-match-correction-integrity.ts';
import {captureOwnerExternalMatchBusinessRows159} from '../security/current-business-source.ts';
import {ownerExternalMatchBusinessSourceInventory} from './owner-external-match-source-columns.ts';
import {verifyOwnerExternalMatchRecoveryConsistency} from './owner-external-match-recovery-consistency.ts';
import {captureOwnerExternalEvidenceBusinessRows158} from '../security/current-business-source.ts';
import {ownerExternalEvidenceBusinessSourceInventory} from './owner-external-evidence-source-columns.ts';
import {verifyOwnerExternalEvidenceRecoveryConsistency} from './owner-external-evidence-recovery-consistency.ts';
import {captureOwnerActualReturnBusinessRows157} from '../security/current-business-source.ts';
import {ownerActualReturnBusinessSourceInventory} from './owner-actual-return-source-columns.ts';
import {verifyOwnerActualReturnRecoveryConsistency} from './owner-actual-return-recovery-consistency.ts';
import {captureOwnerMoneyBusinessRows156} from '../security/current-business-source.ts';
import {captureOwnerMoneyBusinessRows155} from '../security/current-business-source.ts';
import {captureOwnerMoneyBusinessRows154} from '../security/current-business-source.ts';
import {captureOwnerMoneyBusinessRows153} from '../security/current-business-source.ts';
import {ownerOpeningBusinessSourceInventory} from './owner-opening-source-columns.ts';
import {verifyOwnerOpeningRecoveryConsistency} from './owner-opening-recovery-consistency.ts';
import {captureOwnerMoneyBusinessRows152} from '../security/current-business-source.ts';
import {verifyFeeSourceIntegrity} from './fee-source-integrity.ts';
import {verifyBusinessTransferSourceIntegrity} from './business-transfer-source-integrity.ts';
import {verifyPeriodCloseSourceIntegrity} from './period-close-source-integrity.ts';
import {parseOpeningJournalOperation,parseOpeningJournalRecovery} from './opening-journal-command-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {currentBusinessSourceInventory144,currentBusinessSourceInventoryPeriodClose,currentBusinessSourceInventoryTransfers,currentBusinessSourceInventoryOpeningTransfers,currentBusinessSourceInventoryFees} from '../security/current-business-source-inventory.ts';
import {captureCurrentBusinessRows144,capturePeriodCloseBusinessRows,captureBusinessTransferRows,captureOpeningTransferRows,captureFeeBusinessRows150,compareSourceKeys} from '../security/current-business-source.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {formatCurrentBusinessCsv,readCurrentBusinessCsv} from '../security/current-business-source-csv.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {prepareOpeningJournalPlan} from './opening-journal-plan.ts';
import type {OpeningJournalInput} from './opening-journal-plan.ts';
import {openingPostedFinanceExportProfile} from '../security/posted-finance-owner-export-contract.ts';

export const openingPostedFinanceProfile=openingPostedFinanceExportProfile;
export const businessTransferFinanceProfile='crest.posted-finance-source.v25';
export const openingTransferFinanceProfile='crest.posted-finance-source.v26';
export const feeFinanceProfile='crest.posted-finance-source.v27';
export const ownerMoneyFinanceProfile='crest.posted-finance-source.v28';
export const ownerActualReturnFinanceProfile='crest.posted-finance-source.v29';
export const ownerExternalEvidenceFinanceProfile='crest.posted-finance-source.v30';
export const ownerReferenceFinanceProfile='crest.posted-finance-source.v34';
export const ownerFeeFinanceProfile='crest.posted-finance-source.v33';
export const ownerExternalMatchCorrectionFinanceProfile='crest.posted-finance-source.v32';
export const ownerExternalMatchFinanceProfile='crest.posted-finance-source.v31';
type Row=Readonly<Record<string,string|null>>;
type File=Readonly<{name:string;content:string}>;
const maximum=33554432,sha=(text:string)=>createHash('sha256').update(text).digest('hex');
function require(value:unknown):asserts value{if(!value)throw Error('OPENING_POSTED_FINANCE_SOURCE_REVIEW_REQUIRED');}
function object(value:unknown):asserts value is Record<string,unknown>{require(value!==null&&typeof value==='object'&&!Array.isArray(value));}
function json(value:string|null|undefined){require(typeof value==='string');const parsed=parseRecoveryJson(value);object(parsed);return parsed;}
function cents(value:unknown){require(typeof value==='string'&&/^-?(0|[1-9][0-9]{0,18})$/.test(value)&&value!=='-0');const number=BigInt(value);require(number>=-9223372036854775808n&&number<=9223372036854775807n);return number;}
function amounts(row:Row){const debit=cents(row.debit_cents),credit=cents(row.credit_cents);require(debit>=0n&&credit>=0n&&(debit===0n)!==(credit===0n));return {debit,credit};}
const filename=(source:string)=>source.replace('.','_')+'.csv';

// A new wire format, never a relabelled v23 capture. All fixed business sources
// retain the operational context of financial history; no actor credentials or
// original private bytes are included. Verification grants no authenticity.
export function verifyOpeningPostedFinanceSource(manifestText:string,files:readonly File[],businessId:string){
 require(customerUuid(businessId));const manifest=json(manifestText);
 require(exact(manifest,['schemaVersion','scope','sourceSchemaVersion','businessId','snapshotToken','observedAt','recordCount','referenceClosureComplete','completePortableExport','completeBackup','files'])&&((manifest.schemaVersion===36&&manifest.scope===ownerWorkspace167FinanceProfile&&(manifest.sourceSchemaVersion===167||manifest.sourceSchemaVersion===168||manifest.sourceSchemaVersion===169))||(manifest.schemaVersion===35&&manifest.scope===custodyIntervalReviewFinanceProfile&&(manifest.sourceSchemaVersion===165||manifest.sourceSchemaVersion===166))||(manifest.schemaVersion===34&&manifest.scope===ownerReferenceFinanceProfile&&(manifest.sourceSchemaVersion===163||manifest.sourceSchemaVersion===164))||(manifest.schemaVersion===33&&manifest.scope===ownerFeeFinanceProfile&&(manifest.sourceSchemaVersion===161||manifest.sourceSchemaVersion===162))||(manifest.schemaVersion===24&&manifest.scope===openingPostedFinanceProfile&&(manifest.sourceSchemaVersion===144||manifest.sourceSchemaVersion===145||manifest.sourceSchemaVersion===146))||(manifest.schemaVersion===25&&manifest.scope===businessTransferFinanceProfile&&manifest.sourceSchemaVersion===147)||(manifest.schemaVersion===26&&manifest.scope===openingTransferFinanceProfile&&(manifest.sourceSchemaVersion===148||manifest.sourceSchemaVersion===149))||(manifest.schemaVersion===27&&manifest.scope===feeFinanceProfile&&manifest.sourceSchemaVersion===150)||(manifest.schemaVersion===32&&manifest.scope===ownerExternalMatchCorrectionFinanceProfile&&manifest.sourceSchemaVersion===160)||(manifest.schemaVersion===31&&manifest.scope===ownerExternalMatchFinanceProfile&&manifest.sourceSchemaVersion===159)||(manifest.schemaVersion===30&&manifest.scope===ownerExternalEvidenceFinanceProfile&&manifest.sourceSchemaVersion===158)||(manifest.schemaVersion===29&&manifest.scope===ownerActualReturnFinanceProfile&&manifest.sourceSchemaVersion===157)||(manifest.schemaVersion===28&&manifest.scope===ownerMoneyFinanceProfile&&(manifest.sourceSchemaVersion===152||(manifest.sourceSchemaVersion===153||(manifest.sourceSchemaVersion===154||(manifest.sourceSchemaVersion===155||manifest.sourceSchemaVersion===156))))))&&manifest.businessId===businessId&&typeof manifest.snapshotToken==='string'&&/^[a-f0-9]{64}$/.test(manifest.snapshotToken)&&typeof manifest.observedAt==='string'&&customerInstant(manifest.observedAt.replace(/\+00:00$/,'Z'))&&manifest.referenceClosureComplete===false&&manifest.completePortableExport===false&&manifest.completeBackup===false&&Number.isSafeInteger(manifest.recordCount)&&Number(manifest.recordCount)>=0&&Number(manifest.recordCount)<=100000&&Array.isArray(manifest.files));
 const inventory=(manifest.sourceSchemaVersion===167||manifest.sourceSchemaVersion===168||manifest.sourceSchemaVersion===169)?ownerWorkspace167BusinessSourceInventory:(manifest.sourceSchemaVersion===165||manifest.sourceSchemaVersion===166)?ownerCustodyIntervalReviewBusinessSourceInventory:(manifest.sourceSchemaVersion===163||manifest.sourceSchemaVersion===164)?ownerExternalAliasBusinessSourceInventory:(manifest.sourceSchemaVersion===161||manifest.sourceSchemaVersion===162)?ownerMixedFeeBusinessSourceInventory:manifest.sourceSchemaVersion===160?ownerExternalMatchBusinessSourceInventory:manifest.sourceSchemaVersion===159?ownerExternalMatchBusinessSourceInventory:manifest.sourceSchemaVersion===158?ownerExternalEvidenceBusinessSourceInventory:manifest.sourceSchemaVersion===157?ownerActualReturnBusinessSourceInventory:(manifest.sourceSchemaVersion===152||(manifest.sourceSchemaVersion===153||(manifest.sourceSchemaVersion===154||(manifest.sourceSchemaVersion===155||manifest.sourceSchemaVersion===156))))?ownerOpeningBusinessSourceInventory:manifest.sourceSchemaVersion===150?currentBusinessSourceInventoryFees:(manifest.sourceSchemaVersion===148||manifest.sourceSchemaVersion===149)?currentBusinessSourceInventoryOpeningTransfers:manifest.sourceSchemaVersion===147?currentBusinessSourceInventoryTransfers:manifest.sourceSchemaVersion===146?currentBusinessSourceInventoryPeriodClose:currentBusinessSourceInventory144,parsedSources:CurrentBusinessRows['sources'][number][]=[];
 const expected=new Set([...inventory.map(row=>filename(row.source)),'current_business_dictionary.json','current_business_escape_map.json','README.txt']);
 require(files.length===expected.size&&manifest.files.length===files.length);const content=new Map<string,string>();let bytes=Buffer.byteLength(manifestText);
 for(const file of files){require(expected.has(file.name)&&!content.has(file.name)&&typeof file.content==='string'&&!file.content.includes('\0')&&Buffer.from(file.content).toString()===file.content);bytes+=Buffer.byteLength(file.content);require(bytes<=maximum);content.set(file.name,file.content);}
 const listed=new Set<string>();for(const entry of manifest.files){require(exact(entry,['name','bytes','sha256'])&&typeof entry.name==='string'&&!listed.has(entry.name)&&content.has(entry.name)&&entry.bytes===Buffer.byteLength(content.get(entry.name)!)&&entry.sha256===sha(content.get(entry.name)!));listed.add(entry.name);}
 const dictionary=json(content.get('current_business_dictionary.json')),escapes=json(content.get('current_business_escape_map.json'));require(exact(dictionary,inventory.map(row=>filename(row.source)))&&exact(escapes,inventory.map(row=>filename(row.source))));
 const sources=new Map<string,readonly Row[]>();let records=0;
 for(const descriptor of inventory){const name=filename(descriptor.source),d=dictionary[name];require(exact(d,['source','columns','types','primaryKey','records'])&&d.source===descriptor.source&&isDeepStrictEqual(d.columns,descriptor.columns)&&exact(d.types,descriptor.columns)&&Object.values(d.types).every(type=>typeof type==='string')&&Array.isArray(d.primaryKey)&&d.primaryKey.length>0&&d.primaryKey.length<=16&&new Set(d.primaryKey).size===d.primaryKey.length&&d.primaryKey.every(key=>typeof key==='string'&&descriptor.columns.includes(key))&&Array.isArray(escapes[name]));
  const rows=readCurrentBusinessCsv(content.get(name)!,descriptor.columns,escapes[name] as readonly {row:number;column:string}[]);require(d.records===rows.length);let previous:string[]|null=null;
  for(const row of rows){require(descriptor.source==='crest.businesses'?row.id===businessId:row.business_id===businessId);const key=(d.primaryKey as string[]).map(column=>row[column]);require(key.every(value=>typeof value==='string'));const current=key as string[];require(previous===null||compareSourceKeys(previous,current)<0);previous=current;}
  records+=rows.length;require(records<=100000);sources.set(descriptor.source,rows);parsedSources.push({source:descriptor.source,columns:descriptor.columns,types:d.types as Record<string,string>,primaryKey:d.primaryKey as string[],rows});
 }
 require(records===manifest.recordCount);
 if((manifest.sourceSchemaVersion===167||manifest.sourceSchemaVersion===168||manifest.sourceSchemaVersion===169))verifyOwnerWorkspace167Source({schemaVersion:1,profile:'crest.current-business-rows.v25',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if((manifest.sourceSchemaVersion===165||manifest.sourceSchemaVersion===166))verifyCustodyIntervalReviewCandidateSource({schemaVersion:1,profile:'crest.current-business-rows.v21',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if((manifest.sourceSchemaVersion===163||manifest.sourceSchemaVersion===164))verifyOwnerExternalAliasSource({schemaVersion:1,profile:'crest.current-business-rows.v20',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if((manifest.sourceSchemaVersion===161||manifest.sourceSchemaVersion===162))verifyOwnerMixedFeeSource({schemaVersion:1,profile:'crest.current-business-rows.v19',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if(manifest.sourceSchemaVersion===160)verifyOwnerExternalMatchCorrectionIntegrity({schemaVersion:1,profile:'crest.current-business-rows.v18',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if(manifest.sourceSchemaVersion===159)verifyOwnerExternalMatchRecoveryConsistency({schemaVersion:1,profile:'crest.current-business-rows.v17',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if(manifest.sourceSchemaVersion===158)verifyOwnerExternalEvidenceRecoveryConsistency({schemaVersion:1,profile:'crest.current-business-rows.v16',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if(manifest.sourceSchemaVersion===157)verifyOwnerActualReturnRecoveryConsistency({schemaVersion:1,profile:'crest.current-business-rows.v15',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if((manifest.sourceSchemaVersion===152||(manifest.sourceSchemaVersion===153||(manifest.sourceSchemaVersion===154||(manifest.sourceSchemaVersion===155||manifest.sourceSchemaVersion===156)))))verifyOwnerOpeningRecoveryConsistency({schemaVersion:1,profile:'crest.current-business-rows.v14',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if(manifest.sourceSchemaVersion===150)verifyFeeSourceIntegrity({schemaVersion:1,profile:'crest.current-business-rows.v10',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if(manifest.sourceSchemaVersion===146)verifyPeriodCloseSourceIntegrity({schemaVersion:1,profile:'crest.current-business-rows.v7',businessId,snapshotToken:manifest.snapshotToken,observedAt:manifest.observedAt.replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if((manifest.sourceSchemaVersion===148||manifest.sourceSchemaVersion===149))verifyBusinessTransferSourceIntegrity({schemaVersion:1,profile:'crest.current-business-rows.v9',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 if(manifest.sourceSchemaVersion===147)verifyBusinessTransferSourceIntegrity({schemaVersion:1,profile:'crest.current-business-rows.v8',businessId,snapshotToken:manifest.snapshotToken as string,observedAt:(manifest.observedAt as string).replace(/\+00:00$/,'Z'),sources:parsedSources,recordCount:records,completePortableExport:false,completeBackup:false});
 const rows=(table:string)=>{const value=sources.get('crest.'+table)??sources.get(table);require(value);return value;};
 const index=(table:string,key='id')=>{const map=new Map<string,Row>();for(const row of rows(table)){require(typeof row[key]==='string'&&!map.has(row[key]));map.set(row[key],row);}return map;};
 const accounts=index('accounts'),groups=index('atomic_finance_groups'),events=index('financial_events'),entries=index('journal_entries'),receivables=index('receivable_items'),lots=index('customer_fund_lots'),payables=index('supplier_payables'),movements=index('money_movements'),operations=index('crest_private.operations','operation_id'),audits=index('crest_private.audit_events');
 const eventEntries=new Map<string,Row[]>(),entryLines=new Map<string,Row[]>();let total=0n;
 for(const event of events.values()){const group=groups.get(event.group_id!);require(group&&operations.get(group.operation_id!)?.state==='committed');}
 for(const entry of entries.values()){require(events.has(entry.event_id!));eventEntries.set(entry.event_id!,[...eventEntries.get(entry.event_id!)??[],entry]);}
 for(const line of rows('journal_lines')){const entry=entries.get(line.entry_id!);require(entry&&accounts.has(line.account_id!));amounts(line);entryLines.set(line.entry_id!,[...entryLines.get(line.entry_id!)??[],line]);
  for(const [field,parent]of [['receivable_id',receivables],['fund_lot_id',lots],['supplier_payable_id',payables]] as const)if(line[field]!==null)require(parent.has(line[field]!));
  if(line.money_movement_id!==null)require(movements.get(line.money_movement_id!)?.event_id===entry.event_id);
 }
 for(const entry of entries.values()){const lines=entryLines.get(entry.id!)??[];require(lines.length>0);let debit=0n,credit=0n;for(const line of lines){const amount=amounts(line);debit+=amount.debit;credit+=amount.credit;}require(debit===credit);total+=debit;}
 for(const event of events.values())if(!eventEntries.has(event.id!))require(typeof event.zero_effect_reason==='string'&&event.zero_effect_reason.trim().length>0);
 const approvals=index('opening_journal_approvals'),cutovers=index('opening_cutovers'),components=index('opening_posted_components'),origins=index('opening_receivable_origins');
 for(const operation of operations.values())if(operation.command_type==='finance.opening_journal.retire'){
  require(((manifest.sourceSchemaVersion===167||manifest.sourceSchemaVersion===168||manifest.sourceSchemaVersion===169)||(manifest.sourceSchemaVersion===165||manifest.sourceSchemaVersion===166)||(manifest.sourceSchemaVersion===163||manifest.sourceSchemaVersion===164)||(manifest.sourceSchemaVersion===161||manifest.sourceSchemaVersion===162)||manifest.sourceSchemaVersion===160||manifest.sourceSchemaVersion===159||manifest.sourceSchemaVersion===158||manifest.sourceSchemaVersion===157||manifest.sourceSchemaVersion===145||manifest.sourceSchemaVersion===146||manifest.sourceSchemaVersion===147||manifest.sourceSchemaVersion===150||(manifest.sourceSchemaVersion===152||(manifest.sourceSchemaVersion===153||(manifest.sourceSchemaVersion===154||(manifest.sourceSchemaVersion===155||manifest.sourceSchemaVersion===156)))))&&operation.state==='committed'&&operation.schema_version==='1'&&operation.result_schema_version==='1'&&customerUuid(operation.actor_id)&&customerUuid(operation.recovery_epoch)&&operation.created_by===operation.actor_id&&operation.origin==='manual'&&operation.import_row_id===null);
  const decision=json(operation.result),original=parseOpeningJournalOperation(decision.operation),result=parseOpeningJournalRecovery({state:'retired',receipt:decision},businessId,original,operation.recovery_epoch,true);
  require(result.state==='retired'&&original.reference.operationId===operation.operation_id&&result.receipt.reviewEpoch===operation.recovery_epoch);
  const audit=audits.get(result.receipt.auditEventId);
  require(audit&&audit.operation_id===operation.operation_id&&audit.actor_id===operation.actor_id&&audit.created_by===operation.actor_id&&audit.entity_kind==='operations'&&audit.entity_id===operation.id&&audit.entity_version==='1'&&audit.action==='retire'&&audit.origin==='manual'&&audit.import_row_id===null&&financeAccountReviewReason(audit.reason)&&isDeepStrictEqual(json(audit.delta),{schemaVersion:1,before:null,after:decision}));
  const payload='['+[JSON.stringify('finance.opening_journal.retire'),'1',JSON.stringify(businessId),JSON.stringify(operation.actor_id),operation.result,JSON.stringify(audit.reason)].join(', ')+']';
  require(sha(payload)===operation.payload_hash&&![...approvals.values(),...cutovers.values(),...groups.values()].some(row=>row.operation_id===operation.operation_id));
 }
 for(const approval of approvals.values()){const material=json(approval.source_material),plan=json(approval.plan),decision=json(approval.decision);require(sha(approval.source_material!)===approval.source_material_sha256&&decision.d02===true&&decision.d12===true&&operations.get(approval.operation_id!)?.state==='committed'&&operations.get(approval.operation_id!)?.command_type==='finance.opening_journal.approve'&&audits.get(approval.audit_event_id!)?.operation_id===approval.operation_id);const prepared=prepareOpeningJournalPlan(material.basis as OpeningJournalInput);require(isDeepStrictEqual(prepared,plan)&&approval.plan_sha256===prepared.planSha256);}
 for(const cutover of cutovers.values()){const approval=approvals.get(cutover.approval_id!),event=events.get(cutover.event_id!),group=groups.get(cutover.group_id!);require(approval&&approval.cutover_id===cutover.id&&event?.template==='P27'&&event.opening_cutover_id===cutover.id&&event.group_id===cutover.group_id&&group?.operation_id===cutover.operation_id&&operations.get(cutover.operation_id!)?.state==='committed'&&operations.get(cutover.operation_id!)?.command_type==='finance.opening.post'&&audits.get(cutover.audit_event_id!)?.operation_id===cutover.operation_id);
  const plan=json(approval.plan);require(Array.isArray(plan.lines));const cutoverComponents=[...components.values()].filter(row=>row.cutover_id===cutover.id),postedLines=(eventEntries.get(event.id!)??[]).flatMap(entry=>entryLines.get(entry.id!)??[]);require(postedLines.length===cutoverComponents.length);
  for(const component of cutoverComponents){const basis=json(component.basis),line=postedLines.filter(row=>row.opening_component_id===component.id);require(line.length===1&&line[0]!.account_id===component.account_id&&line[0]!.debit_cents===component.debit_cents&&line[0]!.credit_cents===component.credit_cents&&line[0]!.purpose==='opening_'+component.source_kind&&basis.accountId===component.account_id&&basis.sourceId===component.source_id&&basis.kind===component.source_kind&&basis.debitCents===component.debit_cents&&basis.creditCents===component.credit_cents&&String(basis.planSequence)===component.plan_sequence&&String(basis.componentSequence)===component.component_sequence);amounts(component);}
  for(const value of plan.lines){object(value);const selected=cutoverComponents.filter(component=>component.plan_sequence===String(value.sequence));require(selected.length>0&&selected.every(component=>component.account_id===value.accountId&&component.source_id===value.sourceId&&component.source_kind===value.kind)&&selected.reduce((sum,row)=>sum+cents(row.debit_cents),0n)===cents(value.debitCents)&&selected.reduce((sum,row)=>sum+cents(row.credit_cents),0n)===cents(value.creditCents));}
 }
 for(const event of events.values())require(event.template==='P27'?cutovers.get(event.opening_cutover_id!)?.event_id===event.id:event.opening_cutover_id===null);
 for(const component of components.values())require(cutovers.has(component.cutover_id!));
 for(const line of rows('journal_lines'))if(line.opening_component_id!==null)require(components.has(line.opening_component_id!)&&events.get(entries.get(line.entry_id!)!.event_id!)?.opening_cutover_id===components.get(line.opening_component_id!)!.cutover_id);
 for(const row of receivables.values()){require((row.invoice_id===null)!==(row.opening_origin_id===null));if(row.opening_origin_id!==null){const origin=origins.get(row.opening_origin_id!),component=components.get(origin?.component_id??'');require(origin&&component&&component.receivable_id===row.id&&component.customer_id===row.customer_id&&component.account_id===row.account_id&&cents(row.original_cents)===cents(component.debit_cents)-cents(component.credit_cents));}}
 for(const origin of origins.values()){const component=components.get(origin.component_id!);require(cutovers.has(origin.cutover_id!)&&component&&typeof component.receivable_id==='string'&&receivables.get(component.receivable_id)?.opening_origin_id===origin.id);}
 for(const row of rows('funding_origins')){require((row.payment_id===null)!==(row.opening_root_id===null));if(row.opening_root_id!==null)require(cutovers.has(row.opening_cutover_id!));}
 for(const row of lots.values())if(row.opening_cutover_id!==null){require(cutovers.has(row.opening_cutover_id!)&&row.opening_item_id!==null&&cents(row.opening_refundable_cents)>=0n&&cents(row.opening_refundable_cents)<=cents(row.original_cents));json(row.opening_refund_evidence);}
 for(const row of payables.values()){require((row.bill_id===null)!==(row.opening_bill_id===null));if(row.opening_bill_id!==null)require(cutovers.has(row.opening_cutover_id!));}
 for(const draft of rows('statement_match_draft_revisions')){require(draft.schema_version==='1'||draft.schema_version==='2');require(typeof draft.allocations==='string');const allocations=parseRecoveryJson(draft.allocations);require(Array.isArray(allocations)&&(draft.schema_version==='2'||allocations.length>0));const operation=operations.get(draft.operation_id!);require(operation?.state==='committed'&&operation.result_schema_version===draft.schema_version);}
 for(const approval of rows('statement_reconciliations')){const plan=json(approval.plan);require(plan.businessId===businessId&&plan.statementId===approval.statement_id&&plan.accountId===approval.account_id&&plan.draftRevision===approval.draft_revision&&plan.readyForApprovalReview===true&&operations.get(approval.operation_id!)?.state==='committed');}
 return Object.freeze({verified:true,profile:(manifest.sourceSchemaVersion===167||manifest.sourceSchemaVersion===168||manifest.sourceSchemaVersion===169)?ownerWorkspace167FinanceProfile:(manifest.sourceSchemaVersion===165||manifest.sourceSchemaVersion===166)?custodyIntervalReviewFinanceProfile:(manifest.sourceSchemaVersion===163||manifest.sourceSchemaVersion===164)?ownerReferenceFinanceProfile:(manifest.sourceSchemaVersion===161||manifest.sourceSchemaVersion===162)?ownerFeeFinanceProfile:manifest.sourceSchemaVersion===160?ownerExternalMatchCorrectionFinanceProfile:manifest.sourceSchemaVersion===159?ownerExternalMatchFinanceProfile:manifest.sourceSchemaVersion===158?ownerExternalEvidenceFinanceProfile:manifest.sourceSchemaVersion===157?ownerActualReturnFinanceProfile:(manifest.sourceSchemaVersion===152||(manifest.sourceSchemaVersion===153||(manifest.sourceSchemaVersion===154||(manifest.sourceSchemaVersion===155||manifest.sourceSchemaVersion===156))))?ownerMoneyFinanceProfile:manifest.sourceSchemaVersion===150?feeFinanceProfile:(manifest.sourceSchemaVersion===148||manifest.sourceSchemaVersion===149)?openingTransferFinanceProfile:manifest.sourceSchemaVersion===147?businessTransferFinanceProfile:openingPostedFinanceProfile,files:files.length,sourceRows:records,balancedJournalEntries:entries.size,debitCents:total.toString(),creditCents:total.toString(),assurance:'internal_consistency_only',completePortableExport:false,completeBackup:false});
}

function formatOpeningFinanceSource(capture:CurrentBusinessRows,sourceSchemaVersion:144|145|146|147|148|149|150|152|153|154|155|156|157|158|159|160|161|162|163|164|165|166|167|168|169){
 require((sourceSchemaVersion===167||sourceSchemaVersion===168||sourceSchemaVersion===169)?capture.profile==='crest.current-business-rows.v25':(sourceSchemaVersion===165||sourceSchemaVersion===166)?capture.profile==='crest.current-business-rows.v21':(sourceSchemaVersion===163||sourceSchemaVersion===164)?capture.profile==='crest.current-business-rows.v20':(sourceSchemaVersion===161||sourceSchemaVersion===162)?capture.profile==='crest.current-business-rows.v19':sourceSchemaVersion===160?capture.profile==='crest.current-business-rows.v18':sourceSchemaVersion===159?capture.profile==='crest.current-business-rows.v17':sourceSchemaVersion===158?capture.profile==='crest.current-business-rows.v16':sourceSchemaVersion===157?capture.profile==='crest.current-business-rows.v15':(sourceSchemaVersion===152||(sourceSchemaVersion===153||(sourceSchemaVersion===154||(sourceSchemaVersion===155||sourceSchemaVersion===156))))?capture.profile==='crest.current-business-rows.v14':sourceSchemaVersion===150?capture.profile==='crest.current-business-rows.v10':(sourceSchemaVersion===148||sourceSchemaVersion===149)?capture.profile==='crest.current-business-rows.v9':sourceSchemaVersion===147?capture.profile==='crest.current-business-rows.v8':sourceSchemaVersion===146?capture.profile==='crest.current-business-rows.v7':capture.profile==='crest.current-business-rows.v6');const csv=formatCurrentBusinessCsv(capture),files:File[]=Object.entries(csv.files).map(([name,value])=>({name,content:Buffer.from(value).toString()}));
 files.push({name:'README.txt',content:((sourceSchemaVersion===167||sourceSchemaVersion===168||sourceSchemaVersion===169)?'Crest posted finance v36 (retains saved review evidence and reopening history; no close authority)':(sourceSchemaVersion===165||sourceSchemaVersion===166)?'Crest posted finance v35 (retains immutable review and recovery history; no close authority)':(sourceSchemaVersion===163||sourceSchemaVersion===164)?'Crest posted finance v34 (retains original alternate reference history; no close authority)':(sourceSchemaVersion===161||sourceSchemaVersion===162)?'Crest posted finance v33 (includes owner-funded fees; no close authority)':sourceSchemaVersion===160?'Crest posted finance v32 (correction-aware reconciliation history; no close authority)':sourceSchemaVersion===159?'Crest posted finance v31 (includes nonposting reconciliation history; no close authority)':sourceSchemaVersion===158?'Crest posted finance v30 (includes nonposting external evidence; no custody-reconciliation authority)':sourceSchemaVersion===157?'Crest posted finance v29':(sourceSchemaVersion===152||(sourceSchemaVersion===153||(sourceSchemaVersion===154||(sourceSchemaVersion===155||sourceSchemaVersion===156))))?'Crest posted finance v28':sourceSchemaVersion===150?'Crest posted finance v27':(sourceSchemaVersion===148||sourceSchemaVersion===149)?'Crest posted finance v26':sourceSchemaVersion===147?'Crest posted finance v25':'Crest posted finance v24')+' — financial records with their fixed business audit context.\nAll CSV values are exact text; use the dictionary and paired escape map.\nContains customer and operational evidence; keep this package private.\nCredential/actor/runtime metadata and original private files are separate.\nHashes establish internal consistency, not authenticity, complete portability or a backup.\n'});
 const manifest=JSON.stringify({schemaVersion:(sourceSchemaVersion===167||sourceSchemaVersion===168||sourceSchemaVersion===169)?36:(sourceSchemaVersion===165||sourceSchemaVersion===166)?35:(sourceSchemaVersion===163||sourceSchemaVersion===164)?34:(sourceSchemaVersion===161||sourceSchemaVersion===162)?33:sourceSchemaVersion===160?32:sourceSchemaVersion===159?31:sourceSchemaVersion===158?30:sourceSchemaVersion===157?29:(sourceSchemaVersion===152||(sourceSchemaVersion===153||(sourceSchemaVersion===154||(sourceSchemaVersion===155||sourceSchemaVersion===156))))?28:sourceSchemaVersion===150?27:(sourceSchemaVersion===148||sourceSchemaVersion===149)?26:sourceSchemaVersion===147?25:24,scope:(sourceSchemaVersion===167||sourceSchemaVersion===168||sourceSchemaVersion===169)?ownerWorkspace167FinanceProfile:(sourceSchemaVersion===165||sourceSchemaVersion===166)?custodyIntervalReviewFinanceProfile:(sourceSchemaVersion===163||sourceSchemaVersion===164)?ownerReferenceFinanceProfile:(sourceSchemaVersion===161||sourceSchemaVersion===162)?ownerFeeFinanceProfile:sourceSchemaVersion===160?ownerExternalMatchCorrectionFinanceProfile:sourceSchemaVersion===159?ownerExternalMatchFinanceProfile:sourceSchemaVersion===158?ownerExternalEvidenceFinanceProfile:sourceSchemaVersion===157?ownerActualReturnFinanceProfile:(sourceSchemaVersion===152||(sourceSchemaVersion===153||(sourceSchemaVersion===154||(sourceSchemaVersion===155||sourceSchemaVersion===156))))?ownerMoneyFinanceProfile:sourceSchemaVersion===150?feeFinanceProfile:(sourceSchemaVersion===148||sourceSchemaVersion===149)?openingTransferFinanceProfile:sourceSchemaVersion===147?businessTransferFinanceProfile:openingPostedFinanceProfile,sourceSchemaVersion,businessId:capture.businessId,snapshotToken:capture.snapshotToken,observedAt:capture.observedAt.replace(/Z$/,'+00:00'),recordCount:capture.recordCount,referenceClosureComplete:false,completePortableExport:false,completeBackup:false,files:files.map(file=>({name:file.name,bytes:Buffer.byteLength(file.content),sha256:sha(file.content)}))})+'\n';
 verifyOpeningPostedFinanceSource(manifest,files,capture.businessId);const result=Object.freeze({manifest,files:Object.freeze(files.map(file=>Object.freeze(file)))});return Object.freeze({forServer:()=>result,toJSON():never{throw Error('FINANCE_SOURCE_EXPORT_PRIVATE');}});
}
export function formatOpeningPostedFinanceSource(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,144);}
export function formatOpeningJournalFinanceSource145(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,145);}
export async function captureOpeningJournalFinanceSource145(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOpeningJournalFinanceSource145(await captureCurrentBusinessRows144(businessId,query,()=>{}));}
export async function captureOpeningPostedFinanceSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOpeningPostedFinanceSource(await captureCurrentBusinessRows144(businessId,query,()=>{}));}

export function formatPeriodCloseFinanceSource146(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,146);}
export async function capturePeriodCloseFinanceSource146(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatPeriodCloseFinanceSource146(await capturePeriodCloseBusinessRows(businessId,query,()=>{}));}

export function formatBusinessTransferFinanceSource147(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,147);}
export async function captureBusinessTransferFinanceSource147(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatBusinessTransferFinanceSource147(await captureBusinessTransferRows(businessId,query,()=>{}));}

export function formatOpeningTransferFinanceSource148(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,148);}
export async function captureOpeningTransferFinanceSource148(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOpeningTransferFinanceSource148(await captureOpeningTransferRows(businessId,query,()=>{}));}

//149 preserves the reviewedv9/v26 persistent source vocabulary explicitly.
export function formatTransitFinanceSource149(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,149);}
export async function captureTransitFinanceSource149(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatTransitFinanceSource149(await captureOpeningTransferRows(businessId,query,()=>{}));}

// Held150 source compatibility only; registration and installed runtime are separate.
export function formatFeeFinanceSource150(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,150);}
export async function captureFeeFinanceSource150(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatFeeFinanceSource150(await captureFeeBusinessRows150(businessId,query,()=>{}));}

export function formatOwnerMoneyFinanceSource152(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,152);}
export async function captureOwnerMoneyFinanceSource152(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerMoneyFinanceSource152(await captureOwnerMoneyBusinessRows152(businessId,query,()=>{}));}

export function formatOwnerMoneyFinanceSource153(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,153);}
export async function captureOwnerMoneyFinanceSource153(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerMoneyFinanceSource153(await captureOwnerMoneyBusinessRows153(businessId,query,()=>{}));}

export function formatOwnerMoneyFinanceSource154(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,154);}

export async function captureOwnerMoneyFinanceSource154(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerMoneyFinanceSource154(await captureOwnerMoneyBusinessRows154(businessId,query,()=>{}));}

export function formatOwnerMoneyFinanceSource155(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,155);}

export async function captureOwnerMoneyFinanceSource155(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerMoneyFinanceSource155(await captureOwnerMoneyBusinessRows155(businessId,query,()=>{}));}

export function formatOwnerMoneyFinanceSource156(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,156);}

export async function captureOwnerMoneyFinanceSource156(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerMoneyFinanceSource156(await captureOwnerMoneyBusinessRows156(businessId,query,()=>{}));}

// Explicit v29/157 vocabulary; older source profiles keep their original contracts.
export function formatOwnerActualReturnFinanceSource157(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,157);}
export async function captureOwnerActualReturnFinanceSource157(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerActualReturnFinanceSource157(await captureOwnerActualReturnBusinessRows157(businessId,query,()=>{}));}

// Distinct nonposting external-evidence source vocabulary.
export function formatOwnerExternalEvidenceFinanceSource158(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,158);}
export async function captureOwnerExternalEvidenceFinanceSource158(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerExternalEvidenceFinanceSource158(await captureOwnerExternalEvidenceBusinessRows158(businessId,query,()=>{}));}

// Distinct nonposting external-evidence source vocabulary.
export function formatOwnerExternalMatchFinanceSource159(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,159);}
export async function captureOwnerExternalMatchFinanceSource159(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerExternalMatchFinanceSource159(await captureOwnerExternalMatchBusinessRows159(businessId,query,()=>{}));}

export function formatOwnerExternalMatchFinanceSource160(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,160);}
export async function captureOwnerExternalMatchFinanceSource160(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerExternalMatchFinanceSource160(await captureOwnerExternalMatchBusinessRows160(businessId,query,()=>{}));}

export function formatOwnerFeeFinanceSource161(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,161);}
export async function captureOwnerFeeFinanceSource161(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerFeeFinanceSource161(await captureOwnerFeeBusinessRows161(businessId,query,()=>{}));}

export function formatFeeOriginalFinanceSource162(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,162);}
export async function captureFeeOriginalFinanceSource162(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatFeeOriginalFinanceSource162(await captureFeeOriginalBusinessRows162(businessId,query,()=>{}));}

export function formatOwnerReferenceFinanceSource163(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,163);}
export async function captureOwnerReferenceFinanceSource163(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerReferenceFinanceSource163(await captureOwnerExternalAliasRows163(businessId,query,()=>{}));}

export function formatCustodyFeeReportFinanceSource164(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,164);}
export async function captureCustodyFeeReportFinanceSource164(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatCustodyFeeReportFinanceSource164(await captureOwnerExternalAliasRows163(businessId,query,()=>{}));}

export function formatCustodyIntervalReviewFinanceSource165(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,165);}
export async function captureCustodyIntervalReviewFinanceSource165(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatCustodyIntervalReviewFinanceSource165(await captureCustodyIntervalReviewRows165(businessId,query,()=>{}));}

export function formatCustodyHistoryFinanceSource166(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,166);}
export async function captureCustodyHistoryFinanceSource166(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatCustodyHistoryFinanceSource166(await captureCustodyIntervalReviewRows165(businessId,query,()=>{}));}

export function formatOwnerWorkspaceFinanceSource167(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,167);}
export async function captureOwnerWorkspaceFinanceSource167(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatOwnerWorkspaceFinanceSource167(await captureOwnerWorkspaceBusinessRows167(businessId,query,()=>{}));}

// Same financial data protocol; retain the actual compatibility source version.
export function formatManagedProviderFinanceSource168(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,168);}
export async function captureManagedProviderFinanceSource168(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatManagedProviderFinanceSource168(await captureOwnerWorkspaceBusinessRows167(businessId,query,()=>{}));}

export function formatManagedBackupFinanceSource169(capture:CurrentBusinessRows){return formatOpeningFinanceSource(capture,169);}
export async function captureManagedBackupFinanceSource169(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>){return formatManagedBackupFinanceSource169(await captureOwnerWorkspaceBusinessRows167(businessId,query,()=>{}));}
