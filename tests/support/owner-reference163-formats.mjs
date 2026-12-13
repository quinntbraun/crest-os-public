import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {unzipSync,strFromU8} from 'fflate';
import {formatOwnerReferenceFinanceSource163,formatFeeOriginalFinanceSource162,formatCustodyFeeReportFinanceSource164} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {formatOwnerReferenceFinanceWorkbook163,formatFeeOriginalFinanceWorkbook162,formatCustodyFeeReportFinanceWorkbook164} from '../../src/bookkeeping/owner-money-finance-workbook.ts';
import {formatCurrentBusinessPortableSource} from '../../src/security/current-business-portable-source.ts';
import {formatCurrentBusinessWorkbook} from '../../src/security/current-business-source-workbook.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
export async function exerciseOwnerReferenceFormats163(capture,{directory,connectNeutral,downloadHttp,sourceSchemaVersion=163}){
 assert([163,164].includes(sourceSchemaVersion));const binding={appReleaseId:'a'.repeat(40),sourceSchemaVersion},portable=formatCurrentBusinessPortableSource(capture,binding),book=formatCurrentBusinessWorkbook(capture,binding),workbook=unzipSync(book.bytes),escapes=JSON.parse(strFromU8(portable.files['current_business_escape_map.json']));assert.equal(capture.sources.length,215);assert.equal(book.sheets.length,218);
 for(const[index,source]of capture.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(strFromU8(portable.files[file]),source.columns,escapes[file]),source.rows);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected]);
 }
 const neutral=await connectNeutral();try{await neutral.query(strFromU8(portable.files['business_records_reimport.txt']));for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_portable_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows);}}finally{await neutral.end();}
 const finance=(sourceSchemaVersion===164?formatCustodyFeeReportFinanceSource164:formatOwnerReferenceFinanceSource163)(capture).forServer(),manifest=JSON.parse(finance.manifest);assert.equal(manifest.schemaVersion,34);assert.equal(manifest.sourceSchemaVersion,sourceSchemaVersion);assert.equal(verifyFinanceSourceExport(finance.manifest,finance.files,capture.businessId).profile,'crest.posted-finance-source.v34');assert.equal((sourceSchemaVersion===164?formatCustodyFeeReportFinanceWorkbook164:formatOwnerReferenceFinanceWorkbook163)(finance.manifest,finance.files,capture.businessId,binding.appReleaseId).sheets.length,218);
 assert.throws(()=>formatFeeOriginalFinanceSource162(capture));assert.throws(()=>formatFeeOriginalFinanceWorkbook162(finance.manifest,finance.files,capture.businessId,binding.appReleaseId));assert.throws(()=>formatCurrentBusinessWorkbook(capture,{...binding,sourceSchemaVersion:162}));
 let actualHttpDownloadVerified=false,archiveSha256=null;
 if(downloadHttp){const bytes=await downloadHttp(),files=unzipSync(bytes),httpManifest=strFromU8(files['manifest.json']),delivery=JSON.parse(strFromU8(files['export_delivery.json']));assert.equal(delivery.sourceSchemaVersion,sourceSchemaVersion);assert.equal(delivery.profile,'crest.posted-finance-source.v34');assert(files['business_records.xlsx']);assert.equal(delivery.manifestSha256,createHash('sha256').update(httpManifest).digest('hex'));const parts=JSON.parse(httpManifest).files.map(row=>({name:row.name,content:strFromU8(files[row.name])}));assert.equal(verifyFinanceSourceExport(httpManifest,parts,capture.businessId).profile,'crest.posted-finance-source.v34');archiveSha256=createHash('sha256').update(bytes).digest('hex');await writeFile(directory+'/registered-finance34.zip',bytes);actualHttpDownloadVerified=true;}
 const proof={sourceSchemaVersion,businessSources:215,workbookSheets:218,allCsvWorkbookAndNeutralReimportRowsExact:true,normalFinance34Verified:true,older162SourceAndWorkbookBindingsRefused:true,actualHttpDownloadVerified,archiveSha256,fullApplicationRecoveryVerified:false,productionActivation:false};await writeFile(directory+'/registered-reference'+sourceSchemaVersion+'-format-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
}
