import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {zipSync,unzipSync,strFromU8} from 'fflate';
import {captureOwnerCustodyFeeSource,formatOwnerCustodyFeeSource,verifyOwnerCustodyFeeSource} from '../../src/bookkeeping/owner-custody-fee-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from '../../src/bookkeeping/owner-external-match-correction-integrity.ts';
import {formatOwnerExternalMatchCorrectionSource} from '../../src/bookkeeping/owner-external-match-correction-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';

export async function exerciseOwnerCustodyFeeSources161({sandbox,target,business,directory}){
 const reader=await sandbox.connect(target);let envelope;
 try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');envelope=await captureOwnerCustodyFeeSource(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});}finally{await reader.query('ROLLBACK');await reader.end();}
 const capture=envelope.forRecoveryTools(),proof=verifyOwnerCustodyFeeSource(capture);assert.equal(capture.sources.length,214);assert.equal(proof.baseline.evidenceAndFinance.financial.ledger.custodyStandaloneFees,1);
 assert.throws(()=>verifyOwnerExternalMatchCorrectionIntegrity({...capture,profile:'crest.current-business-rows.v18'}));
 const rows=(value,name)=>value.sources.find(source=>source.source==='crest.'+name).rows;
 const fee=rows(capture,'money_account_fees')[0],event=rows(capture,'financial_events').find(row=>row.money_account_fee_id===fee.id),move=rows(capture,'owner_custody_movements').find(row=>row.event_id===event.id);
 for(const change of[
  value=>{rows(value,'owner_custody_movements').find(row=>row.id===move.id).direction='increase';},
  value=>{rows(value,'owner_custody_range_movements').find(row=>row.movement_id===move.id).offset_cents='9223372036854775807';},
  value=>{const entry=rows(value,'journal_entries').find(row=>row.event_id===event.id);rows(value,'journal_lines').find(row=>row.entry_id===entry.id&&row.purpose==='money_account_fee_custody').custody_movement_id=null;},
  value=>{value.sources.find(source=>source.source==='crest_private.operations').rows.find(row=>row.operation_id===fee.operation_id).result_schema_version='3';},
 ]){const altered=structuredClone(capture);change(altered);assert.throws(()=>verifyOwnerCustodyFeeSource(altered));}
 const output=formatOwnerCustodyFeeSource(envelope,'a'.repeat(40));assert.throws(()=>formatOwnerExternalMatchCorrectionSource(envelope,'a'.repeat(40)));
 const manifest=JSON.parse(output.manifest),escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString()),workbook=unzipSync(output.files['business_records.xlsx']);assert.equal(manifest.profile,'crest.owner-custody-fee-business-source-candidate.v1');assert.equal(manifest.catalogRegistered,false);assert.equal(manifest.vocabularyVersion,18);assert.equal(JSON.parse(Buffer.from(output.files['workbook_coverage.json']).toString()).sheets.length,217);
 for(const[index,source]of capture.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[file]).toString(),source.columns,escapes[file]),source.rows,file);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],file);
 }
 for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
 const neutral=await sandbox.connect(await sandbox.database()),sources=[];try{await neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString());for(const source of capture.sources){const values=(await neutral.query('SELECT * FROM crest_custody_fee_candidate_source."'+source.source.replace('.','_')+'"')).rows;values.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(values,source.rows,source.source);sources.push({...source,rows:values});}assert.deepEqual(verifyOwnerCustodyFeeSource({...capture,sources}),proof);}finally{await neutral.end();}
 await writeFile(directory+'/capture.json',JSON.stringify(capture)+'\n');await writeFile(directory+'/business-source-candidate.zip',zipSync({...output.files,'manifest.json':Buffer.from(output.manifest)}));
 const metadata=JSON.parse(await readFile('planning/OWNER_CUSTODY_FEE161_BASELINES.json','utf8'));
 return {proposalSha256:metadata.proposalSha256,businessSources:214,workbookSheets:217,sourceAndAuditReplay:true,allCsvAndWorkbookRowsExact:true,neutralReimportExact:true,olderFormatAndVerifierRefuse:true,alteredSourceCasesRefused:4,proof,registered:false,independentDatabaseRestorePending:true,productionActivation:false};
}
