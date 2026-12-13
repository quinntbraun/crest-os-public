// Restricted business snapshot plus independent CSV/Excel/neutral reconstruction.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {unzipSync,strFromU8} from 'fflate';
import {captureOpeningTransferRows,compareSourceKeys} from '../../src/security/current-business-source.ts';
import {formatCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {readCurrentBusinessCsvSource} from '../../src/security/current-business-csv-source-reader.ts';
import {formatCurrentBusinessWorkbook,workbookColumn} from '../../src/security/current-business-source-workbook.ts';
import {formatCurrentBusinessReimport} from '../../src/security/current-business-source-reimport.ts';
import {formatOpeningTransferFinanceSource148} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {verifyOpeningTransferSourceIntegrity} from '../../src/bookkeeping/opening-transfer-source-integrity.ts';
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
export async function exerciseOpeningTransfer148Sources({sandbox,target,web,finance,businessId,directory,expected}){
 const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');let capture;
 try{
  await assert.rejects(exporter.query('SELECT id FROM crest.opening_transfer_settlements'),error=>error.code==='42501');
  const sql='SELECT crest_commands.business_source_page_v9($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page',args=[businessId,'crest.opening_transfer_settlements',null,null,100];
  await assert.rejects(web.query(sql,args),error=>error.code==='42501');await assert.rejects(finance.query(sql,args),error=>error.code==='42501');await assert.rejects(exporter.query(sql,args),error=>error.code==='25001');
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');capture=await captureOpeningTransferRows(businessId,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});await exporter.query('COMMIT');
 }finally{await exporter.query('ROLLBACK');}
 assert.equal(capture.profile,'crest.current-business-rows.v9');assert.equal(capture.sources.length,193);
 const proof=verifyOpeningTransferSourceIntegrity(capture);for(const[key,value]of Object.entries(expected))assert.equal(proof[key],value,key);
 const csv=formatCurrentBusinessCsv(capture);assert.equal(Object.keys(csv.files).length,195);assert.deepEqual(readCurrentBusinessCsvSource(csv.manifest,csv.files,capture),capture);
 const binding={appReleaseId:'1'.repeat(40),sourceSchemaVersion:148},workbook=formatCurrentBusinessWorkbook(capture,binding),parts=unzipSync(workbook.bytes);assert.equal(workbook.sheets.length,196);const expectedSidecars=[];
 for(const[sourceIndex,source]of capture.sources.entries()){const actual=sheetRows(strFromU8(parts['xl/worksheets/sheet'+(sourceIndex+4)+'.xml']),source.columns.length),csv=source.source.replace('.','_')+'.csv';const expectedRows=source.rows.map((row,rowIndex)=>source.columns.map((column,columnIndex)=>{const value=row[column];if(value===null||value.length<=32767)return value;expectedSidecars.push({sheet:workbook.sheets[sourceIndex+3],cell:workbookColumn(columnIndex)+(rowIndex+2),csv,csvDataRow:rowIndex+1,column,characters:value.length});return 'Full value in '+csv+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.';}));assert.deepEqual(actual,[[...source.columns],...expectedRows]);}assert.deepEqual(workbook.sidecarReferences,expectedSidecars);
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(formatCurrentBusinessReimport(capture,binding).toString('utf8'));
 for(const source of capture.sources){const actual=(await neutral.query('SELECT * FROM crest_portable_source."'+source.source.replace('.','_')+'"')).rows;actual.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(actual,source.rows);}
 const financial=formatOpeningTransferFinanceSource148(capture).forServer(),verified=verifyFinanceSourceExport(financial.manifest,financial.files,businessId);assert.equal(verified.profile,'crest.posted-finance-source.v26');assert.equal(verified.verified,true);
 const find=(value,name)=>value.sources.find(source=>source.source===name).rows;
 const settlement=value=>find(value,'crest.opening_transfer_settlements')[0];
 const event=value=>find(value,'crest.financial_events').find(row=>row.opening_transfer_settlement_id===settlement(value).id);
 const operation=value=>find(value,'crest_private.operations').find(row=>row.operation_id===settlement(value).operation_id);
 const audit=value=>find(value,'crest_private.audit_events').find(row=>row.operation_id===settlement(value).operation_id);
 const mutations=[
  value=>{settlement(value).gross_cents=String(BigInt(settlement(value).gross_cents)+1n);},
  value=>{find(value,'crest.opening_transfer_settlements').shift();},
  value=>{const rows=find(value,'crest.financial_events');rows.splice(rows.indexOf(event(value)),1);},
  value=>{const rows=find(value,'crest.money_movements'),index=rows.findIndex(row=>row.opening_transfer_settlement_id!==null);assert(index>=0);rows.splice(index,1);},
  value=>{find(value,'crest.journal_lines').find(row=>row.opening_transfer_settlement_id!==null).credit_cents='1';},
  value=>{const op=operation(value),receipt=JSON.parse(op.result);receipt.remainingTransitCents='999';op.result=JSON.stringify(receipt);},
  value=>{operation(value).payload_hash='0'.repeat(64);},
  value=>{audit(value).delta='{}';},
  value=>{event(value).business_transfer_leg_id=settlement(value).id;},
  value=>{settlement(value).expected_remaining_cents='1';},
  value=>{settlement(value).business_id='00000000-0000-4000-8000-000000000000';},
  value=>{const rows=find(value,'crest.external_money_evidence');rows.push({...rows[0],id:'00000000-0000-4000-8000-000000000001'});},
 ];
 if(proof.retirements)mutations.push(value=>{const op=find(value,'crest_private.operations').find(row=>row.command_type==='finance.opening_transfer.retire'),receipt=JSON.parse(op.result);receipt.reviewEpoch='00000000-0000-4000-8000-000000000000';op.result=JSON.stringify(receipt);});
 for(const mutate of mutations){const damaged=structuredClone(capture);mutate(damaged);assert.throws(()=>verifyOpeningTransferSourceIntegrity(damaged));assert.throws(()=>formatCurrentBusinessCsv(damaged));assert.throws(()=>formatCurrentBusinessWorkbook(damaged,binding));assert.throws(()=>formatCurrentBusinessReimport(damaged,binding));assert.throws(()=>formatOpeningTransferFinanceSource148(damaged));}
 const result={...proof,sourceRelations:capture.sources.length,csvFiles:Object.keys(csv.files).length,workbookSheets:workbook.sheets.length,allWorkbookCellsVerified:true,workbookLongValueSidecarsVerified:expectedSidecars.length,allNeutralRowsVerified:true,independentFinanceProfile:verified.profile,corruptionsRefused:mutations.length,restrictedExportSnapshot:true,ownerDownloadDelivery:false};
 await writeFile(directory+'/opening-source-proof.json',JSON.stringify(result,null,2)+'\n');return result;
}
