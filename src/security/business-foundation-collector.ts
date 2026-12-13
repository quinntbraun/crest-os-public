import {sourceExportRoleSql} from './source-export-role.ts';
import {ownerOperations177History,ownerOperations177SourceProfile} from '../tooling/owner-operations177-identity.ts';
import {captureOwnerOperations177BusinessExportComponents} from './unclassified-business-export-components.ts';
import {resolutionReference176History,resolutionReference176SourceProfile} from '../tooling/resolution-reference176-identity.ts';
import {currentPeriodClosing172History} from '../tooling/current-period-closing172-identity.ts';
import {currentClosingExport173History,currentClosingExport173SourceProfile} from '../tooling/current-closing-export173-identity.ts';
import {captureClosingBusinessExportComponents} from './closing-business-export-components.ts';
import {captureUnclassifiedBusinessExportComponents,captureCandidateAccounting175BusinessExportComponents,captureRegisteredAccounting175BusinessExportComponents,captureCandidateReference176BusinessExportComponents,captureRegisteredReference176BusinessExportComponents} from './unclassified-business-export-components.ts';
import {unclassified174History} from '../tooling/unclassified174-identity.ts';
import {currentAccounting175History,currentAccounting175SourceProfile} from '../tooling/current-accounting175-identity.ts';
import {managedBackup169SourceProfile} from '../tooling/managed-backup169-catalog.ts';
import {currentBusinessExport170History,currentBusinessExport170SourceProfile} from '../tooling/current-business-export170-identity.ts';
import {managedBackup169History} from '../tooling/managed-backup169-identity.ts';
import {captureManagedBackupFinanceSource169} from '../bookkeeping/opening-posted-finance-source.ts';
import {managedProvider168SourceProfile,managedProvider168History} from '../tooling/managed-provider168-catalog.ts';
import {captureManagedProviderFinanceSource168} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerWorkspace167SourceProfile} from '../tooling/owner-workspace167-catalog.ts';
import {captureOwnerWorkspaceFinanceSource167} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerCustodyHistory166SourceProfile} from '../tooling/owner-custody-history166-catalog.ts';
import {captureCustodyHistoryFinanceSource166} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerCustodyInterval165SourceProfile} from '../tooling/owner-custody-interval165-catalog.ts';
import {captureCustodyIntervalReviewFinanceSource165} from '../bookkeeping/opening-posted-finance-source.ts';
import {custodyFeeReport164SourceProfile} from '../tooling/custody-fee-report164-catalog.ts';
import {captureCustodyFeeReportFinanceSource164} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerReference163SourceProfile} from '../tooling/owner-reference163-catalog.ts';
import {captureOwnerReferenceFinanceSource163} from '../bookkeeping/opening-posted-finance-source.ts';
import {feeOriginal162SourceProfile} from '../tooling/fee-original162-catalog.ts';
import {captureFeeOriginalFinanceSource162} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerFee161SourceProfile} from '../tooling/owner-fee161-catalog.ts';
import {captureOwnerFeeFinanceSource161} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerExternalMatch160SourceProfile} from '../tooling/owner-external-match160-catalog.ts';
import {captureOwnerExternalMatchFinanceSource160} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerExternalMatch159SourceProfile} from '../tooling/owner-external-match159-catalog.ts';
import {captureOwnerExternalMatchFinanceSource159} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerExternalEvidence158SourceProfile} from '../tooling/owner-external-evidence158-catalog.ts';
import {captureOwnerExternalEvidenceFinanceSource158} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerActualReturn157SourceProfile} from '../tooling/owner-actual-return157-catalog.ts';
import {captureOwnerActualReturnFinanceSource157} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerMoney156SourceProfile} from '../tooling/owner-money156-catalog.ts';
import {captureOwnerMoneyFinanceSource156} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerMoney155SourceProfile} from '../tooling/owner-money155-catalog.ts';
import {captureOwnerMoneyFinanceSource155} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerMoney154SourceProfile} from '../tooling/owner-money154-catalog.ts';
import {captureOwnerMoneyFinanceSource154} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerMoney153SourceProfile} from '../tooling/owner-money153-catalog.ts';
import {captureOwnerMoneyFinanceSource153} from '../bookkeeping/opening-posted-finance-source.ts';
import {ownerMoney152SourceProfile} from '../tooling/owner-money152-catalog.ts';
import {captureOwnerMoneyFinanceSource152} from '../bookkeeping/opening-posted-finance-source.ts';
import {fee150SourceProfile} from '../tooling/fee150-catalog.ts';
import {transit149SourceProfile} from '../tooling/transit149-catalog.ts';
import {openingTransfer148SourceProfile} from '../tooling/opening-transfer148-catalog.ts';
import {businessTransfer147SourceProfile} from '../tooling/business-transfer147-catalog.ts';
import 'server-only';
import {createHash,randomUUID} from 'node:crypto';
import {Socket} from 'node:net';
import {performance} from 'node:perf_hooks';
import pg from 'pg';
import {verifyBusinessFoundationEvidence} from './business-configuration-evidence.ts';
import {parseCustomer} from '../customer/customer-contract.ts';
import {parseCustomerAddress} from '../customer/customer-address-contract.ts';
import {parseVehicle} from '../customer/vehicle-contract.ts';
import {parseAssociation} from '../customer/vehicle-association-contract.ts';
import {parseLead,parseLeadSource} from '../customer/lead-contract.ts';
import {parseLeadEvent} from '../customer/lead-state-contract.ts';
import {parseLeadVehicle} from '../customer/lead-vehicle-contract.ts';
import {parseLeadAddress} from '../customer/lead-address-contract.ts';
import {parseLeadConversionRecord,parseConversionLink,parseLeadConversionCollection} from '../customer/lead-conversion-record.ts';
import {parseHistoryJson,historyJsonEqual} from './history-evidence-json.ts';
import {collectJournalSources,journalCollectionContext} from './source-export-journal-collection.ts';
import {collectServiceCatalogSources,catalogCollectionContext} from './service-catalog-collection.ts';
import {captureFinanceSourceExport} from '../bookkeeping/finance-source-export.ts';
import {captureOpeningPostedFinanceSource,captureOpeningJournalFinanceSource145,capturePeriodCloseFinanceSource146,captureBusinessTransferFinanceSource147,captureOpeningTransferFinanceSource148,captureTransitFinanceSource149,captureFeeFinanceSource150} from '../bookkeeping/opening-posted-finance-source.ts';
import {verifyFinanceSourceExport} from '../tooling/verify-finance-source-export.ts';
import {schemaMigrationLock} from './schema-migration-lock.ts';
import {captureCurrentBusinessRows,captureCurrentBusinessRows140,captureCurrentBusinessRows141,captureCurrentBusinessRows142,captureCurrentBusinessRows143,captureCurrentBusinessRows144,capturePeriodCloseBusinessRows,captureBusinessTransferRows,captureOpeningTransferRows} from './current-business-source.ts';
import type {CurrentBusinessRows} from './current-business-source.ts';
import {captureCurrentIdentitySource} from './current-business-identity-source.ts';
import type {CurrentBusinessIdentitySource} from './current-business-identity-source.ts';
import {captureCurrentProviderSource} from './current-business-provider-source.ts';
import type {CurrentBusinessProviderSource} from './current-business-provider-source.ts';
import {captureCurrentSessionSource} from './current-business-session-source.ts';
import type {CurrentBusinessSessionSource} from './current-business-session-source.ts';

