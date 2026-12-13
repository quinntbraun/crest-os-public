// Restricted export role, independent CSV/Excel/neutral decoding, and source proof.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {unzipSync,strFromU8} from 'fflate';
import {captureBusinessTransferRows,compareSourceKeys} from '../../src/security/current-business-source.ts';
import {verifyBusinessTransferSourceIntegrity} from '../../src/bookkeeping/business-transfer-source-integrity.ts';
import {formatCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {readCurrentBusinessCsvSource} from '../../src/security/current-business-csv-source-reader.ts';
import {formatCurrentBusinessWorkbook} from '../../src/security/current-business-source-workbook.ts';
import {formatCurrentBusinessReimport} from '../../src/security/current-business-source-reimport.ts';
import {formatBusinessTransferFinanceSource147} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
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
export async function exerciseBusinessTransfer147Sources({sandbox,target,owner,web,finance,directory}){
 const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');let capture;
 try{
  await assert.rejects(exporter.query('SELECT id FROM crest.business_transfer_legs'),error=>error.code==='42501');
  const sql='SELECT crest_commands.business_source_page_v8($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page',args=[owner.business,'crest.business_transfer_legs',null,null,100];
  await assert.rejects(web.query(sql,args),error=>error.code==='42501');await assert.rejects(finance.query(sql,args),error=>error.code==='42501');
  await assert.rejects(exporter.query(sql,args),error=>error.code==='25001');
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  capture=await captureBusinessTransferRows(owner.business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});
  assert.equal(capture.profile,'crest.current-business-rows.v8');assert.equal(capture.sources.length,192);
  await exporter.query('COMMIT');
 }finally{await exporter.query('ROLLBACK');}
 const proof=verifyBusinessTransferSourceIntegrity(capture);assert.equal(proof.transfers,3);assert.equal(proof.legs,6);assert.equal(proof.retirements,1);assert.equal(proof.remainingTransitCents,'0');
 const csv=formatCurrentBusinessCsv(capture);assert.equal(Object.keys(csv.files).length,194);assert.deepEqual(readCurrentBusinessCsvSource(csv.manifest,csv.files,capture),capture);
 const binding={appReleaseId:'1'.repeat(40),sourceSchemaVersion:147},workbook=formatCurrentBusinessWorkbook(capture,binding),parts=unzipSync(workbook.bytes);assert.equal(workbook.sheets.length,195);assert.equal(workbook.sidecarReferences.length,0);
 for(const[sourceIndex,source]of capture.sources.entries()){
  const actual=sheetRows(strFromU8(parts['xl/worksheets/sheet'+(sourceIndex+4)+'.xml']),source.columns.length);
  assert.deepEqual(actual,[[...source.columns],...source.rows.map(row=>source.columns.map(column=>row[column]))]);
 }
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(formatCurrentBusinessReimport(capture,binding).toString('utf8'));
 for(const source of capture.sources){const name=source.source.replace('.','_'),actual=(await neutral.query('SELECT * FROM crest_portable_source."'+name+'"')).rows;
  actual.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(actual,source.rows);
 }
 const financial=formatBusinessTransferFinanceSource147(capture).forServer(),verified=verifyFinanceSourceExport(financial.manifest,financial.files,capture.businessId);assert.equal(verified.profile,'crest.posted-finance-source.v25');assert.equal(verified.verified,true);
 for(const mutate of [
  value=>{value.sources.find(source=>source.source==='crest.business_transfer_legs').rows.pop();},
  value=>{value.sources.find(source=>source.source==='crest.money_movements').rows[0].signed_cents='1';},
  value=>{const op=value.sources.find(source=>source.source==='crest_private.operations').rows.find(row=>row.command_type==='finance.business_transfer.record');const receipt=JSON.parse(op.result);receipt.remainingTransitCents='1';op.result=JSON.stringify(receipt);},
 ]){const corrupted=structuredClone(capture);mutate(corrupted);assert.throws(()=>formatCurrentBusinessCsv(corrupted));assert.throws(()=>formatCurrentBusinessWorkbook(corrupted,binding));assert.throws(()=>formatCurrentBusinessReimport(corrupted,binding));assert.throws(()=>formatBusinessTransferFinanceSource147(corrupted));}
 const result={profile:capture.profile,businessSources:capture.sources.length,csvFiles:Object.keys(csv.files).length,workbookSheets:workbook.sheets.length,allWorkbookCellsVerified:true,allNeutralRowsVerified:true,independentFinanceProfile:verified.profile,transfers:proof.transfers,legs:proof.legs,corruptionsRefused:3,completeBackup:false};
 await writeFile(directory+'/source-proof.json',JSON.stringify(result,null,2)+'\n');await writeFile(directory+'/business-rows.json',JSON.stringify(capture)+'\n');
 for(const[name,bytes]of Object.entries(csv.files))await writeFile(directory+'/'+name,bytes);
 await writeFile(directory+'/business-source.xlsx',workbook.bytes);await writeFile(directory+'/financial-manifest.json',financial.manifest);
 assert.equal(JSON.parse(await readFile(directory+'/source-proof.json','utf8')).legs,6);
 return result;
}
