import {ownerWorkspace167BusinessSourceInventory} from '../bookkeeping/owner-workspace167-source-columns.ts';
import {verifyOwnerWorkspace167Source} from '../bookkeeping/owner-workspace167-source.ts';
import {ownerCustodyIntervalReviewBusinessSourceInventory} from '../bookkeeping/owner-custody-interval-review-source-columns.ts';
import {verifyCustodyIntervalReviewCandidateSource} from '../bookkeeping/owner-custody-interval-review-source.ts';
import {ownerExternalAliasBusinessSourceInventory} from '../bookkeeping/owner-external-alias-source-columns.ts';
import {verifyOwnerExternalAliasSource} from '../bookkeeping/owner-external-alias-source.ts';
import {ownerMixedFeeBusinessSourceInventory} from '../bookkeeping/owner-mixed-fee-source-columns.ts';
import {verifyOwnerMixedFeeSource} from '../bookkeeping/owner-mixed-fee-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from '../bookkeeping/owner-external-match-correction-integrity.ts';
import {ownerExternalMatchBusinessSourceInventory} from '../bookkeeping/owner-external-match-source-columns.ts';
import {verifyOwnerExternalMatchRecoveryConsistency} from '../bookkeeping/owner-external-match-recovery-consistency.ts';
import {ownerExternalEvidenceBusinessSourceInventory} from '../bookkeeping/owner-external-evidence-source-columns.ts';
import {verifyOwnerExternalEvidenceRecoveryConsistency} from '../bookkeeping/owner-external-evidence-recovery-consistency.ts';
import {ownerActualReturnBusinessSourceInventory} from '../bookkeeping/owner-actual-return-source-columns.ts';
import {verifyOwnerActualReturnRecoveryConsistency} from '../bookkeeping/owner-actual-return-recovery-consistency.ts';
import {verifyFeeSourceIntegrity} from '../bookkeeping/fee-source-integrity.ts';
import {verifyBusinessTransferSourceIntegrity} from '../bookkeeping/business-transfer-source-integrity.ts';
import {verifyPeriodCloseSourceIntegrity} from '../bookkeeping/period-close-source-integrity.ts';
import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {currentBusinessInventoryForProfile,currentBusinessBindingMatches} from './current-business-source-inventory.ts';
import type {CurrentBusinessRows,CurrentBusinessFormatBinding} from './current-business-source.ts';
import {currentIdentityInventory,verifyCurrentIdentitySource} from './current-business-identity-source.ts';
import type {CurrentBusinessIdentitySource} from './current-business-identity-source.ts';
import {currentSessionSource,verifyCurrentSessionSource} from './current-business-session-source.ts';
import type {CurrentBusinessSessionSource} from './current-business-session-source.ts';
import {verifyCurrentProviderSource} from './current-business-provider-source.ts';
import type {CurrentBusinessProviderSource} from './current-business-provider-source.ts';
import {currentProviderSourceInventory} from './current-provider-source-inventory.ts';

