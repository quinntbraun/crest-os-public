import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {unzipSync,strFromU8,zipSync} from 'fflate';
import {formatOwnerExternalMatchCorrectionSource} from '../../src/bookkeeping/owner-external-match-correction-source.ts';
import {formatOwnerExternalMatchCandidateSource} from '../../src/bookkeeping/owner-external-match-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from '../../src/bookkeeping/owner-external-match-correction-integrity.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
export async function exerciseExternalMatchCorrectionFormats160({sandbox,target,admin,business,envelope,capture,directory}){
 for(const [signature,owner,definer,allowed]of[
  ['crest_private.business_source_dictionary_v18()','crest_schema_owner',false,'crest_business_source_owner'],
  ['crest_commands.business_source_page_v18(uuid,text,text,text[],integer)','crest_business_source_owner',true,'crest_export'],
  ['crest_commands.record_posted_finance_export_access_v160(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)','crest_command_owner',true,'crest_web'],
 ]){
  const row=(await admin.query("SELECT r.rolname AS owner,p.prosecdef AS definer,NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x WHERE x.grantee=0 AND x.privilege_type='EXECUTE') AS closed FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner WHERE p.oid=$1::regprocedure",[signature])).rows[0];assert.deepEqual(row,{owner,definer,closed:true});
  for(const role of['crest_web','crest_export','crest_finance_preview','crest_backup_reader',allowed])assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',[role,signature,'EXECUTE'])).rows[0].allowed,role===allowed);
 }
 const reader=await sandbox.connect(target);try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');const old=(await reader.query("SELECT crest_commands.business_source_page_v17($1,'crest.businesses',NULL,NULL,100) AS page",[business])).rows[0].page;await reader.query('SAVEPOINT different_profile');await assert.rejects(reader.query("SELECT crest_commands.business_source_page_v18($1,'crest.businesses',$2,NULL,100)",[business,old.snapshotToken]),error=>error.code==='22023');await reader.query('ROLLBACK TO SAVEPOINT different_profile');const current=(await reader.query("SELECT crest_commands.business_source_page_v18($1,'crest.businesses',NULL,NULL,100) AS page",[business])).rows[0].page;assert.notEqual(current.snapshotToken,old.snapshotToken);}finally{await reader.query('ROLLBACK');await reader.end();}
 const output=formatOwnerExternalMatchCorrectionSource(envelope,'a'.repeat(40));assert.throws(()=>formatOwnerExternalMatchCandidateSource(envelope,'a'.repeat(40)));const manifest=JSON.parse(output.manifest),escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString()),workbook=unzipSync(output.files['business_records.xlsx']),coverage=JSON.parse(Buffer.from(output.files['workbook_coverage.json']).toString());
 assert.equal(manifest.profile,'crest.owner-external-match-corrections-business-source-candidate.v1');assert.equal(manifest.vocabularyVersion,18);assert.equal(manifest.catalogRegistered,false);assert.equal(manifest.sourceCount,214);assert.equal(coverage.sheets.length,217);
 for(const[index,source]of capture.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[file]).toString(),source.columns,escapes[file]),source.rows,file);const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],file);
 }
 for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
 const neutral=await sandbox.connect(await sandbox.database()),sources=[];try{await neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString());for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_external_match_corrections_candidate_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);sources.push({...source,rows});}assert.deepEqual(verifyOwnerExternalMatchCorrectionIntegrity({...capture,sources}),verifyOwnerExternalMatchCorrectionIntegrity(capture));}finally{await neutral.end();}
 await writeFile(directory+'/business-source-candidate.zip',zipSync({...output.files,'manifest.json':Buffer.from(output.manifest)}));return {dictionaryVersion:18,businessSources:214,workbookSheets:217,allCsvAndWorkbookRowsExact:true,neutralReimportRowsAndCorrectionProofExact:true,manifestHashesExact:true,olderFormatterRefusesNewEnvelope:true,crossProfileSnapshotTokenRefused:true,newRoutineOwnersAndClosedGrantsVerified:true,finance32HandoffPendingRegistration:true,catalogRegistered:false,completeBackup:false};
}
