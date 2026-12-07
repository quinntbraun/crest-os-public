import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {zipSync,unzipSync,strFromU8} from 'fflate';
import {formatCurrentBusinessPortableSource} from '../../src/security/current-business-portable-source.ts';
import {formatCurrentBusinessWorkbook} from '../../src/security/current-business-source-workbook.ts';
import {formatFeeOriginalFinanceSource162,formatOwnerFeeFinanceSource161,formatOwnerExternalMatchFinanceSource160} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {formatFeeOriginalFinanceWorkbook162,formatOwnerFeeFinanceWorkbook161} from '../../src/bookkeeping/owner-money-finance-workbook.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
import {captureMixedFeeRecovery161} from './owner-mixed-fee-recovery161.mjs';
import {command} from './invoice-outstanding-fixture.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function exerciseRegisteredOwnerFeeFormats161({sandbox,target,admin,business,owner,epoch,capture,directory,downloadRegisteredFinance161,sourceSchemaVersion=161,expectedMixedFees=1,expectedRetirements=1}){
 assert.equal(capture.profile,'crest.current-business-rows.v19');assert([161,162].includes(sourceSchemaVersion));const binding={appReleaseId:'a'.repeat(40),sourceSchemaVersion};
 const portable=formatCurrentBusinessPortableSource(capture,binding),book=formatCurrentBusinessWorkbook(capture,binding),workbook=unzipSync(book.bytes),escapes=JSON.parse(Buffer.from(portable.files['current_business_escape_map.json']).toString());assert.equal(book.sheets.length,217);
 for(const[index,source]of capture.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(portable.files[file]).toString(),source.columns,escapes[file]),source.rows);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected]);
 }
 const neutral=await sandbox.connect(await sandbox.database());try{await neutral.query(Buffer.from(portable.files['business_records_reimport.txt']).toString());for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_portable_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows);}}finally{await neutral.end();}
 const finance=(sourceSchemaVersion===162?formatFeeOriginalFinanceSource162:formatOwnerFeeFinanceSource161)(capture).forServer(),manifest=JSON.parse(finance.manifest);assert.equal(manifest.schemaVersion,33);assert.equal(verifyFinanceSourceExport(finance.manifest,finance.files,business).profile,'crest.posted-finance-source.v33');assert.equal((sourceSchemaVersion===162?formatFeeOriginalFinanceWorkbook162:formatOwnerFeeFinanceWorkbook161)(finance.manifest,finance.files,business,binding.appReleaseId).sheets.length,217);assert.throws(()=>formatOwnerExternalMatchFinanceSource160(capture));
 const archive=zipSync(Object.fromEntries([...finance.files.map(file=>[file.name,Buffer.from(file.content)]),['manifest.json',Buffer.from(finance.manifest)]])),web=await sandbox.connect(target);await web.query('SET ROLE crest_web');
 const args=[...owner.auth(),epoch,sourceSchemaVersion,binding.appReleaseId,manifest.observedAt,sha(finance.manifest),sha(archive),archive.byteLength];
 await web.query('BEGIN');try{await assert.rejects(command(web,'record_posted_finance_export_access_v'+sourceSchemaVersion,[...args.slice(0,9),sourceSchemaVersion-1,...args.slice(10)]),error=>error.code==='22023');}finally{await web.query('ROLLBACK');}
 await web.query('BEGIN');let handoff;try{handoff=await command(web,'record_posted_finance_export_access_v'+sourceSchemaVersion,args);await web.query('COMMIT');}catch(error){await web.query('ROLLBACK');throw error;}
 assert.equal(handoff.state,'authorized_handoff');assert.equal(handoff.scope.profile,'crest.posted-finance-source.v33');assert.equal(handoff.scope.sourceSchemaVersion,sourceSchemaVersion);assert.equal(handoff.scope.archiveSha256,sha(archive));
 const controls=await captureMixedFeeRecovery161({admin,target,business,sandbox,sourceSchemaVersion,expectedMixedFees,expectedRetirements});assert.equal(controls.registeredDefaultFinancialControls,true);
 const httpArchive=await downloadRegisteredFinance161(sourceSchemaVersion),httpFiles=unzipSync(httpArchive),httpManifest=strFromU8(httpFiles['manifest.json']),httpDelivery=JSON.parse(strFromU8(httpFiles['export_delivery.json']));assert.equal(httpDelivery.sourceSchemaVersion,sourceSchemaVersion);assert.equal(httpDelivery.profile,'crest.posted-finance-source.v33');assert.equal(httpDelivery.manifestSha256,sha(httpManifest));assert(httpFiles['business_records.xlsx']);const sourceFiles=JSON.parse(httpManifest).files.map(file=>({name:file.name,content:strFromU8(httpFiles[file.name])}));assert.equal(verifyFinanceSourceExport(httpManifest,sourceFiles,business).profile,'crest.posted-finance-source.v33');await writeFile(directory+'/http-finance33.zip',httpArchive);
 await writeFile(directory+'/registered-controls.json',JSON.stringify(controls,null,2)+'\n');await writeFile(directory+'/normal-finance33.zip',archive);
 return {sourceSchemaVersion,registered161:sourceSchemaVersion===161,registered162:sourceSchemaVersion===162,normalBusinessSources:214,workbookSheets:217,allCsvWorkbookAndNeutralReimportRowsExact:true,normalFinance33Verified:true,finance33SqlHandoffAndWrongVersionRefusal:true,registeredDefaultFinancialAndTypedFkControls:true,routines:controls.routines,schema:controls.schema,registeredInstanceProof:controls.registeredInstanceProof,normalOperatorCompositionPending:true,genuineFinance33HttpDownloadPending:false,genuineMfaFinance33HttpDownloadVerified:true,productionActivation:false};
}