type FinanceSourceVersion=5|6|7|8|9|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36;
type Configuration=Readonly<{connectionString:string;environment:'production'|'test';businessId:string;migrationIdentity?:readonly Readonly<{version:string;name:string}>[]}>;
type Group='configuration'|'identity'|'history';
type Context=Readonly<{schemaVersion:1;scope:string;businessId:string;snapshotToken:string;observedAt:string;recordCounts:Readonly<Record<string,string>>}>;
type Row=Readonly<{kind:string;recordId:string;representation:'snapshot_projection';canonicalEvidence:string;evidenceHash:string}>;
type Capture=Readonly<{
 formatVersion:1;generationId:string;businessId:string;observedAt:string;
 capture:'single_connection_repeatable_read';configuration:string;identity:string;history:string;
 evidenceBytes:number;recordCount:number;completePortableExport:false;completeBackup:false;
}>;
export type BusinessFoundationCapture=Readonly<{forServer:()=>Capture;toJSON:()=>never}>;
export type BusinessSourceCapture=Readonly<{forServer:()=>Capture&Readonly<{crm:string}>;toJSON:()=>never}>;
type JournalCapture=Capture&Readonly<{sourceSchemaVersion:43;crm:string;journal:string;metadataBytes:number;originalBytes:number;wireBytes:number}>;
export type BusinessSourceJournalCapture=Readonly<{forJournalServer:()=>JournalCapture;toJSON:()=>never}>;
type CatalogCapture=Readonly<{formatVersion:1;registeredSourceSchemaVersion:43;catalogRegistered:false;source:JournalCapture;catalog:string;metadataBytes:number;evidenceBytes:number;recordCount:number;completePortableExport:false;completeBackup:false}>;
export type BusinessSourceCatalogCapture=Readonly<{forCatalogServer:()=>CatalogCapture;toJSON:()=>never}>;
type PostedFinanceCapture=Readonly<{
 businessId:string;profile:`crest.posted-finance-source.v${FinanceSourceVersion}`;manifest:string;files:readonly Readonly<{name:string;content:string}>[];
 completePortableExport:false;completeBackup:false;
}>;
export type PostedFinanceSourceCapture=Readonly<{forFinanceServer:()=>PostedFinanceCapture;toJSON:()=>never}>;
export type CurrentBusinessSourceCapture=Readonly<{forCurrentBusinessServer:()=>CurrentBusinessRows;forCurrentBusinessIdentityServer:()=>CurrentBusinessIdentitySource;forCurrentBusinessSessionServer:()=>CurrentBusinessSessionSource;forCurrentBusinessProviderServer:()=>CurrentBusinessProviderSource|undefined;toJSON:()=>never}>;
export class BusinessFoundationCollectionError extends Error{
 constructor(){super('BUSINESS_FOUNDATION_COLLECTION_REVIEW_REQUIRED');this.name='BusinessFoundationCollectionError';}
}
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/,hash=/^[a-f0-9]{64}$/;
const maxBytes=8*1024*1024,maxRecords=10000,lifetime=30000,pageSize=20;
const groups:readonly Group[]=['configuration','identity','history'];
const descriptors={
 configuration:{scope:'business_configuration',kinds:['business','membership','recovery_authority'],maxRecords:1000,sql:'SELECT * FROM crest_commands.business_configuration_export_page($1::uuid,$2::text,$3::text,$4::uuid,$5::integer)'},
 identity:{scope:'business_identity',kinds:['actor','role_capability','identity_event'],maxRecords:10000,sql:'SELECT * FROM crest_commands.business_identity_export_page($1::uuid,$2::text,$3::text,$4::uuid,$5::integer)'},
 history:{scope:'business_history',kinds:['operation','audit_event'],maxRecords:1000,sql:'SELECT * FROM crest_commands.business_history_export_page($1::uuid,$2::text,$3::text,$4::uuid,$5::integer)'}
} as const;
// Closed source inventory. These are existing export-only routines, never
// caller-supplied identifiers or additional grants. Links share their parent's
// conversion context and domain-separated snapshot token.
const crmSources={
 customers:{routine:'customer',scope:'customer_directory',field:'customers',parse:parseCustomer},
 addresses:{routine:'address',scope:'address_directory',field:'addresses',parse:parseCustomerAddress},
 vehicles:{routine:'vehicle',scope:'vehicle_directory',field:'vehicles',parse:parseVehicle},
 associations:{routine:'association',scope:'vehicle_associations',field:'associations',parse:parseAssociation},
 leadSources:{routine:'lead_source',scope:'lead_source_directory',field:'lead_sources',parse:parseLeadSource},
 leads:{routine:'lead',scope:'lead_directory',field:'leads',parse:parseLead},
 leadEvents:{routine:'lead_event',scope:'lead_state_events',field:'events',parse:parseLeadEvent},
 leadVehicles:{routine:'lead_vehicle',scope:'lead_vehicle_intake',field:'leadVehicles',parse:parseLeadVehicle},
 leadAddresses:{routine:'lead_address',scope:'lead_address_intake',field:'leadAddresses',parse:parseLeadAddress},
 conversions:{routine:'lead_conversion',scope:'lead_conversion',field:'conversions',parse:parseLeadConversionRecord},
 links:{routine:'conversion_link',scope:'lead_conversion',field:'links',parse:parseConversionLink}
} as const;
type CrmSource=keyof typeof crmSources;
const crmNames=Object.keys(crmSources) as CrmSource[],crmContexts=crmNames.filter(n=>n!=='links');
type CrmContext=Readonly<{schemaVersion:1;scope:string;businessId:string;snapshotToken:string;rowCount?:string;conversionCount?:string;linkCount?:string}>;
function crmContext(value:unknown,name:CrmSource,businessId:string):CrmContext{
 const counts=name==='conversions'?['conversionCount','linkCount']:['rowCount'];
 require(exact(value,['schemaVersion','scope','businessId','snapshotToken',...counts])&&value.schemaVersion===1&&value.scope===crmSources[name].scope&&value.businessId===businessId&&typeof value.snapshotToken==='string'&&hash.test(value.snapshotToken));
 for(const key of counts)require(typeof value[key]==='string'&&/^(0|[1-9][0-9]{0,3})$/.test(value[key])&&Number(value[key])<=1000);
 return Object.freeze({...value}) as CrmContext;
}
// PostgreSQL JSONB text is retained unchanged. Reject duplicate keys, malformed
// UTF8 and numbers that ordinary JSON decoding would round, before typed use.
function sourceJson(value:unknown):{text:string;value:unknown;bytes:number}{
 require(typeof value==='string'&&value.length>0&&value.length<=1048576&&!value.includes('\0'));
 const bytes=Buffer.from(value,'utf8');require(bytes.length<=1048576&&bytes.toString('utf8')===value);
 const decoded:unknown=JSON.parse(value);require(historyJsonEqual(parseHistoryJson(value),parseHistoryJson(JSON.stringify(decoded))));
 return {text:value,value:decoded,bytes:bytes.length};
}
function currentCrmReferences(rows:Record<CrmSource,Record<string,unknown>[]>){
 const ids=Object.fromEntries(crmNames.map(n=>[n,new Set(rows[n].map(r=>r.id))])) as Record<CrmSource,Set<unknown>>;
 const references:Partial<Record<CrmSource,Record<string,CrmSource>>>={addresses:{customer_id:'customers'},associations:{customer_id:'customers',vehicle_id:'vehicles'},leadSources:{referral_customer_id:'customers'},leads:{customer_id:'customers',source_id:'leadSources'},leadEvents:{lead_id:'leads'},leadVehicles:{lead_id:'leads',vehicle_id:'vehicles'},leadAddresses:{lead_id:'leads'},conversions:{lead_id:'leads',customer_id:'customers'},links:{conversion_id:'conversions',lead_id:'leads',lead_vehicle_id:'leadVehicles',vehicle_id:'vehicles',lead_address_id:'leadAddresses',address_id:'addresses'}};
 for(const name of crmNames)for(const row of rows[name])for(const [field,target] of Object.entries(references[name]??{}))require(row[field]===null||ids[target].has(row[field]));
 // Immutable conversion mappings require the complete bounded child set.
 // Current target versions may legitimately be newer than their retained images.
 const leads=new Map(rows.leadVehicles.map(r=>[r.id,r.lead_id])),addresses=new Map(rows.leadAddresses.map(r=>[r.id,r.lead_id])),customers=new Map(rows.addresses.map(r=>[r.id,r.customer_id])),parents=new Map(rows.conversions.map(r=>[r.id,r.customer_id]));
 for(const link of rows.links)require(link.lead_vehicle_id!==null?leads.get(link.lead_vehicle_id)===link.lead_id:addresses.get(link.lead_address_id)===link.lead_id&&customers.get(link.address_id)===parents.get(link.conversion_id));
}
function require(value:unknown):asserts value{if(!value)throw new BusinessFoundationCollectionError();}
function exact(value:unknown,keys:readonly string[]):value is Record<string,unknown>{
 return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
}
function context(value:unknown,group:Group,businessId:string):Context{
 const d=descriptors[group];
 require(exact(value,['schemaVersion','scope','businessId','snapshotToken','observedAt','recordCounts'])&&value.schemaVersion===1&&value.scope===d.scope&&value.businessId===businessId&&typeof value.snapshotToken==='string'&&hash.test(value.snapshotToken)&&typeof value.observedAt==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?\+00:00$/.test(value.observedAt)&&exact(value.recordCounts,d.kinds));
 const counts:Record<string,string>={};let total=0;
 for(const kind of d.kinds){
  const n=value.recordCounts[kind];require(typeof n==='string'&&/^(0|[1-9][0-9]{0,4})$/.test(n));total+=Number(n);require(total<=d.maxRecords);counts[kind]=n;
 }
 if(group==='configuration')require(counts.business==='1'&&counts.recovery_authority==='1'&&Number(counts.membership)>=1);
 if(group==='identity')require(Number(counts.actor)<=1000&&Number(counts.role_capability)<=5);
 return Object.freeze({schemaVersion:1,scope:d.scope,businessId,snapshotToken:value.snapshotToken,observedAt:value.observedAt,recordCounts:Object.freeze(counts)});
}
function record(value:unknown,group:Group,kind:string,after:string|null):Row{
 require(exact(value,['record_id','representation','canonical_evidence','evidence_hash'])&&typeof value.record_id==='string'&&uuid.test(value.record_id)&&(after===null||value.record_id>after)&&value.representation==='snapshot_projection'&&typeof value.canonical_evidence==='string'&&typeof value.evidence_hash==='string'&&hash.test(value.evidence_hash));
 const limit=group==='configuration'?8192:group==='identity'?(kind==='identity_event'?262144:16384):kind==='operation'?262144:2097152;
 require(value.canonical_evidence.length>0&&value.canonical_evidence.length<=limit&&!value.canonical_evidence.includes('\0'));
 const bytes=Buffer.from(value.canonical_evidence,'utf8');require(bytes.length<=limit&&bytes.toString('utf8')===value.canonical_evidence&&createHash('sha256').update(bytes).digest('hex')===value.evidence_hash);
 return Object.freeze({kind,recordId:value.record_id,representation:'snapshot_projection',canonicalEvidence:value.canonical_evidence,evidenceHash:value.evidence_hash});
}

