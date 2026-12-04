import {ownerWorkspace167BusinessSourceInventory} from '../bookkeeping/owner-workspace167-source-columns.ts';
import {verifyOwnerWorkspace167Source} from '../bookkeeping/owner-workspace167-source.ts';
import {ownerCustodyIntervalReviewBusinessSourceInventory} from '../bookkeeping/owner-custody-interval-review-source-columns.ts';
import {verifyCustodyIntervalReviewCandidateSource} from '../bookkeeping/owner-custody-interval-review-source.ts';
import {ownerExternalAliasBusinessSourceInventory} from '../bookkeeping/owner-external-alias-source-columns.ts';
import {verifyOwnerExternalAliasSource} from '../bookkeeping/owner-external-alias-source.ts';
import {ownerMixedFeeBusinessSourceInventory} from '../bookkeeping/owner-mixed-fee-source-columns.ts';
import {verifyOwnerMixedFeeSource} from '../bookkeeping/owner-mixed-fee-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from '../bookkeeping/owner-external-match-correction-integrity.ts';
import {ownerOpeningBusinessSourceInventory} from '../bookkeeping/owner-opening-source-columns.ts';
import {verifyOwnerOpeningRecoveryConsistency} from '../bookkeeping/owner-opening-recovery-consistency.ts';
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
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {currentBusinessInventoryForProfile} from './current-business-source-inventory.ts';
import type {CurrentBusinessRows} from './current-business-source.ts';

type Escape=Readonly<{row:number;column:string}>;
const quote=(value:string)=>'"'+value.replaceAll('"','""')+'"';
const formula=(value:string)=>value.startsWith("'")||['=','+','-','@'].includes(value.trimStart()[0]??'');
function require(value:unknown):asserts value{if(!value)throw Error('CURRENT_BUSINESS_CSV_REVIEW_REQUIRED');}
const sha=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex');
export const currentSourceCsvScalarFormat='Exact PostgreSQL text; UTC ISO instants; quoted \\N null; escaped paired backslashes; remove only escape-map marked apostrophes before unescaping.';

// Independent decoder for this versioned all-text profile. Row ordinals avoid
// inventing a UUID id for a source with a composite or non-UUID primary key.
export function readCurrentBusinessCsv(csv:string,columns:readonly string[],escapes:readonly Escape[]){
 return readBoundedSourceCsv(csv,columns,escapes,33554432);
}
// Only the multipart closing-base path uses the existing128MiB logical-file
// budget. Ordinary readers keep their original32MiB limit and exact encoding.
export function readClosingBaseCsv(csv:string,columns:readonly string[],escapes:readonly Escape[]){return readBoundedSourceCsv(csv,columns,escapes,134217728);}
function readBoundedSourceCsv(csv:string,columns:readonly string[],escapes:readonly Escape[],maximumBytes:number){
 require(Buffer.byteLength(csv)<=maximumBytes&&Buffer.from(csv).toString('utf8')===csv&&!csv.includes('\0')&&columns.length>0&&columns.length<=100&&new Set(columns).size===columns.length);
 const flags=new Set<string>();for(const flag of escapes){require(Object.keys(flag).sort().join(',')==='column,row'&&Number.isSafeInteger(flag.row)&&flag.row>=1&&columns.includes(flag.column));const key=flag.row+':'+flag.column;require(!flags.has(key));flags.add(key);}
 const matrix:string[][]=[];let at=0;
 while(at<csv.length){
  const cells:string[]=[];
  for(;;){
   require(csv[at++]==='"');const parts:string[]=[];let closed=false;
   while(at<csv.length){const end=csv.indexOf('"',at);require(end>=at);parts.push(csv.slice(at,end));at=end+1;if(csv[at]==='"'){parts.push('"');at++;continue;}closed=true;break;}
   require(closed);cells.push(parts.join(''));require(cells.length<=columns.length);
   if(csv[at]===','){at++;continue;}require(csv[at++]==='\r'&&csv[at++]==='\n');break;
  }
  require(cells.length===columns.length&&matrix.length<=100000);matrix.push(cells);
 }
 require(matrix.length>0&&isDeepStrictEqual(matrix.shift(),columns));const used=new Set<string>();
 const rows=matrix.map((cells,index)=>Object.fromEntries(columns.map((column,columnIndex)=>{
  let value=cells[columnIndex]!;const key=(index+1)+':'+column,flag=flags.has(key);
  if(value==='\\N'){require(!flag);return [column,null];}
  if(flag){require(value.startsWith("'"));value=value.slice(1);used.add(key);}
  const decoded=value.replaceAll('\\\\','\\');require(decoded.replaceAll('\\','\\\\')===value);
  require(flag===formula(decoded));return [column,decoded];
 })));
 require(used.size===flags.size);return rows;
}

