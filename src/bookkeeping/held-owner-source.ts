import {ownerBusinessSourceInventory} from './owner-source-columns.ts';
import {periodClosingBusinessSourceInventory} from './period-closing-source-columns.ts';
import {unclassifiedBusinessSourceInventory} from './unclassified-source-columns.ts';
import {orderedReopeningBusinessSourceInventory} from './ordered-reopening-source-columns.ts';
import {orderedCustodyReviewBusinessSourceInventory} from './ordered-custody-review-source-columns.ts';
import {periodReopeningBusinessSourceInventory} from './period-reopening-source-columns.ts';
import {ownerCustodyInitialReviewBusinessSourceInventory} from './owner-custody-initial-review-source-columns.ts';
import {ownerCustodyIntervalReviewBusinessSourceInventory} from './owner-custody-interval-review-source-columns.ts';
import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {compareSourceKeys} from '../security/current-business-source.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {ownerCustodyBusinessSourceInventory} from './owner-custody-source-columns.ts';
import {ownerFundingBusinessSourceInventory} from './owner-funding-source-columns.ts';
import {ownerReturnBusinessSourceInventory} from './owner-return-source-columns.ts';
import {ownerOpeningBusinessSourceInventory} from './owner-opening-source-columns.ts';
import {ownerActualReturnBusinessSourceInventory} from './owner-actual-return-source-columns.ts';
import {ownerExternalEvidenceBusinessSourceInventory} from './owner-external-evidence-source-columns.ts';
import {ownerExternalMatchBusinessSourceInventory} from './owner-external-match-source-columns.ts';
import {ownerMixedFeeBusinessSourceInventory} from './owner-mixed-fee-source-columns.ts';
import {ownerExternalAliasBusinessSourceInventory} from './owner-external-alias-source-columns.ts';
import {formatSourceCsvRows,formatClosingBaseCsvRows} from '../security/current-business-source-csv.ts';
import {formatDeclaredSourceWorkbook,formatClosingBaseSourceWorkbook} from '../security/current-business-source-workbook.ts';
type Mode='ownerOperations'|'unclassified'|'closingBase'|'closing'|'orderedReopening'|'orderedCustody'|'reopenings'|'custody'|'funding'|'returns'|'opening'|'actualReturn'|'externalEvidence'|'externalMatch'|'externalMatchCorrections'|'custodyFee'|'mixedFee'|'externalAlias'|'intervalReviews'|'initialReviews';
const definitions=Object.freeze({
 ownerOperations:Object.freeze({
   inventory:ownerBusinessSourceInventory,vocabulary:28,page:'business_source_page_unclassified',
   profile:'crest.owner-operations-business.v1',manifestProfile:'crest.owner-operations-source.v1',
   schema:'crest_owner_source',versionLabel:'Schema 177, owner operations, dictionary v28'
 }),
 unclassified:Object.freeze({inventory:unclassifiedBusinessSourceInventory,vocabulary:27,page:'business_source_page_unclassified',profile:'crest.unclassified-business-candidate.v1',manifestProfile:'crest.unclassified-business-source-candidate.v1',schema:'crest_unclassified_candidate_source',versionLabel:'unregistered withdrawal classifications and capital recognition; dictionary v27'}),
 closingBase:Object.freeze({inventory:periodClosingBusinessSourceInventory,vocabulary:26,page:'business_source_page_period_closing168',profile:'crest.period-closing-base-candidate.v1',manifestProfile:'crest.period-closing-base-source-candidate.v1',schema:'crest_closing_candidate_source',versionLabel:'unregistered closing base; close rows deferred to independent parts; dictionary v26'}),
 closing:Object.freeze({inventory:periodClosingBusinessSourceInventory,vocabulary:26,page:'business_source_page_period_closing168',profile:'crest.period-closing-business-candidate.v1',manifestProfile:'crest.period-closing-business-source-candidate.v1',schema:'crest_closing_candidate_source',versionLabel:'unregistered period-closing cohort; dictionary v26'}),
 orderedReopening:Object.freeze({inventory:orderedReopeningBusinessSourceInventory,vocabulary:25,page:'business_source_page_ordered_reopening167',profile:'crest.ordered-reopening-business-candidate.v1',manifestProfile:'crest.ordered-reopening-business-source-candidate.v1',schema:'crest_ordered_reopening_candidate_source',versionLabel:'unregistered ordered-reopening cohort; dictionary v25'}),
 orderedCustody:Object.freeze({inventory:orderedCustodyReviewBusinessSourceInventory,vocabulary:24,page:'business_source_page_ordered_custody167',profile:'crest.ordered-custody-review-business-candidate.v1',manifestProfile:'crest.ordered-custody-review-business-source-candidate.v1',schema:'crest_ordered_custody_candidate_source',versionLabel:'unregistered ordered-custody cohort; dictionary v24'}),
 reopenings:Object.freeze({inventory:periodReopeningBusinessSourceInventory,vocabulary:23,page:'business_source_page_v23',profile:'crest.period-reopening-business-candidate.v1',manifestProfile:'crest.period-reopening-business-source-candidate.v1',schema:'crest_reopening_candidate_source',versionLabel:'unregistered reopening cohort; dictionary v23'}),
 initialReviews:Object.freeze({inventory:ownerCustodyInitialReviewBusinessSourceInventory,vocabulary:22,page:'business_source_page_v22',profile:'crest.owner-custody-initial-review-business-candidate.v1',manifestProfile:'crest.owner-custody-initial-review-business-source-candidate.v1',schema:'crest_initial_review_candidate_source',versionLabel:'unregistered initial-review cohort; dictionary v22'}),
 intervalReviews:Object.freeze({inventory:ownerCustodyIntervalReviewBusinessSourceInventory,vocabulary:21,page:'business_source_page_v21',profile:'crest.owner-custody-interval-review-business-candidate.v1',manifestProfile:'crest.owner-custody-interval-review-business-source-candidate.v1',schema:'crest_interval_review_candidate_source',versionLabel:'unregistered interval-review cohort; dictionary v21'}),
 externalAlias:Object.freeze({inventory:ownerExternalAliasBusinessSourceInventory,vocabulary:20,page:'business_source_page_v20',profile:'crest.owner-external-alias-business-candidate.v1',manifestProfile:'crest.owner-external-alias-business-source-candidate.v1',schema:'crest_external_alias_candidate_source',versionLabel:'unregistered alternate-reference cohort; dictionary v20'}),
 mixedFee:Object.freeze({inventory:ownerMixedFeeBusinessSourceInventory,vocabulary:19,page:'business_source_page_v19',profile:'crest.owner-mixed-fee-business-candidate.v1',manifestProfile:'crest.owner-mixed-fee-business-source-candidate.v1',schema:'crest_mixed_fee_candidate_source',versionLabel:'unregistered mixed-fee cohort; dictionary v19'}),
 custodyFee:Object.freeze({inventory:ownerExternalMatchBusinessSourceInventory,vocabulary:18,page:'business_source_page_v18',profile:'crest.owner-custody-fee-business-candidate.v1',manifestProfile:'crest.owner-custody-fee-business-source-candidate.v1',schema:'crest_custody_fee_candidate_source',versionLabel:'unregistered custody-fee cohort; dictionary v18'}),
 externalMatchCorrections:Object.freeze({inventory:ownerExternalMatchBusinessSourceInventory,vocabulary:18,page:'business_source_page_v18',profile:'crest.owner-external-match-corrections-business-candidate.v1',manifestProfile:'crest.owner-external-match-corrections-business-source-candidate.v1',schema:'crest_external_match_corrections_candidate_source',versionLabel:'unregistered correction-aware matching cohort; dictionary v18'}),
 externalMatch:Object.freeze({inventory:ownerExternalMatchBusinessSourceInventory,vocabulary:17,page:'business_source_page_v17',profile:'crest.owner-external-match-business-candidate.v1',manifestProfile:'crest.owner-external-match-business-source-candidate.v1',schema:'crest_external_match_candidate_source',versionLabel:'unregistered external matching cohort; dictionary v17'}),
 externalEvidence:Object.freeze({inventory:ownerExternalEvidenceBusinessSourceInventory,vocabulary:16,page:'business_source_page_v16',profile:'crest.owner-external-evidence-business-candidate.v1',manifestProfile:'crest.owner-external-evidence-business-source-candidate.v1',schema:'crest_external_evidence_candidate_source',versionLabel:'unregistered external evidence cohort; dictionary v16'}),
 actualReturn:Object.freeze({inventory:ownerActualReturnBusinessSourceInventory,vocabulary:15,page:'business_source_page_v15',profile:'crest.owner-actual-return-business-candidate.v1',manifestProfile:'crest.owner-actual-return-business-source-candidate.v1',schema:'crest_actual_return_candidate_source',versionLabel:'unregistered actual capital receipt cohort; dictionary v15'}),
 opening:Object.freeze({inventory:ownerOpeningBusinessSourceInventory,vocabulary:14,page:'business_source_page_v14',profile:'crest.owner-opening-business-candidate.v1',manifestProfile:'crest.owner-opening-business-source-candidate.v1',schema:'crest_opening_owner_candidate_source',versionLabel:'unregistered opening-owner cohort; dictionary v14'}),
 custody:Object.freeze({inventory:ownerCustodyBusinessSourceInventory,vocabulary:11,page:'business_source_page_v11',profile:'crest.owner-custody-business-candidate.v1',manifestProfile:'crest.owner-custody-business-source-candidate.v1',schema:'crest_custody_candidate_source',versionLabel:'unregistered owner-custody cohort; dictionary v11'}),
 funding:Object.freeze({inventory:ownerFundingBusinessSourceInventory,vocabulary:12,page:'business_source_page_v12',profile:'crest.owner-funding-business-candidate.v1',manifestProfile:'crest.owner-funding-business-source-candidate.v1',schema:'crest_funding_candidate_source',versionLabel:'unregistered owner-funding cohort; dictionary v12'}),
 returns:Object.freeze({inventory:ownerReturnBusinessSourceInventory,vocabulary:13,page:'business_source_page_v13',profile:'crest.owner-return-business-candidate.v1',manifestProfile:'crest.owner-return-business-source-candidate.v1',schema:'crest_return_candidate_source',versionLabel:'unregistered owner-return correction cohort; dictionary v13'}),
});
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
type Source=CurrentBusinessRows['sources'][number];
type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_CANDIDATE_SOURCE_REQUIRED');}
async function captureData(mode:Mode,businessId:string,query:Query,check:()=>void){
 const definition=definitions[mode];require(definition);
 const inventory=definition.inventory;
 const selected='SELECT crest_commands.'+definition.page+'($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page';
 require(customerUuid(businessId));
 // The multipart closing writer already bounds each logical file at128MiB.
 // Its base reader must accommodate ordinary retained history at that scale;
 // legacy single-volume readers retain their original32MiB capture ceiling.
 const maximumCaptureBytes=mode==='closingBase'?134217728:33554432;
 const sources:Source[]=[];let snapshotToken:string|null=null,observedAt:string|null=null,recordCount=0,bytes=0;
 for(const descriptor of inventory){
  const pageSize=descriptor.source==='crest.accounting_period_closes'||
    (mode==='ownerOperations'&&['crest.unclassified_inflow_returns','crest.clearing_decisions'].includes(descriptor.source))?1:100;
  let cursor:string[]|null=null,prior:string[]|null=null,types:Record<string,string>|undefined,primaryKey:string[]|undefined;
  const rows:Row[]=[];
  for(;;){
   check();const result=await query(selected,[businessId,descriptor.source,snapshotToken,cursor,pageSize]);check();
   require(result.length===1&&exact(result[0],['page']));const page=result[0].page;
   require(exact(page,['schemaVersion','businessId','source','snapshotToken','observedAt','columns','types','primaryKey','rows','nextCursor'])&&page.schemaVersion===1&&page.businessId===businessId&&page.source===descriptor.source);
   require(typeof page.snapshotToken==='string'&&/^[a-f0-9]{64}$/.test(page.snapshotToken)&&customerInstant(page.observedAt)&&isDeepStrictEqual(page.columns,descriptor.columns));
   require(exact(page.types,descriptor.columns)&&descriptor.columns.every(column=>typeof (page.types as Record<string,unknown>)[column]==='string'));
   require(Array.isArray(page.primaryKey)&&page.primaryKey.length>0&&page.primaryKey.length<=16&&new Set(page.primaryKey).size===page.primaryKey.length&&page.primaryKey.every(key=>typeof key==='string'&&descriptor.columns.includes(key)));
   if(snapshotToken===null){snapshotToken=page.snapshotToken;observedAt=page.observedAt;}
   require(page.snapshotToken===snapshotToken&&page.observedAt===observedAt);
   if(types)require(isDeepStrictEqual(types,page.types)&&isDeepStrictEqual(primaryKey,page.primaryKey));
   else{types=Object.freeze({...page.types}) as Record<string,string>;primaryKey=[...page.primaryKey] as string[];}
   require(Array.isArray(page.rows)&&page.rows.length<=pageSize);
   // Metadata for the deferred source is still checked in the same snapshot.
   // Its rows are consumed once by the separate bounded stream reader.
   if(mode==='closingBase'&&descriptor.source==='crest.accounting_period_closes')break;
   for(const row of page.rows){
    require(exact(row,descriptor.columns)&&descriptor.columns.every(column=>row[column]===null||typeof row[column]==='string'&&!row[column].includes('\0')&&Buffer.from(row[column]).toString('utf8')===row[column]));
    require(descriptor.source==='crest.businesses'?row.id===businessId:row.business_id===businessId);
    const key=primaryKey!.map(column=>row[column]);require(key.every(value=>typeof value==='string'));
    const current=key as string[];require(prior===null||compareSourceKeys(prior,current)<0);prior=current;
    bytes+=Buffer.byteLength(JSON.stringify(row));recordCount++;require(bytes<=maximumCaptureBytes&&recordCount<=100000);
    rows.push(Object.freeze({...row}) as Row);
   }
   if(page.nextCursor===null)break;
   require(page.rows.length===pageSize&&Array.isArray(page.nextCursor)&&isDeepStrictEqual(page.nextCursor,prior));cursor=[...page.nextCursor] as string[];
  }
  sources.push(Object.freeze({source:descriptor.source,columns:descriptor.columns,types:types!,primaryKey:Object.freeze(primaryKey!),rows:Object.freeze(rows)}));
 }
 require(snapshotToken!==null&&observedAt!==null);
 const captured=Object.freeze({schemaVersion:1 as const,profile:definition.profile,businessId,snapshotToken,observedAt,sources:Object.freeze(sources),recordCount,completePortableExport:false as const,completeBackup:false as const});
 return captured;
}

