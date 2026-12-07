import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {zipSync,unzipSync,strFromU8} from 'fflate';
import {captureOwnerActualReturnBusinessRows157} from '../../src/security/current-business-source.ts';
import {formatCurrentBusinessPortableSource} from '../../src/security/current-business-portable-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {formatOwnerActualReturnFinanceSource157,formatOwnerMoneyFinanceSource156} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {formatOwnerActualReturnFinanceWorkbook157,formatOwnerMoneyFinanceWorkbook156} from '../../src/bookkeeping/owner-money-finance-workbook.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
const digest=value=>createHash('sha256').update(value).digest('hex');

export function verifyOwnerActualReturnNormalFormats(capture,appReleaseId){
 assert.equal(capture.profile,'crest.current-business-rows.v15');
 const finance=formatOwnerActualReturnFinanceSource157(capture).forServer(),manifest=JSON.parse(finance.manifest);
 assert.equal(manifest.schemaVersion,29);assert.equal(manifest.sourceSchemaVersion,157);assert.equal(manifest.scope,'crest.posted-finance-source.v29');
 const proof=verifyFinanceSourceExport(finance.manifest,finance.files,capture.businessId);assert.equal(proof.profile,manifest.scope);assert.equal(proof.completeBackup,false);
 const portable=formatCurrentBusinessPortableSource(capture,{appReleaseId,sourceSchemaVersion:157}),workbook=formatOwnerActualReturnFinanceWorkbook157(finance.manifest,finance.files,capture.businessId,appReleaseId),sheets=unzipSync(workbook.bytes),escapes=JSON.parse(Buffer.from(portable.files['current_business_escape_map.json']).toString());
 assert.equal(workbook.sheets.length,214);assert.equal(JSON.parse(portable.manifest).sourceSchemaVersion,157);
 for(const [index,source]of capture.sources.entries()){
  const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(portable.files[name]).toString(),source.columns,escapes[name]),source.rows,name);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>{const value=row[column];return value===null||value.length<=32767?value:'Full value in '+name+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.';}));
  assert.deepEqual(sheetRows(strFromU8(sheets['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],name);
 }
 assert.throws(()=>formatOwnerMoneyFinanceSource156(capture));assert.throws(()=>formatOwnerMoneyFinanceWorkbook156(finance.manifest,finance.files,capture.businessId,appReleaseId));
 for(const change of [{schemaVersion:28,scope:'crest.posted-finance-source.v28'},{sourceSchemaVersion:156},{scope:'crest.posted-finance-source.v28'}])assert.throws(()=>verifyFinanceSourceExport(JSON.stringify({...manifest,...change}),finance.files,capture.businessId));
 const corrupt=finance.files.map(file=>({...file})),source=corrupt.find(file=>file.name==='crest_owner_actual_capital_returns.csv');source.content+='corrupted';
 assert.throws(()=>verifyFinanceSourceExport(finance.manifest,corrupt,capture.businessId));
 const archive=zipSync(Object.fromEntries([...finance.files,{name:'manifest.json',content:finance.manifest},{name:'business_records.xlsx',content:workbook.bytes}].map(file=>[file.name,typeof file.content==='string'?Buffer.from(file.content):file.content])));
 return {finance,portable,workbook,archive,proof};
}

export async function exerciseOwnerActualReturnNormalFormats({sandbox,target,business,owner,web,heldCapture,appReleaseId,directory}){
 const reader=await sandbox.connect(target);await reader.query('SET ROLE crest_export');
 await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');let capture;
 try{capture=await captureOwnerActualReturnBusinessRows157(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});}finally{await reader.query('ROLLBACK');}
 assert.deepEqual(capture.sources,heldCapture.sources);assert.equal(capture.recordCount,heldCapture.recordCount);
 const {finance,portable,archive}=verifyOwnerActualReturnNormalFormats(capture,appReleaseId);
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(portable.files['business_records_reimport.txt']).toString());
 for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_portable_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}
 await assert.rejects(neutral.query(Buffer.from(portable.files['business_records_reimport.txt']).toString()),error=>error.code==='42P06');await neutral.query('ROLLBACK');
 const manifest=JSON.parse(finance.manifest),args=[...owner.auth(),owner.epoch,157,appReleaseId,manifest.observedAt,digest(finance.manifest),digest(archive),archive.byteLength],statement='SELECT crest_commands.record_posted_finance_export_access_v157('+args.map((_,index)=>'$'+(index+1)).join(',')+') AS result';
 async function audit(values){await web.query('BEGIN');try{const result=(await web.query(statement,values)).rows[0].result;await web.query('COMMIT');return result;}catch(error){await web.query('ROLLBACK');throw error;}}
 await assert.rejects(audit(args.map((value,index)=>index===9?156:value)),error=>error.code==='22023');
 const receipt=await audit(args);assert.equal(receipt.state,'authorized_handoff');assert.deepEqual(receipt.scope,{profile:'crest.posted-finance-source.v29',sourceSchemaVersion:157,appReleaseId,businessId:business,actorId:owner.actor,recoveryEpoch:owner.epoch,observedAt:manifest.observedAt,manifestSha256:digest(finance.manifest),archiveSha256:digest(archive),archiveBytes:archive.byteLength});
 const proof={sourceCount:capture.sources.length,records:capture.recordCount,normalSourceFormat:15,financeFormat:29,sourceSchemaVersion:157,allCsvRowsExact:true,allWorkbookRowsExact:true,independentNeutralRowsExact:true,olderProfilesRefused:true,corruptArchiveRefused:true,auditReceipt:receipt,registered:false,normalRuntimeAdmitted:false,completeBackup:false};
 await writeFile(directory+'/actual-return-normal-format-proof.json',JSON.stringify(proof,null,2)+'\n');await writeFile(directory+'/actual-return-finance-v29.zip',archive);return proof;
}