// Shared exact-cell encoder. Source-set admission and semantic proof stay with callers.
export function formatSourceCsvRows(columns:readonly string[],rows:readonly Readonly<Record<string,string|null>>[]){
 return formatBoundedSourceCsvRows(columns,rows,readCurrentBusinessCsv);
}
export function formatClosingBaseCsvRows(columns:readonly string[],rows:readonly Readonly<Record<string,string|null>>[]){return formatBoundedSourceCsvRows(columns,rows,readClosingBaseCsv);}
function formatBoundedSourceCsvRows(columns:readonly string[],rows:readonly Readonly<Record<string,string|null>>[],read:typeof readCurrentBusinessCsv){
 const escapes:Escape[]=[],lines=[columns.map(quote).join(',')];
 for(const [rowIndex,row]of rows.entries())lines.push(columns.map(column=>{
  const original=row[column];require(original===null||typeof original==='string');if(original===null)return quote('\\N');
  let cell=original.replaceAll('\\','\\\\');if(formula(cell)){cell="'"+cell;escapes.push({row:rowIndex+1,column});}return quote(cell);
 }).join(','));
 const csv=lines.join('\r\n')+'\r\n';require(isDeepStrictEqual(read(csv,columns,escapes),rows));
 return Object.freeze({bytes:Buffer.from(csv),escapes:Object.freeze(escapes)});
}
export function formatCurrentBusinessCsv(capture:CurrentBusinessRows){
 const inventory=capture.profile==='crest.current-business-rows.v25'?ownerWorkspace167BusinessSourceInventory:capture.profile==='crest.current-business-rows.v21'?ownerCustodyIntervalReviewBusinessSourceInventory:capture.profile==='crest.current-business-rows.v20'?ownerExternalAliasBusinessSourceInventory:capture.profile==='crest.current-business-rows.v19'?ownerMixedFeeBusinessSourceInventory:capture.profile==='crest.current-business-rows.v18'?ownerExternalMatchBusinessSourceInventory:capture.profile==='crest.current-business-rows.v17'?ownerExternalMatchBusinessSourceInventory:capture.profile==='crest.current-business-rows.v16'?ownerExternalEvidenceBusinessSourceInventory:capture.profile==='crest.current-business-rows.v15'?ownerActualReturnBusinessSourceInventory:capture.profile==='crest.current-business-rows.v14'?ownerOpeningBusinessSourceInventory:currentBusinessInventoryForProfile(capture.profile);require(inventory);
 require(capture.schemaVersion===1&&(capture.profile==='crest.current-business-rows.v25'||capture.profile==='crest.current-business-rows.v21'||capture.profile==='crest.current-business-rows.v20'||capture.profile==='crest.current-business-rows.v19'||capture.profile==='crest.current-business-rows.v18'||capture.profile==='crest.current-business-rows.v17'||capture.profile==='crest.current-business-rows.v16'||capture.profile==='crest.current-business-rows.v15'||capture.profile==='crest.current-business-rows.v14'||capture.profile==='crest.current-business-rows.v1'||capture.profile==='crest.current-business-rows.v2'||capture.profile==='crest.current-business-rows.v3'||capture.profile==='crest.current-business-rows.v4'||capture.profile==='crest.current-business-rows.v5'||capture.profile==='crest.current-business-rows.v6'||capture.profile==='crest.current-business-rows.v7'||capture.profile==='crest.current-business-rows.v10'||(capture.profile==='crest.current-business-rows.v8'||capture.profile==='crest.current-business-rows.v9'))&&capture.completePortableExport===false&&capture.completeBackup===false&&capture.sources.length===inventory.length);
 if(capture.profile==='crest.current-business-rows.v25')verifyOwnerWorkspace167Source(capture);if(capture.profile==='crest.current-business-rows.v21')verifyCustodyIntervalReviewCandidateSource(capture);if(capture.profile==='crest.current-business-rows.v20')verifyOwnerExternalAliasSource(capture);if(capture.profile==='crest.current-business-rows.v19')verifyOwnerMixedFeeSource(capture);if(capture.profile==='crest.current-business-rows.v18')verifyOwnerExternalMatchCorrectionIntegrity(capture);if(capture.profile==='crest.current-business-rows.v17')verifyOwnerExternalMatchRecoveryConsistency(capture);if(capture.profile==='crest.current-business-rows.v16')verifyOwnerExternalEvidenceRecoveryConsistency(capture);if(capture.profile==='crest.current-business-rows.v15')verifyOwnerActualReturnRecoveryConsistency(capture);if(capture.profile==='crest.current-business-rows.v14')verifyOwnerOpeningRecoveryConsistency(capture);if(capture.profile==='crest.current-business-rows.v10')verifyFeeSourceIntegrity(capture);if(capture.profile==='crest.current-business-rows.v7')verifyPeriodCloseSourceIntegrity(capture);if((capture.profile==='crest.current-business-rows.v8'||capture.profile==='crest.current-business-rows.v9'))verifyBusinessTransferSourceIntegrity(capture);
 const files:Record<string,Uint8Array>={},dictionary:Record<string,unknown>={},escapeMap:Record<string,readonly Escape[]>={};let total=0,recordCount=0;
 for(const [index,source]of capture.sources.entries()){
  const expected=inventory[index]!;require(source.source===expected.source&&isDeepStrictEqual(source.columns,expected.columns));
  const name=source.source.replace('.','_')+'.csv',{bytes,escapes}=formatSourceCsvRows(source.columns,source.rows);
  files[name]=bytes;total+=files[name].byteLength;recordCount+=source.rows.length;require(total<=67108864);
  dictionary[name]={source:source.source,columns:source.columns,types:source.types,primaryKey:source.primaryKey,records:source.rows.length};escapeMap[name]=escapes;
 }
 require(recordCount===capture.recordCount);
 // Stable open-format names; no source table or cell can select a path.
 files['current_business_dictionary.json']=Buffer.from(JSON.stringify(dictionary)+'\n');
 files['current_business_escape_map.json']=Buffer.from(JSON.stringify(escapeMap)+'\n');
 const manifest=JSON.stringify({schemaVersion:1,profile:'crest.current-business-csv.v1',businessId:capture.businessId,snapshotToken:capture.snapshotToken,observedAt:capture.observedAt,recordCount,
  scope:'All fixed business-scoped required columns. Actor/global/security metadata and private original bytes require their separate components.',
  scalarFormat:currentSourceCsvScalarFormat,
  completePortableExport:false,completeBackup:false,files:Object.entries(files).map(([name,bytes])=>({name,bytes:bytes.byteLength,sha256:sha(bytes)}))})+'\n';
 require(Object.values(files).reduce((sum,file)=>sum+file.byteLength,Buffer.byteLength(manifest))<=67108864);
 return Object.freeze({manifest,files:Object.freeze(files)});
}
