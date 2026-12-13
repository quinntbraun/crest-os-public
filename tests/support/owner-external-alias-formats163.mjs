import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {zipSync,unzipSync,strFromU8} from 'fflate';
import {captureOwnerExternalAliasCandidateSource,formatOwnerExternalAliasCandidateSource,verifyOwnerExternalAliasSource} from '../../src/bookkeeping/owner-external-alias-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
export async function exerciseOwnerExternalAliasFormats163(capture,{directory,connectNeutral}){
 const byName=new Map(capture.sources.map(source=>[source.source,source]));
 const envelope=await captureOwnerExternalAliasCandidateSource(capture.businessId,async(sql,args)=>{
  assert.equal(sql,'SELECT crest_commands.business_source_page_v20($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page');assert.equal(args[0],capture.businessId);assert(args[2]===null||args[2]===capture.snapshotToken);assert.equal(args[4],100);
  const source=byName.get(args[1]);assert(source);const at=args[3]===null?0:source.rows.findIndex(row=>source.primaryKey.every((key,index)=>row[key]===args[3][index]))+1;assert(args[3]===null||at>0);const rows=source.rows.slice(at,at+100);
  return [{page:{schemaVersion:1,businessId:capture.businessId,source:source.source,snapshotToken:capture.snapshotToken,observedAt:capture.observedAt,columns:source.columns,types:source.types,primaryKey:source.primaryKey,rows,nextCursor:at+100<source.rows.length?source.primaryKey.map(key=>rows.at(-1)[key]):null}}];
 },()=>{}),data=envelope.forRecoveryTools(),formatted=formatOwnerExternalAliasCandidateSource(envelope,'a'.repeat(40)),manifest=JSON.parse(formatted.manifest),escapeMap=JSON.parse(strFromU8(formatted.files['source_escape_map.json'])),book=unzipSync(formatted.files['business_records.xlsx']),coverage=JSON.parse(strFromU8(formatted.files['workbook_coverage.json']));
 assert.equal(manifest.sourceCount,215);assert.equal(manifest.vocabularyVersion,20);assert.equal(manifest.catalogRegistered,false);assert.equal(manifest.completeBackup,false);assert.equal(coverage.sheets.length,218);assert.equal(verifyOwnerExternalAliasSource(data).fullOwnerSourceConsistencyVerified,true);
 for(const [index,source]of data.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(strFromU8(formatted.files[file]),source.columns,escapeMap[file]),source.rows);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));
  assert.deepEqual(sheetRows(strFromU8(book['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected]);
 }
 const neutral=await connectNeutral();const restored=[];
 try{await neutral.query(strFromU8(formatted.files['neutral_reimport.sql']));for(const source of data.sources){const rows=(await neutral.query('SELECT * FROM crest_external_alias_candidate_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows);restored.push({...source,rows});}assert.equal(verifyOwnerExternalAliasSource({...data,sources:restored}).fullOwnerSourceConsistencyVerified,true);}
 finally{await neutral.end();}
 const archive=zipSync({...formatted.files,'manifest.json':Buffer.from(formatted.manifest)},{level:6,mtime:new Date('2000-01-01T00:00:00Z')});await mkdir(directory,{recursive:true});await writeFile(directory+'/owner-alias-v20-candidate.zip',archive);
 const proof={actualCapturedSourceReplay:true,sourceCount:215,aliasActions:12,retirements:2,allCsvRowsExact:true,allWorkbookRowsExact:true,workbookSheets:218,independentPostgresNeutralReimportRowsExact:true,restoredOriginalPayloadAndAuditReverified:true,archiveSha256:createHash('sha256').update(archive).digest('hex'),registered:false,completePortableExport:false,applicationDatabaseRestoreVerified:false,fullPrivateObjectRestoreVerified:false,productionActivation:false};await writeFile(directory+'/owner-alias-v20-format-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
}
