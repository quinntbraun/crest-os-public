import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {unzipSync,strFromU8,zipSync} from 'fflate';
import {captureOwnerExternalEvidenceCandidateSource,formatOwnerExternalEvidenceCandidateSource} from '../../src/bookkeeping/owner-external-evidence-source.ts';
import {formatOwnerActualReturnCandidateSource} from '../../src/bookkeeping/owner-actual-return-source.ts';
import {ownerExternalEvidenceInstanceSourceInventory} from '../../src/tooling/owner-external-evidence-source-inventory.ts';
import {verifyOwnerExternalEvidenceSourceIntegrity} from '../../src/bookkeeping/owner-external-evidence-source-integrity.ts';
import {verifyOwnerExternalEvidenceRecoveryConsistency} from '../../src/bookkeeping/owner-external-evidence-recovery-consistency.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {currentBusinessInventoryForProfile,currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
import {exerciseOpeningFundsCandidateRestore} from './opening-funds-candidate-restore.mjs';
import {captureExternalEvidenceInstance158} from './owner-external-evidence-instance158.mjs';

function mutated(capture,change){
 const value=structuredClone(capture),rows=name=>value.sources.find(source=>source.source===(name.startsWith('crest')?name:'crest.'+name)).rows;
 const r=rows('owner_external_evidence_revisions').find(row=>row.sequence==='2'),op=rows('crest_private.operations').find(row=>row.operation_id===r.operation_id);
 change({value,rows,r,op});return value;
}
async function captureFrom(sandbox,target,business){
 const client=await sandbox.connect(target);await client.query('SET ROLE crest_export');await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 try{return await captureOwnerExternalEvidenceCandidateSource(business,async(sql,args)=>(await client.query(sql,args)).rows,()=>{});}
 finally{await client.query('ROLLBACK');}
}
export async function exerciseOwnerExternalEvidenceSources({sandbox,target,admin,business,directory,registered=false,instance}){
 const tables=(await admin.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);
 assert.equal(ownerExternalEvidenceInstanceSourceInventory.length,235);assert.deepEqual(tables,ownerExternalEvidenceInstanceSourceInventory.map(row=>row.source));
 for(const source of ownerExternalEvidenceInstanceSourceInventory){
  const columns=(await admin.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',[source.source])).rows.map(row=>row.attname);
  assert.deepEqual([...columns].sort(),[...source.columns,...source.excluded].sort(),source.source);
 }
 assert.equal(currentBusinessInventoryForProfile('crest.current-business-rows.v16'),undefined);assert.equal(currentBusinessBindingMatches('crest.current-business-rows.v16',158),true);
 const sourceSignature='crest_commands.business_source_page_v16(uuid,text,text,text[],integer)';
 assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',['crest_export',sourceSignature,'EXECUTE'])).rows[0].allowed,true);
 const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');
 await assert.rejects(exporter.query('SELECT * FROM crest.owner_external_envelopes'),error=>error.code==='42501');
 await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v16($1,$2,NULL,NULL,100)',[business,'crest.owner_external_envelopes']),error=>error.code==='25001');
 const envelope=await captureFrom(sandbox,target,business),capture=envelope.forRecoveryTools(),proof=verifyOwnerExternalEvidenceRecoveryConsistency(capture);
 assert.equal(capture.sources.length,213);assert.equal(proof.evidence.envelopes,42);assert.equal(proof.evidence.revisions,53);assert.equal(proof.evidence.investigationItems,3);assert.equal(proof.evidence.unconfirmedEnvelopes,1);assert([1,2].includes(proof.evidence.retirements));assert.equal(proof.evidence.financialPostingsAbsentVerified,true);assert.equal(proof.financial.sourceConsistencyVerified,true);
 const changes={
  partition:({r})=>{const c=JSON.parse(r.content);c.allocations[0].signedCents='1';r.content=JSON.stringify(c);},
  personal_exclusion:({r})=>{const c=JSON.parse(r.content);c.allocations.find(row=>row.scope==='unknown').scope='personal';r.content=JSON.stringify(c);},
  missing_evidence:({r})=>{const c=JSON.parse(r.content);c.allocations[0].evidence=null;r.content=JSON.stringify(c);},
  predecessor:({r})=>{r.previous_revision_id=randomUUID();},
  sequence:({r})=>{r.sequence='9';},
  payload:({op})=>{op.payload_hash='0'.repeat(64);},
  receipt:({op})=>{const c=JSON.parse(op.result);c.content.reason='Changed result';op.result=JSON.stringify(c);},
  audit:({rows,op})=>{rows('crest_private.audit_events').find(row=>row.operation_id===op.operation_id).event_hash='0'.repeat(64);},
  channel:({rows,r})=>{rows('money_channel_versions').find(row=>row.id===r.channel_version_id).ownership_scope='dedicated_business';},
  channel_date:({rows,r})=>{rows('money_channel_versions').find(row=>row.id===r.channel_version_id).effective_from='not-a-date';},
  duplicate_identity:({rows})=>{rows('owner_external_envelopes').push({...rows('owner_external_envelopes')[0],id:randomUUID()});},
  orphan_revision:({r})=>{r.envelope_id=randomUUID();},
  orphan_root:({rows})=>{rows('owner_external_evidence_revisions').splice(0);},
  foreign_business:({r})=>{r.business_id=randomUUID();},
  unexpected_posting:({rows,op})=>{rows('atomic_finance_groups').push({...rows('atomic_finance_groups')[0],id:randomUUID(),operation_id:op.operation_id});},
  missing_column:({value})=>{value.sources.find(source=>source.source==='crest.owner_external_envelopes').columns.pop();},
  untracked_operation:({rows,op})=>{rows('crest_private.operations').push({...op,id:randomUUID(),operation_id:randomUUID()});},
  retired_payload:({rows})=>{rows('crest_private.operations').find(row=>row.command_type==='finance.owner.external_evidence.retire').payload_hash='0'.repeat(64);},
  retired_audit:({rows})=>{const op=rows('crest_private.operations').find(row=>row.command_type==='finance.owner.external_evidence.retire');rows('crest_private.audit_events').find(row=>row.operation_id===op.operation_id).event_hash='0'.repeat(64);},
  retired_posting:({rows})=>{const op=rows('crest_private.operations').find(row=>row.command_type==='finance.owner.external_evidence.retire');rows('atomic_finance_groups').push({...rows('atomic_finance_groups')[0],id:randomUUID(),operation_id:op.operation_id});},
 };
 for(const[name,change]of Object.entries(changes))assert.throws(()=>verifyOwnerExternalEvidenceSourceIntegrity(mutated(capture,change)),undefined,name);
 const regressedClock=mutated(capture,({r})=>{r.created_at='1900-01-01T00:00:00.000000Z';});
 assert.deepEqual(verifyOwnerExternalEvidenceSourceIntegrity(regressedClock),proof.evidence);
 const output=formatOwnerExternalEvidenceCandidateSource(envelope,'a'.repeat(40));assert.throws(()=>formatOwnerActualReturnCandidateSource(envelope,'a'.repeat(40)));
 const manifest=JSON.parse(output.manifest),escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString()),workbook=unzipSync(output.files['business_records.xlsx']),coverage=JSON.parse(Buffer.from(output.files['workbook_coverage.json']).toString());
 assert.equal(manifest.catalogRegistered,false);assert.equal(manifest.vocabularyVersion,16);assert.equal(manifest.sourceCount,213);assert.equal(coverage.sheets.length,216);
 for(const[index,source]of capture.sources.entries()){
  const file=source.source.replace('.','_')+'.csv';
  assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[file]).toString(),source.columns,escapes[file]),source.rows,file);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>row[column]===null||row[column].length<=32767?row[column]:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.'));
  assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],file);
 }
 for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString());
 for(const source of capture.sources){const restored=(await neutral.query('SELECT * FROM crest_external_evidence_candidate_source."'+source.source.replace('.','_')+'"')).rows;restored.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(restored,source.rows,source.source);}
 await writeFile(directory+'/source-candidate.zip',zipSync({...output.files,'manifest.json':Buffer.from(output.manifest)}));
 await writeFile(directory+'/source-integrity-proof.json',JSON.stringify(proof,null,2)+'\n');
 const plan=JSON.parse(await readFile('planning/OWNER_EXTERNAL_EVIDENCE158_PLAN.json'));
 const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async(restored,restoredUrl)=>{
  const reader=await sandbox.connect(restoredUrl);await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{
   const recovered=await captureOwnerExternalEvidenceCandidateSource(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});
   assert.deepEqual(recovered.forRecoveryTools().sources,capture.sources);assert.deepEqual(verifyOwnerExternalEvidenceRecoveryConsistency(recovered.forRecoveryTools()),proof);
   if(registered){
    assert(instance);const restoredInstance=await captureExternalEvidenceInstance158({admin:restored,target:restoredUrl,business});
    assert.deepEqual(restoredInstance.capture.sources,instance.capture.sources);assert.deepEqual(restoredInstance.capture.foreignKeys,instance.capture.foreignKeys);assert.deepEqual(restoredInstance.controls,instance.controls);
   }
  }finally{await reader.query('ROLLBACK');await reader.end();}
 },{schemaVersion:registered?158:157,openingBalanceDetails:true,...registered?{}:{ownerExternalEvidence:true,additionalProposals:[plan.file]},diagnosticDirectory:directory});
 assert.equal(restored.registered,registered);if(!registered)assert.equal(restored.candidateSha256,plan.sha256);else assert.equal(restored.profile,'crest.registered158-database-restore-rehearsal.v1');assert.equal(restored.independentCluster,true);assert.equal(restored.completeBackup,false);
 await writeFile(directory+'/independent-restore.json',JSON.stringify(restored,null,2)+'\n');
 return {instanceSources:235,businessSources:213,allCsvAndWorkbookRowsExact:true,neutralRowsExact:true,sourceConsistencyVerified:true,mutationsRefused:Object.keys(changes).length,independentEncryptedRestore:true,completeBackup:false};
}
