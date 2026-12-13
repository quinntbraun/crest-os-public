import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {zipSync,unzipSync,strFromU8} from 'fflate';
import {captureOwnerMixedFeeSource,formatOwnerMixedFeeSource,verifyOwnerMixedFeeSource,verifyOwnerMixedFeeLedgerSource} from '../../src/bookkeeping/owner-mixed-fee-source.ts';
import {verifyFeeLedgerSourceIntegrity} from '../../src/bookkeeping/fee-ledger-source-integrity.ts';
import {ownerMixedFeeFinancialSourceInventory} from '../../src/bookkeeping/owner-mixed-fee-source-columns.ts';
import {formatOwnerCustodyFeeSource} from '../../src/bookkeeping/owner-custody-fee-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';

export async function exerciseOwnerMixedFeeSources161({sandbox,target,admin,business,directory,runtimeCandidate=false}){
 const sql=await readFile('planning/proposals/owner_mixed_fee161_sources.sql','utf8'),plan=JSON.parse(await readFile('planning/OWNER_MIXED_FEE161_SOURCE_BASELINES.json','utf8'));assert.equal(createHash('sha256').update(sql).digest('hex'),plan.sourceProposalSha256);if(!runtimeCandidate)await sandbox.applyHeldSql(admin,sql);
 const signature='crest_commands.business_source_page_v19(uuid,text,text,text[],integer)';for(const role of ['crest_export','crest_web','crest_backup_reader','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,runtimeCandidate&&role==='crest_export');
 if(!runtimeCandidate)await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_export');const reader=await sandbox.connect(target);let envelope;
 try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');envelope=await captureOwnerMixedFeeSource(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});}finally{await reader.query('ROLLBACK');await reader.end();if(!runtimeCandidate)await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_export');}
 const capture=envelope.forRecoveryTools(),proof=verifyOwnerMixedFeeSource(capture);assert.equal(capture.sources.length,214);assert.equal(proof.feeSources.ledger.mixedStandaloneFees,4);assert.equal(proof.feeSources.ledger.retirements,1);assert.equal(proof.fullOwnerSourceConsistencyVerified,true);
 const names=new Set(ownerMixedFeeFinancialSourceInventory.map(source=>source.source));assert.throws(()=>verifyFeeLedgerSourceIntegrity({...capture,sources:capture.sources.filter(source=>names.has(source.source))},'ownerActualReturn',{allowCustodyFees:true}));
 const rows=(value,name)=>value.sources.find(source=>source.source===(name.includes('.')?name:'crest.'+name)).rows;
 const fee=rows(capture,'money_account_fees')[0],event=rows(capture,'financial_events').find(row=>row.money_account_fee_id===fee.id),funding=rows(capture,'owner_funding_splits').find(row=>row.money_account_fee_id===fee.id);
 assert(rows(capture,'owner_funding_splits').some(row=>row.posted_expense_id!==null&&row.money_account_fee_id===null));
 for(const change of [
  value=>{rows(value,'owner_funding_splits').find(row=>row.id===funding.id).money_account_fee_id=null;},
  value=>{rows(value,'owner_funding_splits').find(row=>row.id===funding.id).personal_cents='4';},
  value=>{rows(value,'owner_funding_splits').find(row=>row.id===funding.id).owner_actor_id='00000000-0000-4000-8000-000000000001';},
  value=>{const journal=rows(value,'journal_entries').find(row=>row.event_id===event.id);rows(value,'journal_lines').find(row=>row.entry_id===journal.id&&row.purpose==='money_account_fee_personal').fixed_mapping_id=null;},
  value=>{rows(value,'crest_private.operations').find(row=>row.operation_id===fee.operation_id).result_schema_version='2';},
  value=>{rows(value,'crest_private.audit_events').find(row=>row.operation_id===fee.operation_id).event_hash='0'.repeat(64);},
  value=>{const source=value.sources.find(source=>source.source==='crest.owner_funding_splits');source.columns=source.columns.filter(column=>column!=='money_account_fee_id');},
 ]){const altered=structuredClone(capture);change(altered);assert.throws(()=>verifyOwnerMixedFeeSource(altered));}
 for(const change of[
  value=>{rows(value,'owner_contribution_movements').find(row=>row.source_correction_id!==null).offset_cents='9223372036854775807';},
  value=>{rows(value,'owner_obligation_consumptions')[0].offset_cents='9223372036854775807';},
 ]){const altered=structuredClone(capture);change(altered);assert.doesNotThrow(()=>verifyOwnerMixedFeeLedgerSource(altered));assert.throws(()=>verifyOwnerMixedFeeSource(altered));}
 const output=formatOwnerMixedFeeSource(envelope,'a'.repeat(40));assert.throws(()=>formatOwnerCustodyFeeSource(envelope,'a'.repeat(40)));
 const manifest=JSON.parse(output.manifest),escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString()),workbook=unzipSync(output.files['business_records.xlsx']);assert.equal(manifest.vocabularyVersion,19);assert.equal(manifest.catalogRegistered,false);assert.equal(JSON.parse(Buffer.from(output.files['workbook_coverage.json']).toString()).sheets.length,217);
 for(const[index,source]of capture.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[file]).toString(),source.columns,escapes[file]),source.rows,file);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],file);
 }
 for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
 const neutral=await sandbox.connect(await sandbox.database()),sources=[];try{await neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString());for(const source of capture.sources){const values=(await neutral.query('SELECT * FROM crest_mixed_fee_candidate_source."'+source.source.replace('.','_')+'"')).rows;values.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(values,source.rows,source.source);sources.push({...source,rows:values});}assert.deepEqual(verifyOwnerMixedFeeSource({...capture,sources}),proof);}finally{await neutral.end();}
 await writeFile(directory+'/capture.json',JSON.stringify(capture)+'\n');await writeFile(directory+'/business-source-candidate.zip',zipSync({...output.files,'manifest.json':Buffer.from(output.manifest)}));
 return {postingProposalSha256:plan.postingProposalSha256,sourceProposalSha256:plan.sourceProposalSha256,businessSources:214,workbookSheets:217,feeSourceAndAuditProof:true,typedFundingSourceRetained:true,allCsvAndWorkbookRowsExact:true,neutralReimportExact:true,alteredSourceCasesRefused:9,olderInterpreterAndFormatRefuse:true,proof,fullOwnerSourceConsistencyPending:false,independentDatabaseRestorePending:true,registered:false,productionActivation:false};
}
