import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {unzipSync,strFromU8,zipSync} from 'fflate';
import {captureOwnerExternalMatchCandidateSource,formatOwnerExternalMatchCandidateSource} from '../../src/bookkeeping/owner-external-match-source.ts';
import {formatOwnerExternalEvidenceCandidateSource} from '../../src/bookkeeping/owner-external-evidence-source.ts';
import {ownerExternalMatchInstanceSourceInventory} from '../../src/tooling/owner-external-match-source-inventory.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
import {exerciseOpeningFundsCandidateRestore} from './opening-funds-candidate-restore.mjs';
import {exerciseExternalMatchIntegrity159} from './owner-external-match-integrity159.mjs';
import {verifyOwnerExternalMatchRecoveryConsistency} from '../../src/bookkeeping/owner-external-match-recovery-consistency.ts';
import {exerciseExternalMatchInstance159,captureExternalMatchInstance159} from './owner-external-match-instance159.mjs';
import {exerciseOwnerExternalMatchNormalFormats} from './owner-external-match-normal-formats159.mjs';
import {captureExternalMatchRecoveryControls159} from './owner-external-match-recovery-controls159.mjs';
async function captureFrom(sandbox,target,business){
 const client=await sandbox.connect(target);await client.query('SET ROLE crest_export');await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 try{return await captureOwnerExternalMatchCandidateSource(business,async(sql,args)=>(await client.query(sql,args)).rows,()=>{});}finally{try{await client.query('ROLLBACK');}finally{await client.end();}}
}
async function receipts(client,business){
 await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 try{await client.query("SELECT set_config('crest.business_id',$1,true)",[business]);return(await client.query('SELECT crest_private.owner_external_match_action_receipt(business_id,id) AS receipt FROM crest.owner_external_match_actions WHERE business_id=$1 ORDER BY sequence',[business])).rows.map(row=>row.receipt);}finally{await client.query('ROLLBACK');}
}
export async function exerciseExternalMatchSource159({sandbox,target,admin,business,directory,sqlSha256,registered=false,web,owner}){
 const names=(await admin.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);
 assert.equal(ownerExternalMatchInstanceSourceInventory.length,236);assert.deepEqual(names,ownerExternalMatchInstanceSourceInventory.map(row=>row.source));
 for(const source of ownerExternalMatchInstanceSourceInventory){const columns=(await admin.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',[source.source])).rows.map(row=>row.attname);assert.deepEqual([...columns].sort(),[...source.columns,...source.excluded].sort(),source.source);}
 const signature='crest_commands.business_source_page_v17(uuid,text,text,text[],integer)';assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',['crest_export',signature,'EXECUTE'])).rows[0].allowed,true);
 const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');await assert.rejects(exporter.query('SELECT * FROM crest.owner_external_match_actions'),error=>error.code==='42501');
 await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v17($1,$2,NULL,NULL,100)',[business,'crest.owner_external_match_actions']),error=>error.code==='25001');
 await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');try{await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v16($1,$2,NULL,NULL,100)',[business,'crest.owner_external_match_actions']),error=>error.code==='22023');}finally{await exporter.query('ROLLBACK');}
 const normalFormats=registered?await exerciseOwnerExternalMatchNormalFormats({sandbox,target,web,owner,directory}):undefined;
 const instance=registered?await exerciseExternalMatchInstance159({sandbox,admin,target,business,directory}):undefined;
 const envelope=await captureFrom(sandbox,target,business),capture=envelope.forRecoveryTools(),originals=await receipts(admin,business);assert.equal(capture.sources.length,214);assert.equal(originals.length,29);
 const matchSource=capture.sources.find(source=>source.source==='crest.owner_external_match_actions');assert.equal(matchSource.rows.length,29);assert.deepEqual(matchSource.columns,ownerExternalMatchInstanceSourceInventory.find(source=>source.source===matchSource.source).columns);
 const integrity=exerciseExternalMatchIntegrity159(capture);await writeFile(directory+'/matching-source-consistency.json',JSON.stringify(integrity,null,2)+'\n');
 const controls=instance?.controls??await captureExternalMatchRecoveryControls159({admin,target,business});await writeFile(directory+'/matching-recovery-controls.json',JSON.stringify(controls,null,2)+'\n');
 if(!registered){const registryBytes=await readFile('tests/support/registered158-migration-checksums.json'),registry=JSON.parse(registryBytes);assert.equal(registry.migrations.length,158);const migrationFile='20270519185000_owner_external_matching.sql';registry.migrations.push({version:'20270519185000',file:migrationFile,sha256:sqlSha256});
 await writeFile(directory+'/normal-runtime-catalog.json',JSON.stringify({registered:false,productionActivation:false,baseSourceSchemaVersion:158,proposedSourceSchemaVersion:159,baseRegistrySha256:createHash('sha256').update(registryBytes).digest('hex'),proposedRegistrySha256:createHash('sha256').update(JSON.stringify(registry,null,2)+'\n').digest('hex'),migrationFile,migrationSha256:sqlSha256,runtimeGrantsApplied:true,fixtureSeedGrantsRestored:true,restrictedReader:true,routines:controls.routines,schema:controls.schema},null,2)+'\n');}
 const output=formatOwnerExternalMatchCandidateSource(envelope,'a'.repeat(40));assert.throws(()=>formatOwnerExternalEvidenceCandidateSource(envelope,'a'.repeat(40)));
 const manifest=JSON.parse(output.manifest),escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString()),workbook=unzipSync(output.files['business_records.xlsx']),coverage=JSON.parse(Buffer.from(output.files['workbook_coverage.json']).toString());
 assert.equal(manifest.catalogRegistered,false);assert.equal(manifest.vocabularyVersion,17);assert.equal(manifest.sourceCount,214);assert.equal(coverage.sheets.length,217);
 for(const[index,source]of capture.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[file]).toString(),source.columns,escapes[file]),source.rows,file);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));
  assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],file);
 }
 for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString());
 const neutralSources=[];for(const source of capture.sources){const restored=(await neutral.query('SELECT * FROM crest_external_match_candidate_source."'+source.source.replace('.','_')+'"')).rows;restored.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(restored,source.rows,source.source);neutralSources.push({...source,rows:restored});}
 assert.deepEqual(verifyOwnerExternalMatchRecoveryConsistency({...capture,sources:neutralSources}),integrity.proof);
 await writeFile(directory+'/business-source-candidate.zip',zipSync({...output.files,'manifest.json':Buffer.from(output.manifest)}));
 const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async(restored,restoredUrl)=>{
  const recovered=await captureFrom(sandbox,restoredUrl,business);assert.deepEqual(recovered.forRecoveryTools().sources,capture.sources);assert.deepEqual(verifyOwnerExternalMatchRecoveryConsistency(recovered.forRecoveryTools()),integrity.proof);assert.deepEqual(await receipts(restored,business),originals);
  assert.deepEqual(await captureExternalMatchRecoveryControls159({admin:restored,target:restoredUrl,business,registered}),controls);if(registered){const recoveredInstance=await captureExternalMatchInstance159({admin:restored,target:restoredUrl,business});assert.deepEqual(recoveredInstance.capture.sources,instance.capture.sources);assert.deepEqual(recoveredInstance.capture.foreignKeys,instance.capture.foreignKeys);assert.deepEqual(recoveredInstance.controls,instance.controls);}
 },{schemaVersion:registered?159:158,openingBalanceDetails:true,ownerExternalMatch:!registered,additionalProposals:registered?[]:['planning/proposals/owner_external_match159.sql'],diagnosticDirectory:directory});
 assert.equal(restored.registered,registered);assert.equal(restored.profile,registered?'crest.registered159-database-restore-rehearsal.v1':'crest.held-owner-external-match-database-restore-rehearsal.v1');if(!registered)assert.equal(restored.candidateSha256,sqlSha256);assert.equal(restored.independentCluster,true);assert.equal(restored.completeBackup,false);
 const plan=JSON.parse(await readFile('planning/OWNER_EXTERNAL_MATCH159_PLAN.json'));assert.equal(plan.sha256,sqlSha256);await writeFile(directory+'/independent-restore.json',JSON.stringify(restored,null,2)+'\n');
 return {instanceInventory:236,businessSources:214,matchingActions:29,allCsvAndWorkbookRowsExact:true,neutralRowsExact:true,allRestoredBusinessRowsExact:true,restoredOriginalReceiptsAndCapacityReconstructed:true,independentEncryptedRestore:true,offlineMatchingConsistencyVerified:true,sourceMutationsRefused:integrity.mutationsRefused,defaultInstanceExportPending:!registered,registeredNormalFormats:normalFormats,completeBackup:false};
}