const schema='crest_portable_source',limit=33554432;
const identifier=(value:string)=>'"'+value.replaceAll('"','""')+'"';
function require(value:unknown):asserts value{if(!value)throw Error('CURRENT_BUSINESS_REIMPORT_REVIEW_REQUIRED');}
function literal(value:string|null){
 if(value===null)return 'NULL';require(typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value);
 return "E'"+value.replaceAll('\\','\\\\').replaceAll("'","''")+"'";
}
// A separate, neutral text schema. Never executes SQL, recreates application
// authority, changes posted history or claims complete recovery.
export function formatCurrentBusinessReimport(capture:CurrentBusinessRows,binding:CurrentBusinessFormatBinding,inputIdentity?:CurrentBusinessIdentitySource,inputSessions?:CurrentBusinessSessionSource,inputProvider?:CurrentBusinessProviderSource){
 const inventory=capture.profile==='crest.current-business-rows.v25'?ownerWorkspace167BusinessSourceInventory:capture.profile==='crest.current-business-rows.v21'?ownerCustodyIntervalReviewBusinessSourceInventory:capture.profile==='crest.current-business-rows.v20'?ownerExternalAliasBusinessSourceInventory:capture.profile==='crest.current-business-rows.v19'?ownerMixedFeeBusinessSourceInventory:capture.profile==='crest.current-business-rows.v18'?ownerExternalMatchBusinessSourceInventory:capture.profile==='crest.current-business-rows.v17'?ownerExternalMatchBusinessSourceInventory:capture.profile==='crest.current-business-rows.v16'?ownerExternalEvidenceBusinessSourceInventory:capture.profile==='crest.current-business-rows.v15'?ownerActualReturnBusinessSourceInventory:currentBusinessInventoryForProfile(capture.profile);require(inventory);
 require(capture.schemaVersion===1&&(capture.profile==='crest.current-business-rows.v25'||capture.profile==='crest.current-business-rows.v21'||capture.profile==='crest.current-business-rows.v20'||capture.profile==='crest.current-business-rows.v19'||capture.profile==='crest.current-business-rows.v18'||capture.profile==='crest.current-business-rows.v17'||capture.profile==='crest.current-business-rows.v16'||capture.profile==='crest.current-business-rows.v15'||capture.profile==='crest.current-business-rows.v1'||capture.profile==='crest.current-business-rows.v2'||capture.profile==='crest.current-business-rows.v3'||capture.profile==='crest.current-business-rows.v4'||capture.profile==='crest.current-business-rows.v5'||capture.profile==='crest.current-business-rows.v6'||capture.profile==='crest.current-business-rows.v7'||capture.profile==='crest.current-business-rows.v10'||(capture.profile==='crest.current-business-rows.v8'||capture.profile==='crest.current-business-rows.v9'))&&capture.completePortableExport===false&&capture.completeBackup===false&&capture.sources.length===inventory.length);
 require(/^[a-f0-9]{40}$/.test(binding.appReleaseId)&&currentBusinessBindingMatches(capture.profile,binding.sourceSchemaVersion));
 if(capture.profile==='crest.current-business-rows.v25')verifyOwnerWorkspace167Source(capture);if(capture.profile==='crest.current-business-rows.v21')verifyCustodyIntervalReviewCandidateSource(capture);if(capture.profile==='crest.current-business-rows.v20')verifyOwnerExternalAliasSource(capture);if(capture.profile==='crest.current-business-rows.v19')verifyOwnerMixedFeeSource(capture);if(capture.profile==='crest.current-business-rows.v18')verifyOwnerExternalMatchCorrectionIntegrity(capture);if(capture.profile==='crest.current-business-rows.v17')verifyOwnerExternalMatchRecoveryConsistency(capture);if(capture.profile==='crest.current-business-rows.v16')verifyOwnerExternalEvidenceRecoveryConsistency(capture);if(capture.profile==='crest.current-business-rows.v15')verifyOwnerActualReturnRecoveryConsistency(capture);if(capture.profile==='crest.current-business-rows.v10')verifyFeeSourceIntegrity(capture);if(capture.profile==='crest.current-business-rows.v7')verifyPeriodCloseSourceIntegrity(capture);if((capture.profile==='crest.current-business-rows.v8'||capture.profile==='crest.current-business-rows.v9'))verifyBusinessTransferSourceIntegrity(capture);
 const identity=inputIdentity?verifyCurrentIdentitySource(inputIdentity,capture):undefined;require((!inputSessions&&!inputProvider)||identity);
 const sessions=inputSessions?verifyCurrentSessionSource(inputSessions,identity!,capture):undefined,provider=inputProvider?verifyCurrentProviderSource(inputProvider,identity!,capture):undefined,sources=[...capture.sources,...identity?.sources??[],...sessions?[sessions.source]:[],...provider?.sources??[]];
 const expectedSources=[...inventory,...identity?currentIdentityInventory:[],...sessions?[currentSessionSource]:[],...provider?currentProviderSourceInventory:[]];
 const lines:string[]=[];let bytes=0,count=0;
 function add(value:string){bytes+=Buffer.byteLength(value)+1;require(bytes<=limit);lines.push(value);}
 add('-- Crest business source: neutral PostgreSQL reimport, exact text values.');
 add('-- Run only in a separate empty database. Existing target schema causes rollback.');
 add('-- No application roles, permissions, credentials, posting rules or private original files.');
 add('BEGIN;');add("SET LOCAL client_encoding = 'UTF8';");add('SET LOCAL standard_conforming_strings = on;');add('CREATE SCHEMA '+identifier(schema)+';');
 const metadata=['business_id','snapshot_token','observed_at','source_schema_version','app_release_id','source_name','columns_json','types_json','primary_key_json','row_count','complete_portable_export','complete_backup'];
 add('CREATE TABLE '+identifier(schema)+'."_crest_export" ('+metadata.map(column=>identifier(column)+' text NOT NULL').join(',')+');');
 for(const [index,source]of sources.entries()){
  const business=index<capture.sources.length,isIdentity=index>=capture.sources.length&&index<capture.sources.length+(identity?.sources.length??0),expected=expectedSources[index]!;require(source.source===expected.source&&isDeepStrictEqual(source.columns,expected.columns));
  require(Object.keys(source.types).sort().join(',')===[...source.columns].sort().join(',')&&Object.values(source.types).every(type=>typeof type==='string')&&Array.isArray(source.primaryKey)&&source.primaryKey.every(column=>source.columns.includes(column)));
  const target=identifier(schema)+'.'+identifier(source.source.replace('.','_')),columns=source.columns.map(identifier).join(',');
  add('CREATE TABLE '+target+' ('+source.columns.map(column=>identifier(column)+' text').join(',')+');');
  for(let offset=0;offset<source.rows.length;offset+=100){
   const values=source.rows.slice(offset,offset+100).map(row=>{
    require(Object.keys(row).sort().join(',')===[...source.columns].sort().join(',')&&(!business||(source.source==='crest.businesses'?row.id===capture.businessId:row.business_id===capture.businessId)));
    return '('+source.columns.map(column=>literal(row[column]!)).join(',')+')';
   });
   add('INSERT INTO '+target+' ('+columns+') VALUES\n'+values.join(',\n')+';');
  }
  count+=source.rows.length;require(count<=100000);
  const values=[capture.businessId,isIdentity?identity!.identitySnapshotToken:capture.snapshotToken,isIdentity?identity!.identityObservedAt:capture.observedAt,String(binding.sourceSchemaVersion),binding.appReleaseId,source.source,JSON.stringify(source.columns),JSON.stringify(source.types),JSON.stringify(source.primaryKey),String(source.rows.length),'false','false'];
  add('INSERT INTO '+identifier(schema)+'."_crest_export" ('+metadata.map(identifier).join(',')+') VALUES ('+values.map(literal).join(',')+');');
 }
 require(count===capture.recordCount+(identity?.recordCount??0)+(sessions?.recordCount??0)+(provider?.recordCount??0));add('COMMIT;');
 return Buffer.from(lines.join('\n')+'\n');
}