// Internal capture for a later owner-authorized export worker. This grants no
// browser authority, queue/Ready transition, custody, download or backup claim.
// All contexts are obtained in one statement and all pages on one owned
// READ ONLY REPEATABLE READ connection; source JSON text is never rewritten.
export function createBusinessFoundationCollector(config:Configuration){return createCollector(config,false);}
export function createBusinessSourceCollector(config:Configuration){return createCollector(config,true);}
export function createBusinessSourceJournalCollector(config:Configuration){return createCollector(config,true,true);}
// Candidate catalog layers are explicitly separate from the immutable43
// journal profile. No runtime/worker can silently mistake this for that type.
export function createBusinessSourceCatalogCollector(config:Configuration){return createCollector(config,true,true,true);}
// This source profile needs the exact credit reader and never falls back to an older ledger.
export function createPostedFinanceSourceCollector(config:Configuration){return createCollector(config,false,false,false,true);}
export function createPairedPostedFinanceSourceCollector(config:Configuration){return createCollector(config,false,false,false,true,6);}
export function createServiceRefundSourceCollector(config:Configuration,includeExcessReceipts=false,includeExcessReturns=false,includeTipReturns=false,includeCollectionFailures=false,includeRefundTransferAdjustments=false,includeDirectReceiptTips=false,includeRefundTransferFees=false,includeCollectionFailureRecredits=false,includeCollectionFailureGroupedRecredits=false,includeRestoredTips=false,includeOpeningWorksheets=false,includeStatementStaging=false,includeOpeningReceivables=false,includeStatementMatchDrafts=false,includeSupplierBillDrafts=false,includeSupplierPayables=false){
 return createCollector(config,false,false,false,true,includeSupplierPayables?23:includeSupplierBillDrafts?22:includeStatementMatchDrafts?21:includeOpeningReceivables?20:includeStatementStaging?19:includeOpeningWorksheets?18:includeRestoredTips?17:includeCollectionFailureGroupedRecredits?16:includeCollectionFailureRecredits?15:includeRefundTransferFees?14:includeDirectReceiptTips?13:includeRefundTransferAdjustments?12:includeCollectionFailures?11:includeTipReturns?10:includeExcessReturns?9:includeExcessReceipts?8:7);
}
export function createCurrentBusinessSourceCollector(config:Configuration){
 if(currentBusinessExport170SourceProfile.registered&&currentBusinessExport170History(config.migrationIdentity))return createCollector(config,false,false,false,false,5,true);
 if(!config.migrationIdentity||!([133,134,135,136,137,138,140,141,142,143,144,145,146].includes(config.migrationIdentity.length)||config.migrationIdentity.length===147&&businessTransfer147SourceProfile.registered||config.migrationIdentity.length===148&&openingTransfer148SourceProfile.registered||config.migrationIdentity.length===149&&transit149SourceProfile.registered))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,true);
}
export function createCandidate170BusinessSourceCollector(config:Configuration){
 if(config.environment!=='test'||!currentBusinessExport170History(config.migrationIdentity))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,true);
}
// Candidate-only bridge; registered production collector keeps its fixed profiles.
export function createPeriodCloseBusinessSourceCollector(config:Configuration){
 if(config.environment!=='test'||config.migrationIdentity?.length!==146)throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,true);
}
// Exact held cohort only. Registration and normal production selection remain
// separate from exercising the complete collector with a limited export login.
export function createBusinessTransferBusinessSourceCollector(config:Configuration){
 const last=config.migrationIdentity?.at(-1);
 if(config.environment!=='test'||config.migrationIdentity?.length!==147||last?.version!=='20270419185000'||last.name!=='business_money_transfers')throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,true);
}
export function createBusinessTransferFinanceSourceCollector(config:Configuration){
 const last=config.migrationIdentity?.at(-1);
 if((config.environment!=='test'&&!businessTransfer147SourceProfile.registered)||config.migrationIdentity?.length!==147||last?.version!=='20270419185000'||last.name!=='business_money_transfers')throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,true,25);
}
export function createOpeningPostedFinanceSourceCollector(config:Configuration){
 if(!config.migrationIdentity||![144,145,146].includes(config.migrationIdentity.length))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,true,24);
}
export function createRegisteredClosingBusinessSourceCollector(config:Configuration&Readonly<{appReleaseId:string}>){
 if(!currentClosingExport173SourceProfile.registered||!currentClosingExport173History(config.migrationIdentity)||!/^[a-f0-9]{40}$/.test(config.appReleaseId))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,false,config.appReleaseId,true);
}
export function createClosingBusinessSourceCollector(config:Configuration&Readonly<{appReleaseId:string}>){
 if(config.environment!=='test'||!(currentPeriodClosing172History(config.migrationIdentity)||currentClosingExport173History(config.migrationIdentity))||!/^[a-f0-9]{40}$/.test(config.appReleaseId))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,false,config.appReleaseId);
}
export function createCandidateUnclassifiedBusinessSourceCollector(config:Configuration&Readonly<{appReleaseId:string}>){
 if(config.environment!=='test'||!unclassified174History(config.migrationIdentity)||!/^[a-f0-9]{40}$/.test(config.appReleaseId))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,false,config.appReleaseId,false,true);
}
export function createCandidateAccounting175BusinessSourceCollector(config:Configuration&Readonly<{appReleaseId:string}>){
 if(config.environment!=='test'||!currentAccounting175History(config.migrationIdentity)||!/^[a-f0-9]{40}$/.test(config.appReleaseId))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,false,config.appReleaseId,false,175);
}
export function createRegisteredAccounting175BusinessSourceCollector(config:Configuration&Readonly<{appReleaseId:string}>){
 if(!currentAccounting175SourceProfile.registered||!currentAccounting175History(config.migrationIdentity)||!/^[a-f0-9]{40}$/.test(config.appReleaseId))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,false,config.appReleaseId,true,175);
}
export function createCandidateReference176BusinessSourceCollector(config:Configuration&Readonly<{appReleaseId:string}>){
 if(config.environment!=='test'||!resolutionReference176History(config.migrationIdentity)||!/^[a-f0-9]{40}$/.test(config.appReleaseId))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,false,config.appReleaseId,false,176);
}
export function createRegisteredReference176BusinessSourceCollector(config:Configuration&Readonly<{appReleaseId:string}>){
 if(!resolutionReference176SourceProfile.registered||!resolutionReference176History(config.migrationIdentity)||!/^[a-f0-9]{40}$/.test(config.appReleaseId))throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,false,config.appReleaseId,true,176);
}
export function createOwnerOperations177BusinessSourceCollector(
  config:Configuration&Readonly<{appReleaseId:string}>,registered=true
){
 if((registered?!ownerOperations177SourceProfile.registered:config.environment!=='test')||
   !ownerOperations177History(config.migrationIdentity)||!/^[a-f0-9]{40}$/.test(config.appReleaseId))
   throw new BusinessFoundationCollectionError();
 return createCollector(config,false,false,false,false,5,false,config.appReleaseId,registered,177);
}