const captured=new WeakMap<object,Mode>();
// Operator candidate only. No normal current-business profile/format binding is added.
export async function captureHeldOwnerCandidateSource(mode:Mode,businessId:string,query:Query,check:()=>void){
 const data=await captureData(mode,businessId,query,check);
 const envelope=Object.freeze({forRecoveryTools:()=>data,toJSON(){throw Error('CUSTODY_CANDIDATE_SOURCE_PRIVATE');}});
 captured.set(envelope,mode);return envelope;
}

export function formatHeldOwnerCandidateSource(mode:Mode,envelope:Awaited<ReturnType<typeof captureHeldOwnerCandidateSource>>,appReleaseId:string){
 return formatFiles(mode,envelope,appReleaseId,false);
}
// Only the bounded multi-volume closing writer uses this file-set formatter.
// It preserves the same logical files; their aggregate is not a single volume.
export function formatHeldClosingBaseSourceFiles(envelope:Awaited<ReturnType<typeof captureHeldOwnerCandidateSource>>,appReleaseId:string){
 return formatFiles('closingBase',envelope,appReleaseId,true);
}
function formatFiles(mode:Mode,envelope:Awaited<ReturnType<typeof captureHeldOwnerCandidateSource>>,appReleaseId:string,multipart:boolean){
 const definition=definitions[mode];require(definition);
 require(captured.get(envelope)===mode&&/^[a-f0-9]{40}$/.test(appReleaseId));
 const data=envelope.forRecoveryTools(),files:Record<string,Uint8Array>={},dictionary:Record<string,unknown>={},escapeMap:Record<string,unknown>={};
 const identifier=(value:string)=>{require(/^[a-z_][a-z0-9_]*$/.test(value));return '"'+value+'"';};
 const literal=(value:string|null)=>value===null?'NULL':"'"+value.replaceAll("'","''")+"'";
 const schema=definition.schema,sql=['-- Held Crest business source, neutral text only. No application authorities or private objects.','BEGIN;',"SET LOCAL client_encoding='UTF8';",'SET LOCAL standard_conforming_strings=on;','CREATE SCHEMA '+identifier(schema)+';'];
 let sqlBytes=0;
 for(const source of data.sources){
  const name=source.source.replace('.','_'),encoded=(multipart?formatClosingBaseCsvRows:formatSourceCsvRows)(source.columns,source.rows);files[name+'.csv']=encoded.bytes;escapeMap[name+'.csv']=encoded.escapes;
  dictionary[name+'.csv']={source:source.source,columns:source.columns,types:source.types,primaryKey:source.primaryKey,records:source.rows.length};
  const table=identifier(schema)+'.'+identifier(name);
  sql.push('CREATE TABLE '+table+' ('+source.columns.map(column=>identifier(column)+' text').join(',')+',PRIMARY KEY('+source.primaryKey.map(identifier).join(',')+'));');
  for(let offset=0;offset<source.rows.length;offset+=100){
   const statement='INSERT INTO '+table+' VALUES '+source.rows.slice(offset,offset+100).map(row=>'('+source.columns.map(column=>literal(row[column]!)).join(',')+')').join(',')+';';
   sqlBytes+=Buffer.byteLength(statement);require(sqlBytes<=(multipart?134217728:67108864));sql.push(statement);
  }
 }
 const workbook=(multipart?formatClosingBaseSourceWorkbook:formatDeclaredSourceWorkbook)(data,definition.inventory,{appReleaseId,sourceSchemaVersion:definition.versionLabel});
 files['source_dictionary.json']=Buffer.from(JSON.stringify(dictionary)+'\n');files['source_escape_map.json']=Buffer.from(JSON.stringify(escapeMap)+'\n');
 files['business_records.xlsx']=workbook.bytes;files['workbook_coverage.json']=Buffer.from(JSON.stringify({profile:data.profile,sheets:workbook.sheets,sidecarReferences:workbook.sidecarReferences,completeBackup:false})+'\n');
 sql.push('COMMIT;');files['neutral_reimport.sql']=Buffer.from(sql.join('\n')+'\n');
 const manifest=JSON.stringify({schemaVersion:1,profile:definition.manifestProfile,appReleaseId,businessId:data.businessId,snapshotToken:data.snapshotToken,observedAt:data.observedAt,
  vocabularyVersion:definition.vocabulary,sourceCount:data.sources.length,recordCount:data.recordCount,scope:'All '+definition.inventory.length+' fixed business-scoped source tables/columns, including custody and owner funding. Global/security/provider metadata and private original files are separate components.',
  completePortableExport:false,completeBackup:false,postingIntegrityVerified:false,externalCoverageVerified:false,catalogRegistered:false,
  files:Object.entries(files).map(([name,bytes])=>({name,bytes:bytes.byteLength,sha256:createHash('sha256').update(bytes).digest('hex')}))})+'\n';
 require(Object.values(files).every(file=>file.byteLength>0&&file.byteLength<=(multipart?134217728:67108864)));
 if(!multipart)require(Object.values(files).reduce((sum,file)=>sum+file.byteLength,Buffer.byteLength(manifest))<=67108864);
 return Object.freeze({manifest,files:Object.freeze(files)});
}