export const currentBusinessReimportReadme=`Crest business records — neutral PostgreSQL import

Keep every file in this package private. Open business_records_reimport.txt as SQL
in a separate empty PostgreSQL database, or use psql with ON_ERROR_STOP=1 and -f.
The filename extension does not affect PostgreSQL execution. Execute the complete
file using a role allowed to create a schema. The script runs in one transaction.
If crest_portable_source already exists, it fails without replacing that schema.

All source values remain text. Explicit SQL escape literals double backslashes
and quotes regardless of the incoming connection's string settings.
NULL, empty strings, exact amounts, identifiers,
microsecond timestamps, JSON, backslashes, quotes and formula-like text retain
their source values. Unlike CSV display escaping, SQL literals need no apostrophe
removal or escape-map processing. Each original table becomes a table such as
crest_portable_source.crest_customers. Original column types and primary keys,
source row counts and snapshot/build identity are in _crest_export. Business rules
and relational constraints are metadata here; the imported text tables do not
run Crest commands or financial posting logic.

This imports the business-table component and any listed actor/role/identity
component, listed noncredential session metadata and listed retained provider
records from one source capture. The provider manifest retains each actor's
source token; _crest_export binds those rows to the common business transaction.
Other instance runtime-security components
and original photo/receipt/supplier bytes remain separate.
It is not a complete Crest backup or an application restoration procedure.
`;
