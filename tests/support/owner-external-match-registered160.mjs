import {formatCurrentBusinessPortableSource} from '../../src/security/current-business-portable-source.ts';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {zipSync,unzipSync,strFromU8} from 'fflate';
import {captureOwnerExternalMatchBusinessRows160,compareSourceKeys} from '../../src/security/current-business-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {formatCurrentBusinessWorkbook} from '../../src/security/current-business-source-workbook.ts';
import {formatOwnerExternalMatchFinanceSource160} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {formatOwnerExternalMatchFinanceWorkbook160} from '../../src/bookkeeping/owner-money-finance-workbook.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from '../../src/bookkeeping/owner-external-match-correction-integrity.ts';
import {exerciseExternalMatchInstance160} from './owner-external-match-instance160.mjs';
import {sheetRows} from './owner-custody-source-candidate.mjs';

export async function exerciseRegisteredExternalMatch160({sandbox,target,admin,business,directory,expectedCapture}){
 const reader=await sandbox.connect(target);let capture;
 try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');capture=await captureOwnerExternalMatchBusinessRows160(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});}finally{await reader.query('ROLLBACK');await reader.end();}
 assert.equal(capture.profile,'crest.current-business-rows.v18');assert.deepEqual(capture.sources,expectedCapture.sources);assert.equal(capture.sources.length,214);
 const proof=verifyOwnerExternalMatchCorrectionIntegrity(capture),binding={appReleaseId:'a'.repeat(40),sourceSchemaVersion:160};
 const csv=formatCurrentBusinessPortableSource(capture,binding),workbook=formatCurrentBusinessWorkbook(capture,binding),parts=unzipSync(workbook.bytes);
 const escapes=JSON.parse(Buffer.from(csv.files['current_business_escape_map.json']).toString());
 assert.equal(workbook.sheets.length,217);
 for(const[index,source]of capture.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(csv.files[file]).toString(),source.columns,escapes[file]),source.rows,file);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));
  assert.deepEqual(sheetRows(strFromU8(parts['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],file);
 }
 const finance=formatOwnerExternalMatchFinanceSource160(capture).forServer(),manifest=JSON.parse(finance.manifest);assert.equal(manifest.schemaVersion,32);assert.equal(manifest.sourceSchemaVersion,160);
 const verified=verifyFinanceSourceExport(finance.manifest,finance.files,business);assert.equal(verified.profile,'crest.posted-finance-source.v32');
 const companion=formatOwnerExternalMatchFinanceWorkbook160(finance.manifest,finance.files,business,binding.appReleaseId),companionParts=unzipSync(companion.bytes);assert.deepEqual(companion.sheets,workbook.sheets);
 // Finance manifests use +00:00 while the page capture uses Z. The Read Me
 // retains its package's timestamp spelling; every source cell must be exact.
 assert.equal(Date.parse(manifest.observedAt),Date.parse(capture.observedAt));
 for(let index=1;index<workbook.sheets.length;index++){const name='xl/worksheets/sheet'+(index+1)+'.xml';assert.equal(strFromU8(companionParts[name]),strFromU8(parts[name]),name);}
 const neutral=await sandbox.connect(await sandbox.database());try{await neutral.query(Buffer.from(csv.files['business_records_reimport.txt']).toString());for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_portable_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}}finally{await neutral.end();}
 const instance=await exerciseExternalMatchInstance160({sandbox,admin,target,business,directory});
 await writeFile(directory+'/normal-finance32.zip',zipSync(Object.fromEntries([...finance.files.map(file=>[file.name,Buffer.from(file.content)]),['manifest.json',Buffer.from(finance.manifest)],['business_records.xlsx',workbook.bytes]])));
 return {registered160:true,normalBusinessSources:214,normalInstanceSources:instance.capture.sources.length,csvAndWorkbookRowsExact:true,workbookSheets:217,normalFinance32Verified:true,neutralReimportExact:true,defaultCorrectionAwareRecovery:true,proof,productionActivation:false};
}