function createCollector(config:Configuration,includeCrm:false,includeJournal:false,includeCatalog:false,includeFinance:false,financeProfile:FinanceSourceVersion,includeCurrent:false,closingRelease:string,normalClosing:boolean,unclassified174:true|175|176|177):(signal:AbortSignal)=>ReturnType<typeof captureUnclassifiedBusinessExportComponents>;
function createCollector(config:Configuration,includeCrm:false,includeJournal:false,includeCatalog:false,includeFinance:false,financeProfile:FinanceSourceVersion,includeCurrent:false,closingRelease:string,normalClosing?:boolean):(signal:AbortSignal)=>ReturnType<typeof captureClosingBusinessExportComponents>;
function createCollector(config:Configuration,includeCrm:false,includeJournal:false,includeCatalog:false,includeFinance:false,financeProfile:FinanceSourceVersion,includeCurrent:true):(signal:AbortSignal)=>Promise<CurrentBusinessSourceCapture>;
function createCollector(config:Configuration,includeCrm:false,includeJournal:false,includeCatalog:false,includeFinance:true,financeProfile?:FinanceSourceVersion):(signal:AbortSignal)=>Promise<PostedFinanceSourceCapture>;
function createCollector(config:Configuration,includeCrm:true,includeJournal:true,includeCatalog:true):(signal:AbortSignal)=>Promise<BusinessSourceCatalogCapture>;
function createCollector(config:Configuration,includeCrm:true,includeJournal:true):(signal:AbortSignal)=>Promise<BusinessSourceJournalCapture>;
function createCollector(config:Configuration,includeCrm:true,includeJournal?:false):(signal:AbortSignal)=>Promise<BusinessSourceCapture>;
function createCollector(config:Configuration,includeCrm:false,includeJournal?:false):(signal:AbortSignal)=>Promise<BusinessFoundationCapture>;
function createCollector(config:Configuration,includeCrm:boolean,includeJournal=false,includeCatalog=false,includeFinance=false,financeProfile:FinanceSourceVersion=5,includeCurrent=false,closingRelease?:string,normalClosing=false,unclassified174:boolean|175|176|177=false){
 const captureLifetime=includeCurrent||closingRelease?900000:lifetime;
 const expected=config.migrationIdentity?.map(entry=>Object.freeze({...entry}));
 if(expected&&(!expected.length||expected.length>999||expected.some((entry,index)=>!/^\d{14}$/.test(entry.version)||!/^[a-z0-9_]+$/.test(entry.name)||index>0&&expected[index-1]!.version>=entry.version)))throw new BusinessFoundationCollectionError();
 let connectionString:string,businessId:string,ssl:false|{rejectUnauthorized:true};
 try{
  const url=new URL(config.connectionString);
  if(!['production','test'].includes(config.environment)||typeof config.businessId!=='string'||!uuid.test(config.businessId.toLowerCase())||!['postgres:','postgresql:'].includes(url.protocol)||!url.username||!url.password||!url.pathname.slice(1)||url.search||url.hash||config.environment==='test'&&(!['127.0.0.1','[::1]'].includes(url.hostname)||!/^\/crest_migrate_[a-f0-9]{16}$/.test(url.pathname)))throw new Error();
  connectionString=url.toString();businessId=config.businessId.toLowerCase();ssl=config.environment==='production'?{rejectUnauthorized:true}:false;
 }catch{throw new Error('BUSINESS_FOUNDATION_COLLECTION_CONFIGURATION_REQUIRED');}
 let active=false;
 return async(signal:AbortSignal)=>{
  require(!signal.aborted&&!active);active=true;
  const controller=new AbortController(),combined=AbortSignal.any([signal,controller.signal]),started=performance.now();
  let client:pg.Client|undefined,transport:Socket|undefined,closed=false,timer:ReturnType<typeof setTimeout>|undefined,interrupted:()=>void=()=>{};
  const stop=()=>{if(closed)return;closed=true;try{void client?.end().catch(()=>{});}catch{/* fixed outer error only */}finally{transport?.destroy();}};
   const check=()=>require(!closed&&!combined.aborted&&performance.now()-started<captureLifetime);
  try{
   client=new pg.Client({connectionString,ssl,stream:()=>{transport=new Socket();return transport;},connectionTimeoutMillis:1000,statement_timeout:3000,lock_timeout:2000,query_timeout:3500,idle_in_transaction_session_timeout:4000,options:'-c role=crest_export',application_name:'crest_business_capture'});
   const owned=client,failed=()=>controller.abort();owned.on('error',failed);owned.once('end',failed);
   timer=setTimeout(failed,captureLifetime);timer.unref();
   const interruption=new Promise<never>((_,reject)=>{interrupted=()=>{stop();reject(new BusinessFoundationCollectionError());};combined.addEventListener('abort',interrupted,{once:true});});
   const query=async(sql:string,values?:unknown[])=>{check();const result=await owned.query(sql,values);check();return result;};
   const work=(async()=>{
    await owned.connect();check();
    const guard=await query(sourceExportRoleSql,['crest_export']);
    require(guard.rows.length===1&&exact(guard.rows[0],['allowed'])&&guard.rows[0].allowed===true);
    // Wait for the coordinator's exclusive lock before taking the MVCC
    // snapshot. Closing this owned connection releases the shared lock.
    if(expected)await query('SELECT pg_advisory_lock_shared($1::integer,$2::integer)',[...schemaMigrationLock]);
    require((await query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')).command==='BEGIN');
    if(expected){
      const observed=await query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version');
      require(observed.rows.length===expected.length&&observed.rows.every((row,index)=>exact(row,['version','name'])&&row.version===expected[index]!.version&&row.name===expected[index]!.name));
    }
    if(closingRelease){
     if(unclassified174){
      const queryRows=async(sql:string,args:unknown[])=>(await query(sql,args)).rows;
      const captureArgs=[businessId,closingRelease,queryRows,check] as const;
      const capture=unclassified174===177
        ? await captureOwnerOperations177BusinessExportComponents(...captureArgs,normalClosing)
        : unclassified174===176
          ? await (normalClosing?captureRegisteredReference176BusinessExportComponents:captureCandidateReference176BusinessExportComponents)(...captureArgs)
          : unclassified174===175
            ? await (normalClosing?captureRegisteredAccounting175BusinessExportComponents:captureCandidateAccounting175BusinessExportComponents)(...captureArgs)
            : await captureUnclassifiedBusinessExportComponents(...captureArgs,normalClosing);
      try{require((await query('COMMIT')).command==='COMMIT');check();return capture;}
      catch(error){for(const bytes of Object.values(capture.forUnclassifiedBusinessServer().files))bytes.fill(0);throw error;}
     }
     const capture=await captureClosingBusinessExportComponents(businessId,closingRelease,async(sql,args)=>(await query(sql,args)).rows,check,normalClosing);
     try{require((await query('COMMIT')).command==='COMMIT');check();return capture;}
     catch(error){for(const bytes of Object.values(capture.forClosingBusinessServer().files))bytes.fill(0);throw error;}
    }
    if(includeCurrent){
     const value=await ((expected?.length===148||expected?.length===149||currentBusinessExport170History(expected))?captureOpeningTransferRows:expected?.length===147?captureBusinessTransferRows:expected?.length===146?capturePeriodCloseBusinessRows:(expected?.length===144||expected?.length===145)?captureCurrentBusinessRows144:expected?.length===143?captureCurrentBusinessRows143:expected?.length===142?captureCurrentBusinessRows142:expected?.length===141?captureCurrentBusinessRows141:expected?.length===140?captureCurrentBusinessRows140:captureCurrentBusinessRows)(businessId,async(sql,args)=>(await query(sql,args)).rows,check);
     const identity=await captureCurrentIdentitySource(value,async(sql,args)=>(await query(sql,args)).rows,check);
     const sessions=await captureCurrentSessionSource(identity,value,async(sql,args)=>(await query(sql,args)).rows,check);
     const provider=expected&&(expected.length===135||expected.length===136||expected.length===137||expected.length===138||expected.length===140||expected.length===141||expected.length===142||expected.length===143||expected.length===144||expected.length===145||expected.length===146||expected.length===147||expected.length===148||expected.length===149||currentBusinessExport170History(expected))?await captureCurrentProviderSource(identity,value,async(sql,args)=>(await query(sql,args)).rows,check):undefined;
     require((await query('COMMIT')).command==='COMMIT');check();
     return Object.freeze({forCurrentBusinessProviderServer:()=>provider,forCurrentBusinessServer:()=>value,forCurrentBusinessIdentityServer:()=>identity,forCurrentBusinessSessionServer:()=>sessions,toJSON():never{throw new Error('BUSINESS_FOUNDATION_CAPTURE_PRIVATE');}});
    }
    if(includeFinance){
     const capture=(financeProfile===36?await (expected?.length===169?captureManagedBackupFinanceSource169:expected?.length===168?captureManagedProviderFinanceSource168:captureOwnerWorkspaceFinanceSource167)(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===35?await (expected?.length===166?captureCustodyHistoryFinanceSource166:captureCustodyIntervalReviewFinanceSource165)(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===34?await (expected?.length===164?captureCustodyFeeReportFinanceSource164:captureOwnerReferenceFinanceSource163)(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===33?await (expected?.length===162?captureFeeOriginalFinanceSource162:captureOwnerFeeFinanceSource161)(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===32?await captureOwnerExternalMatchFinanceSource160(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===31?await captureOwnerExternalMatchFinanceSource159(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===30?await captureOwnerExternalEvidenceFinanceSource158(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===29?await captureOwnerActualReturnFinanceSource157(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===28?await (expected?.length===156?captureOwnerMoneyFinanceSource156:expected?.length===155?captureOwnerMoneyFinanceSource155:expected?.length===154?captureOwnerMoneyFinanceSource154:expected?.length===153?captureOwnerMoneyFinanceSource153:captureOwnerMoneyFinanceSource152)(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===27?await captureFeeFinanceSource150(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===26?await (expected?.length===149?captureTransitFinanceSource149:captureOpeningTransferFinanceSource148)(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===25?await captureBusinessTransferFinanceSource147(businessId,async(sql,args)=>(await query(sql,args)).rows):financeProfile===24?await (expected?.length===146?capturePeriodCloseFinanceSource146:expected?.length===145?captureOpeningJournalFinanceSource145:captureOpeningPostedFinanceSource)(businessId,async(sql,args)=>(await query(sql,args)).rows):await captureFinanceSourceExport(businessId,async(sql,args)=>(await query(sql,args)).rows,{
      includeCorrections:true,includeFundApplications:true,includeTips:true,includeCredits:true,includePairedCredits:financeProfile>=6,
      includeServiceRefunds:financeProfile>=7,includeExcessReceipts:financeProfile>=8,includeExcessReturns:financeProfile>=9,
      includeTipReturns:financeProfile>=10,includeCollectionFailures:financeProfile>=11,includeRefundTransferAdjustments:financeProfile>=12,includeDirectReceiptTips:financeProfile>=13,includeRefundTransferFees:financeProfile>=14,includeCollectionFailureRecredits:financeProfile>=15,includeCollectionFailureGroupedRecredits:financeProfile>=16,includeRestoredTips:financeProfile>=17,includeOpeningWorksheets:financeProfile>=18,includeStatementStaging:financeProfile>=19,includeOpeningReceivables:financeProfile>=20,includeStatementMatchDrafts:financeProfile>=21,includeSupplierBillDrafts:financeProfile>=22,includeSupplierPayables:financeProfile>=23,
     })).forServer();
     const checked=verifyFinanceSourceExport(capture.manifest,capture.files,businessId);
     const profile=`crest.posted-finance-source.v${financeProfile}` as const;
     require(checked.verified&&checked.profile===profile);
     require((await query('COMMIT')).command==='COMMIT');check();
     const value:PostedFinanceCapture=Object.freeze({businessId,profile,...capture,completePortableExport:false,completeBackup:false});
     return Object.freeze({forFinanceServer:()=>value,toJSON():never{throw new Error('BUSINESS_FOUNDATION_CAPTURE_PRIVATE');}});
    }
    const contextSql='SELECT crest_commands.business_configuration_export_context($1::uuid) AS configuration,crest_commands.business_identity_export_context($1::uuid) AS identity,crest_commands.business_history_export_context($1::uuid) AS history';
    const result=await query(contextSql+(includeCrm?crmContexts.map(n=>`,crest_commands.${crmSources[n].routine}_snapshot_context($1::uuid)::text AS "${n}"`).join(''):'')+(includeJournal?',crest_commands.source_export_journal_context($1::uuid)::text AS journal':'')+(includeCatalog?',crest_commands.service_catalog_snapshot_context($1::uuid)::text AS catalog':''),[businessId]);
    require(result.rows.length===1&&exact(result.rows[0],[...groups,...(includeCrm?crmContexts:[]),...(includeJournal?['journal']:[]),...(includeCatalog?['catalog']:[])]));
    const contexts={} as Record<Group,Context>;let declared=0;
    for(const group of groups){contexts[group]=context(result.rows[0][group],group,businessId);declared+=Object.values(contexts[group].recordCounts).reduce((n,c)=>n+Number(c),0);}
    const crm={} as Record<CrmSource,CrmContext>,rawContexts:Partial<Record<CrmSource,string>>={};let crmBytes=0;
    if(includeCrm)for(const name of crmContexts){const raw=sourceJson(result.rows[0][name]);crm[name]=crmContext(raw.value,name,businessId);rawContexts[name]=raw.text;crmBytes+=raw.bytes;declared+=name==='conversions'?Number(crm[name].conversionCount)+Number(crm[name].linkCount):Number(crm[name].rowCount);}
    const baseDeclared=declared;
    const catalogContext=includeCatalog?catalogCollectionContext(result.rows[0].catalog,businessId):undefined;
    const catalogDeclared=catalogContext?Number(catalogContext.serviceCount)+Number(catalogContext.versionCount):0;
    declared+=catalogDeclared;
    if(includeJournal){const journal=journalCollectionContext(result.rows[0].journal,businessId,contexts.configuration.observedAt);declared+=Object.values(journal.recordCounts).reduce((n,c)=>n+Number(c),0);}
    require(declared<=maxRecords&&groups.every(g=>contexts[g].observedAt===contexts.configuration.observedAt));
    const generationId=randomUUID(),parts={} as Record<Group,string>;let evidenceBytes=0,recordCount=0;
    for(const group of groups){
     const ctx=contexts[group],records:Row[]=[];let groupBytes=0;
     for(const kind of descriptors[group].kinds){
      let cursor:string|null=null,count=0;
      for(;;){
       const page=await query(descriptors[group].sql,[businessId,ctx.snapshotToken,kind,cursor,pageSize]);
       require(Array.isArray(page.rows)&&page.rows.length<=pageSize);
       for(const raw of page.rows){
        const row=record(raw,group,kind,cursor),size=Buffer.byteLength(row.canonicalEvidence,'utf8');count++;recordCount++;evidenceBytes+=size;groupBytes+=size;
        require(count<=Number(ctx.recordCounts[kind])&&recordCount<=maxRecords&&evidenceBytes<=maxBytes);
        records.push(row);cursor=row.recordId;
       }
       if(page.rows.length<pageSize)break;
      }
      require(String(count)===ctx.recordCounts[kind]);
     }
     parts[group]=JSON.stringify({formatVersion:1,assurance:'snapshot_bytes_only',generationId,context:ctx,evidenceBytes:groupBytes,records});
    }
    let crmPart:string|undefined;
    if(includeCrm){
     const rows={} as Record<CrmSource,Record<string,unknown>[]>,pages={} as Record<CrmSource,string[]>;
     evidenceBytes+=crmBytes;require(evidenceBytes<=maxBytes);crm.links=crm.conversions;
     for(const name of crmNames){
      const descriptor=crmSources[name],ctx=crm[name],expected=name==='conversions'?ctx.conversionCount:name==='links'?ctx.linkCount:ctx.rowCount;
      rows[name]=[];pages[name]=[];let cursor:string|null=null;
      for(;;){
       const result=await query(`SELECT crest_commands.${descriptor.routine}_snapshot_page($1::uuid,$2::text,$3::uuid,$4::integer)::text AS page`,[businessId,ctx.snapshotToken,cursor,pageSize]);
       require(result.rows.length===1&&exact(result.rows[0],['page']));const raw=sourceJson(result.rows[0].page),page=raw.value;
       require(exact(page,['schemaVersion','businessId','snapshotToken',descriptor.field])&&page.schemaVersion===1&&page.businessId===businessId&&page.snapshotToken===ctx.snapshotToken&&Array.isArray(page[descriptor.field]));
       const part=page[descriptor.field] as unknown[];require(part.length<=pageSize);
       evidenceBytes+=raw.bytes;crmBytes+=raw.bytes;require(evidenceBytes<=maxBytes);pages[name].push(raw.text);
       for(const value of part){
        const row=descriptor.parse(value,businessId);require(uuid.test(row.id)&&(cursor===null||row.id>cursor));cursor=row.id;rows[name].push(row);recordCount++;
        require(rows[name].length<=Number(expected)&&recordCount<=maxRecords);
       }
       if(part.length<pageSize)break;
      }
      require(String(rows[name].length)===expected);
     }
     currentCrmReferences(rows);parseLeadConversionCollection(rows.conversions,rows.links,businessId);
     crmPart=JSON.stringify({formatVersion:1,generationId,businessId,observedAt:contexts.configuration.observedAt,contexts:rawContexts,pages,evidenceBytes:crmBytes,recordCount:Object.values(rows).reduce((n,r)=>n+r.length,0),completePortableExport:false,completeBackup:false});
    }
    require(recordCount===baseDeclared);
    // Reuse the existing lossless component, lineage and reference verifiers
    // while the transaction still owns the snapshot, before COMMIT.
    verifyBusinessFoundationEvidence(parts.configuration,parts.identity,parts.history,{businessId});check();
    let journal:Awaited<ReturnType<typeof collectJournalSources>>|undefined;
    if(includeJournal){
     require(typeof result.rows[0].journal==='string');
     journal=await collectJournalSources(query,check,{rawContext:result.rows[0].journal,businessId,observedAt:contexts.configuration.observedAt,generationId,remainingMetadataBytes:maxBytes-evidenceBytes,remainingRecords:maxRecords-recordCount});
     recordCount+=journal.recordCount;require(recordCount===declared-catalogDeclared);
     const serializedBytes=Buffer.byteLength(parts.configuration)+Buffer.byteLength(parts.identity)+Buffer.byteLength(parts.history)+Buffer.byteLength(crmPart!)+journal.serializedBytes;
     require(serializedBytes<=33554432);
    }
    const catalog=includeCatalog?await collectServiceCatalogSources(query,check,{rawContext:result.rows[0].catalog,businessId,generationId,observedAt:contexts.configuration.observedAt,remainingMetadataBytes:maxBytes-evidenceBytes-journal!.metadataBytes,remainingRecords:maxRecords-recordCount}):undefined;
    if(catalog)require(recordCount+catalog.recordCount===declared&&Buffer.byteLength(parts.configuration)+Buffer.byteLength(parts.identity)+Buffer.byteLength(parts.history)+Buffer.byteLength(crmPart!)+journal!.serializedBytes+catalog.serializedBytes<=33554432);
    require((await query('COMMIT')).command==='COMMIT');check();
    if(journal){
     const value:JournalCapture=Object.freeze({formatVersion:1,sourceSchemaVersion:43,generationId,businessId,observedAt:contexts.configuration.observedAt,capture:'single_connection_repeatable_read',...parts,crm:crmPart!,journal:journal.journal,metadataBytes:evidenceBytes+journal.metadataBytes,originalBytes:journal.originalBytes,wireBytes:journal.wireBytes,evidenceBytes:Buffer.byteLength(parts.configuration)+Buffer.byteLength(parts.identity)+Buffer.byteLength(parts.history)+Buffer.byteLength(crmPart!)+journal.serializedBytes,recordCount,completePortableExport:false,completeBackup:false});
     if(catalog){
      const candidate:CatalogCapture=Object.freeze({formatVersion:1,registeredSourceSchemaVersion:43,catalogRegistered:false,source:value,catalog:catalog.catalog,metadataBytes:value.metadataBytes+catalog.metadataBytes,evidenceBytes:value.evidenceBytes+catalog.serializedBytes,recordCount:recordCount+catalog.recordCount,completePortableExport:false,completeBackup:false});
      return Object.freeze({forCatalogServer:()=>candidate,toJSON():never{throw new Error('BUSINESS_FOUNDATION_CAPTURE_PRIVATE');}});
     }
     return Object.freeze({forJournalServer:()=>value,toJSON():never{throw new Error('BUSINESS_FOUNDATION_CAPTURE_PRIVATE');}});
    }
    const value:Capture&{crm?:string}=Object.freeze({formatVersion:1,generationId,businessId,observedAt:contexts.configuration.observedAt,capture:'single_connection_repeatable_read',...parts,...(includeCrm?{crm:crmPart!}:{}),evidenceBytes,recordCount,completePortableExport:false,completeBackup:false});
    return Object.freeze({forServer:()=>value,toJSON():never{throw new Error('BUSINESS_FOUNDATION_CAPTURE_PRIVATE');}});
   })();
   const value=await Promise.race([work,interruption]);check();return value;
  }catch{throw new BusinessFoundationCollectionError();}
  finally{clearTimeout(timer);combined.removeEventListener('abort',interrupted);stop();active=false;}
 };
}

// Held148 application bridge only. Production remains closed before adoption.
export function createOpeningTransferBusinessSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(config.environment!=='test'||config.migrationIdentity?.length!==148||last?.version!=='20270429185000'||last.name!=='opening_transfer_settlements')throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,false,5,true);}
export function createOpeningTransferFinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if((config.environment!=='test'&&!openingTransfer148SourceProfile.registered)||config.migrationIdentity?.length!==148||last?.version!=='20270429185000'||last.name!=='opening_transfer_settlements')throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,26);}

export function createTransit149BusinessSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if((config.environment!=='test'&&!transit149SourceProfile.registered)||config.migrationIdentity?.length!==149||last?.version!=='20270502185000'||last.name!=='transfer_report_transit_controls')throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,false,5,true);}
export function createTransit149FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if((config.environment!=='test'&&!transit149SourceProfile.registered)||config.migrationIdentity?.length!==149||last?.version!=='20270502185000'||last.name!=='transfer_report_transit_controls')throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,26);}

export function createFee150FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if((config.environment!=='test'&&!fee150SourceProfile.registered)||config.migrationIdentity?.length!==150||last?.version!=='20270503185000'||last.name!=='money_account_fees')throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,27);}

export function createOwnerMoney152FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerMoney152SourceProfile.registered||config.migrationIdentity?.length!==152||last?.version!==ownerMoney152SourceProfile.migrationVersion||last.name!==ownerMoney152SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,28);}

export function createOwnerMoney153FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerMoney153SourceProfile.registered||config.migrationIdentity?.length!==153||last?.version!==ownerMoney153SourceProfile.migrationVersion||last.name!==ownerMoney153SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,28);}

