import {createHash} from 'node:crypto';
import {formatFeeFinanceSource150} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {captureFeeBusinessRows150,compareSourceKeys} from '../../src/security/current-business-source.ts';
import {formatCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {readCurrentBusinessCsvSource} from '../../src/security/current-business-csv-source-reader.ts';
import {formatCurrentBusinessWorkbook,workbookColumn} from '../../src/security/current-business-source-workbook.ts';
import {formatCurrentBusinessReimport} from '../../src/security/current-business-source-reimport.ts';
const decode=value=>value.replace(/&(?:amp|lt|gt|quot|#13);/g,token=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#13;':'\r'}[token])).replace(/_x([0-9a-f]{4})_/gi,(_match,hex)=>String.fromCharCode(parseInt(hex,16)));
function sheetRows(xml,width){
 assert(!/<f(?: |>)/.test(xml));const matrix=[];
 for(const match of xml.matchAll(/<row\b[^>]*\br="([0-9]+)"[^>]*>([\s\S]*?)<\/row>/g)){
  const index=Number(match[1])-1;assert.equal(index,matrix.length);const row=Array(width).fill(null),seen=new Set();
  for(const cell of match[2].matchAll(/<c\b([^>]*)><is><t\b[^>]*>([\s\S]*?)<\/t><\/is><\/c>/g)){
   assert(cell[1].includes('t="inlineStr"'));const ref=/\br="([A-Z]+)([0-9]+)"/.exec(cell[1]);assert(ref);assert.equal(Number(ref[2]),index+1);let column=0;for(const letter of ref[1])column=column*26+letter.charCodeAt(0)-64;column--;assert(column>=0&&column<width&&!seen.has(column));seen.add(column);row[column]=decode(cell[2]);
  }matrix.push(row);
 }return matrix;
}
export async function exerciseFee150Portable({sandbox,exporter,business,raw}){
 // Caller holds the original bounded read-only snapshot. This uses the real
 // application capture and composed integrity gate, not a relabelled v9 export.
 const capture=await captureFeeBusinessRows150(business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});
 assert.equal(capture.profile,'crest.current-business-rows.v10');assert.equal(capture.sources.length,196);assert.deepEqual(capture.sources,raw.sources);
 const csv=formatCurrentBusinessCsv(capture);assert.equal(Object.keys(csv.files).length,198);assert.deepEqual(readCurrentBusinessCsvSource(csv.manifest,csv.files,capture),capture);
 const binding={appReleaseId:'1'.repeat(40),sourceSchemaVersion:150},workbook=formatCurrentBusinessWorkbook(capture,binding),parts=unzipSync(workbook.bytes);assert.equal(workbook.sheets.length,199);const sidecars=[];
 for(const [i,source]of capture.sources.entries()){
  const actual=sheetRows(strFromU8(parts['xl/worksheets/sheet'+(i+4)+'.xml']),source.columns.length),csv=source.source.replace('.','_')+'.csv';
  const expected=source.rows.map((row,rowIndex)=>source.columns.map((column,columnIndex)=>{const value=row[column];if(value===null||value.length<=32767)return value;sidecars.push({sheet:workbook.sheets[i+3],cell:workbookColumn(columnIndex)+(rowIndex+2),csv,csvDataRow:rowIndex+1,column,characters:value.length});return 'Full value in '+csv+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.';}));
  assert.deepEqual(actual,[[...source.columns],...expected]);
 }assert.deepEqual(workbook.sidecarReferences,sidecars);
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(formatCurrentBusinessReimport(capture,binding).toString('utf8'));
 for(const source of capture.sources){const actual=(await neutral.query('SELECT * FROM crest_portable_source."'+source.source.replace('.','_')+'"')).rows;actual.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(actual,source.rows);}
 const financeEnvelope=formatFeeFinanceSource150(capture),finance=financeEnvelope.forServer(),verified=verifyFinanceSourceExport(finance.manifest,finance.files,business);assert.equal(verified.profile,'crest.posted-finance-source.v27');assert.equal(verified.verified,true);assert.equal(verified.files,199);assert.equal(verified.sourceRows,capture.recordCount);assert.equal(verified.debitCents,verified.creditCents);assert.throws(()=>JSON.stringify(financeEnvelope),{message:'FINANCE_SOURCE_EXPORT_PRIVATE'});
 const manifest=JSON.parse(finance.manifest);assert.equal(manifest.sourceSchemaVersion,150);assert.equal(manifest.schemaVersion,27);
 for(const wrong of [{...manifest,sourceSchemaVersion:149},{...manifest,sourceSchemaVersion:151},{...manifest,schemaVersion:28,scope:'crest.posted-finance-source.v28'},{...manifest,completeBackup:true}])assert.throws(()=>verifyFinanceSourceExport(JSON.stringify(wrong),finance.files,business));
 const missing=finance.files.filter(file=>file.name!=='crest_fee_components.csv');assert.throws(()=>verifyFinanceSourceExport(finance.manifest,missing,business),{message:'OPENING_POSTED_FINANCE_SOURCE_REVIEW_REQUIRED'});
 const altered=structuredClone(capture),operation=altered.sources.find(source=>source.source==='crest_private.operations').rows.find(row=>row.command_type==='finance.money_account_fee.record');assert(operation);operation.payload_hash='0'.repeat(64);
 for(const format of [()=>formatCurrentBusinessCsv(altered),()=>formatCurrentBusinessWorkbook(altered,binding),()=>formatCurrentBusinessReimport(altered,binding)])assert.throws(format,{message:'FEE_LEDGER_SOURCE_INTEGRITY_REQUIRED'});
 assert.throws(()=>formatCurrentBusinessWorkbook(capture,{...binding,sourceSchemaVersion:149}),{message:'CURRENT_BUSINESS_WORKBOOK_REVIEW_REQUIRED'});
 const originals=finance.files.find(file=>file.name==='crest_private_operations.csv');assert(originals);const originalHash=capture.sources.find(source=>source.source==='crest_private.operations').rows.find(row=>row.command_type==='finance.money_account_fee.record').payload_hash;assert.equal(originals.content.split(originalHash).length,2);
 const alteredFiles=finance.files.map(file=>file===originals?{...file,content:file.content.split(originalHash).join('0'.repeat(64))}:file),metadata=structuredClone(manifest);
 for(const file of alteredFiles){const entry=metadata.files.find(item=>item.name===file.name);entry.bytes=Buffer.byteLength(file.content);entry.sha256=createHash('sha256').update(file.content).digest('hex');}
 assert.throws(()=>verifyFinanceSourceExport(JSON.stringify(metadata),alteredFiles,business),{message:'FEE_LEDGER_SOURCE_INTEGRITY_REQUIRED'});
 return{sources:capture.sources.length,records:capture.recordCount,csvFiles:Object.keys(csv.files).length,workbookSheets:workbook.sheets.length,financeProfile:verified.profile,financeFiles:verified.files,balancedJournalEntries:verified.balancedJournalEntries,debitCents:verified.debitCents,creditCents:verified.creditCents,financeRehashedAlteredOriginalRefused:true,financeMissingFeeSourceRefused:true,financeWrongAndFutureBindingsRefused:true};
}
