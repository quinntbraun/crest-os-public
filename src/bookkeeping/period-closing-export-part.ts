import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {customerUuid,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseRetainedPeriodCloseJson} from '../tooling/recovery-json.ts';
import {formatSourceCsvRows} from '../security/current-business-source-csv.ts';
import {formatDeclaredSourceWorkbook} from '../security/current-business-source-workbook.ts';
import {feeSourceSqlRow} from './fee-source-hashes.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {periodClosingSource,periodClosingSourceTypes} from './period-closing-source-columns.ts';
type Source=CurrentBusinessRows['sources'][number];
type Scope=Pick<CurrentBusinessRows,'businessId'|'snapshotToken'|'observedAt'>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_EXPORT_PART_REQUIRED');}
const sha=(bytes:Uint8Array|string)=>createHash('sha256').update(bytes).digest('hex');
// Bounded encoding component for a streamed export. This formats one complete
// supplied row; only the separate source verifier establishes its business links.
// A part is neither a complete business export nor an application backup.
export function formatPeriodClosingSourcePart(scope:Scope,source:Source,ordinal:number,appReleaseId:string){
 const selectedScope=Object.freeze({businessId:scope.businessId,snapshotToken:scope.snapshotToken,observedAt:scope.observedAt});
 require(customerUuid(scope.businessId)&&customerInstant(scope.observedAt)&&/^[a-f0-9]{64}$/.test(scope.snapshotToken)&&/^[a-f0-9]{40}$/.test(appReleaseId)&&Number.isSafeInteger(ordinal)&&ordinal>=1&&ordinal<=100000);
 require(source.source===periodClosingSource.source&&isDeepStrictEqual(source.columns,periodClosingSource.columns)&&isDeepStrictEqual(source.types,periodClosingSourceTypes)&&isDeepStrictEqual(source.primaryKey,['id'])&&source.rows.length===1);
 const row=source.rows[0]!;require(exact(row,source.columns)&&row.business_id===scope.businessId&&Object.values(row).every(value=>typeof value==='string'));
 const scalarColumns=source.columns.filter(key=>source.types[key]!=='jsonb'),scalars={columns:scalarColumns,types:Object.fromEntries(scalarColumns.map(key=>[key,source.types[key]!]))},typed=feeSourceSqlRow(scalars,Object.fromEntries(scalarColumns.map(key=>[key,row[key]!])));
 for(const key of source.columns)if(source.types[key]==='jsonb')typed[key]=parseRetainedPeriodCloseJson(row[key]!);
 const storedContent=postgresJsonb(typed),storedRowBytes=Buffer.byteLength(storedContent);require(storedRowBytes<=12582912);
 const name='crest_accounting_period_closes.csv',csv=formatSourceCsvRows(source.columns,source.rows),part={...selectedScope,recordCount:1,sources:[source]},book=formatDeclaredSourceWorkbook(part,[periodClosingSource],{appReleaseId,sourceSchemaVersion:'unregistered closing evidence part; dictionary v26'});
 const fields=source.columns.map(column=>'"'+column+'" text').join(','),literal=(value:string|null)=>value===null?'NULL':"'"+value.replaceAll("'","''")+"'";
 const sql="-- Neutral text only. Import the base volume before closing parts.\nBEGIN;\nSET LOCAL client_encoding='UTF8';\nSET LOCAL standard_conforming_strings=on;\nCREATE SCHEMA IF NOT EXISTS crest_closing_candidate_source;\nCREATE TABLE IF NOT EXISTS crest_closing_candidate_source.crest_accounting_period_closes ("+fields+',PRIMARY KEY("id"));\nINSERT INTO crest_closing_candidate_source.crest_accounting_period_closes VALUES ('+source.columns.map(key=>literal(row[key]!)).join(',')+');\nCOMMIT;\n';
 const files:Record<string,Uint8Array>={
  [name]:csv.bytes,
  'source_dictionary.json':Buffer.from(JSON.stringify({[name]:{source:source.source,columns:source.columns,types:source.types,primaryKey:source.primaryKey,records:1}})+'\n'),
  'source_escape_map.json':Buffer.from(JSON.stringify({[name]:csv.escapes})+'\n'),
  'business_records.xlsx':book.bytes,
  'workbook_coverage.json':Buffer.from(JSON.stringify({sheets:book.sheets,sidecarReferences:book.sidecarReferences,completeBackup:false})+'\n'),
  'neutral_reimport.sql':Buffer.from(sql)
 };
 const manifest=JSON.stringify({schemaVersion:1,profile:'crest.period-closing-source-part.v1',appReleaseId,...selectedScope,ordinal,closingId:row.id,source:source.source,recordCount:1,storedRowBytes,storedRowSha256:sha(storedContent),exportedRowSha256:sha(postgresJsonb(row)),sourceIntegrityVerified:false,completePortableExport:false,completeBackup:false,files:Object.entries(files).map(([name,bytes])=>({name,bytes:bytes.byteLength,sha256:sha(bytes)}))})+'\n';
 const bytes=Object.values(files).reduce((total,file)=>total+file.byteLength,Buffer.byteLength(manifest));require(bytes<=67108864);
 return Object.freeze({name:'period-close-'+String(ordinal).padStart(8,'0'),manifest,files:Object.freeze(files),bytes});
}