export function createOwnerMoney154FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerMoney154SourceProfile.registered||config.migrationIdentity?.length!==154||last?.version!==ownerMoney154SourceProfile.migrationVersion||last.name!==ownerMoney154SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,28);}

export function createOwnerMoney155FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerMoney155SourceProfile.registered||config.migrationIdentity?.length!==155||last?.version!==ownerMoney155SourceProfile.migrationVersion||last.name!==ownerMoney155SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,28);}

export function createOwnerActualReturn157FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerActualReturn157SourceProfile.registered||config.migrationIdentity?.length!==157||last?.version!==ownerActualReturn157SourceProfile.migrationVersion||last.name!==ownerActualReturn157SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,29);}

export function createOwnerMoney156FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerMoney156SourceProfile.registered||config.migrationIdentity?.length!==156||last?.version!==ownerMoney156SourceProfile.migrationVersion||last.name!==ownerMoney156SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,28);}

export function createOwnerExternalEvidence158FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerExternalEvidence158SourceProfile.registered||config.migrationIdentity?.length!==158||last?.version!==ownerExternalEvidence158SourceProfile.migrationVersion||last.name!==ownerExternalEvidence158SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,30);}

export function createOwnerExternalMatch159FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerExternalMatch159SourceProfile.registered||config.migrationIdentity?.length!==159||last?.version!==ownerExternalMatch159SourceProfile.migrationVersion||last.name!==ownerExternalMatch159SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,31);}

