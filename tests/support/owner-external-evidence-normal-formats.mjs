import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {zipSync,unzipSync,strFromU8} from 'fflate';
import {captureOwnerExternalEvidenceBusinessRows158,compareSourceKeys} from '../../src/security/current-business-source.ts';
import {formatCurrentBusinessPortableSource} from '../../src/security/current-business-portable-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {formatOwnerExternalEvidenceFinanceSource158,formatOwnerActualReturnFinanceSource157} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {formatOwnerExternalEvidenceFinanceWorkbook158,formatOwnerActualReturnFinanceWorkbook157} from '../../src/bookkeeping/owner-money-finance-workbook.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function exerciseOwnerExternalEvidenceNormalFormats({sandbox,target,web,owner,directory}){
 const business=owner.business,appReleaseId='a'.repeat(40),reader=await sandbox.connect(target);
 await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');let capture;
 try{capture=await captureOwnerExternalEvidenceBusinessRows158(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});}
 finally{await reader.query('ROLLBACK');}
 assert.equal(capture.profile,'crest.current-business-rows.v16');assert.equal(capture.sources.length,213);
 const financial=formatOwnerExternalEvidenceFinanceSource158(capture).forServer(),manifest=JSON.parse(financial.manifest);
 assert.equal(manifest.schemaVersion,30);assert.equal(manifest.scope,'crest.posted-finance-source.v30');assert.equal(manifest.sourceSchemaVersion,158);
 const proof=verifyFinanceSourceExport(financial.manifest,financial.files,business);assert.equal(proof.profile,manifest.scope);assert.equal(proof.completeBackup,false);
 const portable=formatCurrentBusinessPortableSource(capture,{appReleaseId,sourceSchemaVersion:158}),workbook=formatOwnerExternalEvidenceFinanceWorkbook158(financial.manifest,financial.files,business,appReleaseId),sheets=unzipSync(workbook.bytes),escapes=JSON.parse(Buffer.from(portable.files['current_business_escape_map.json']).toString());
 assert.equal(workbook.sheets.length,216);assert.equal(JSON.parse(portable.manifest).sourceSchemaVersion,158);
 for(const[index,source]of capture.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(portable.files[file]).toString(),source.columns,escapes[file]),source.rows,file);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));
  assert.deepEqual(sheetRows(strFromU8(sheets['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],file);
 }
 assert.throws(()=>formatOwnerActualReturnFinanceSource157(capture));assert.throws(()=>formatOwnerActualReturnFinanceWorkbook157(financial.manifest,financial.files,business,appReleaseId));
 for(const changed of[{schemaVersion:29,scope:'crest.posted-finance-source.v29'},{sourceSchemaVersion:157},{schemaVersion:31}])assert.throws(()=>verifyFinanceSourceExport(JSON.stringify({...manifest,...changed}),financial.files,business));
 const corrupt=financial.files.map(file=>({...file}));corrupt.find(file=>file.name==='crest_owner_external_evidence_revisions.csv').content+='corrupted';assert.throws(()=>verifyFinanceSourceExport(financial.manifest,corrupt,business));
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(portable.files['business_records_reimport.txt']).toString());
 for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_portable_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}
 const archive=zipSync(Object.fromEntries([...financial.files,{name:'manifest.json',content:financial.manifest},{name:'business_records.xlsx',content:workbook.bytes}].map(file=>[file.name,typeof file.content==='string'?Buffer.from(file.content):file.content])));
 const args=[...owner.auth(),owner.epoch,158,appReleaseId,manifest.observedAt,digest(financial.manifest),digest(archive),archive.byteLength],statement='SELECT crest_commands.record_posted_finance_export_access_v158('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS result';
 async function audit(values){await web.query('BEGIN');try{const result=(await web.query(statement,values)).rows[0].result;await web.query('COMMIT');return result;}catch(error){await web.query('ROLLBACK');throw error;}}
 await assert.rejects(audit(args.map((value,index)=>index===9?157:value)),error=>error.code==='22023');
 const receipt=await audit(args);assert.equal(receipt.state,'authorized_handoff');assert.deepEqual(receipt.scope,{profile:'crest.posted-finance-source.v30',sourceSchemaVersion:158,appReleaseId,businessId:business,actorId:owner.actor,recoveryEpoch:owner.epoch,observedAt:manifest.observedAt,manifestSha256:digest(financial.manifest),archiveSha256:digest(archive),archiveBytes:archive.byteLength});
 await writeFile(directory+'/finance-v30.zip',archive);
 const result={businessSources:213,financeVersion:30,sourceSchemaVersion:158,allCsvAndWorkbookRowsExact:true,neutralRowsExact:true,olderAndFutureProfilesRefused:true,corruptSourcesRefused:true,auditedHandoff:receipt,registered:false,normalRuntimeAdmitted:false,completeBackup:false};
 await writeFile(directory+'/normal-format-proof.json',JSON.stringify(result,null,2)+'\n');return result;
}