export function createOwnerExternalMatch160FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerExternalMatch160SourceProfile.registered||config.migrationIdentity?.length!==160||last?.version!==ownerExternalMatch160SourceProfile.migrationVersion||last.name!==ownerExternalMatch160SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,32);}
export function createOwnerFee161FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerFee161SourceProfile.registered||config.migrationIdentity?.length!==161||last?.version!==ownerFee161SourceProfile.migrationVersion||last.name!==ownerFee161SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,33);}
export function createFeeOriginal162FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!feeOriginal162SourceProfile.registered||config.migrationIdentity?.length!==162||last?.version!==feeOriginal162SourceProfile.migrationVersion||last.name!==feeOriginal162SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,33);}

export function createOwnerReference163FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerReference163SourceProfile.registered||config.migrationIdentity?.length!==163||last?.version!==ownerReference163SourceProfile.migrationVersion||last.name!==ownerReference163SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,34);}

export function createCustodyFeeReport164FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!custodyFeeReport164SourceProfile.registered||config.migrationIdentity?.length!==164||last?.version!==custodyFeeReport164SourceProfile.migrationVersion||last.name!==custodyFeeReport164SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,34);}

export function createCustodyInterval165FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerCustodyInterval165SourceProfile.registered||config.migrationIdentity?.length!==165||last?.version!==ownerCustodyInterval165SourceProfile.migrationVersion||last.name!==ownerCustodyInterval165SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,35);}

export function createCustodyHistory166FinanceSourceCollector(config:Configuration){const last=config.migrationIdentity?.at(-1);if(!ownerCustodyHistory166SourceProfile.registered||config.migrationIdentity?.length!==166||last?.version!==ownerCustodyHistory166SourceProfile.migrationVersion||last.name!==ownerCustodyHistory166SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,35);}

export function createOwnerWorkspace167FinanceSourceCollector(config:Configuration){if(managedBackup169SourceProfile.registered&&managedBackup169History(config.migrationIdentity))return createCollector(config,false,false,false,true,36);if(managedProvider168SourceProfile.registered&&managedProvider168History(config.migrationIdentity))return createCollector(config,false,false,false,true,36);const last=config.migrationIdentity?.at(-1);if((config.environment!=='test'&&!ownerWorkspace167SourceProfile.registered)||config.migrationIdentity?.length!==167||last?.version!==ownerWorkspace167SourceProfile.migrationVersion||last.name!==ownerWorkspace167SourceProfile.migrationName)throw new BusinessFoundationCollectionError();return createCollector(config,false,false,false,true,36);}
