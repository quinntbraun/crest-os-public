import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {unzipSync,strFromU8,zipSync} from 'fflate';
import {captureOwnerReturnCandidateSource,formatOwnerReturnCandidateSource} from '../../src/bookkeeping/owner-return-source.ts';
import {captureOwnerFundingCandidateSource,formatOwnerFundingCandidateSource} from '../../src/bookkeeping/owner-funding-source.ts';
import {ownerReturnBusinessSourceInventory,ownerReturnSourceAdditions} from '../../src/bookkeeping/owner-return-source-columns.ts';
import {ownerReturnInstanceSourceInventory} from '../../src/tooling/owner-return-source-inventory.ts';
import {verifyOwnerReturnSourceIntegrity} from '../../src/bookkeeping/owner-return-source-integrity.ts';
import {verifyOwnerFundingSourceIntegrity} from '../../src/bookkeeping/owner-funding-source-integrity.ts';
import {verifyOwnerSettlementSourceIntegrity} from '../../src/bookkeeping/owner-settlement-source-integrity.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {currentBusinessInventoryForProfile} from '../../src/security/current-business-source-inventory.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
export async function exerciseOwnerReturnSourceCandidate({sandbox,target,admin,business,directory}){
 let step='migration';
 try{
  await sandbox.applyHeldSql(admin,await readFile('planning/proposals/20270510010000_owner_return_source_vocabulary.sql','utf8'));
  step='private-inventory';assert.equal(ownerReturnBusinessSourceInventory.length,210);assert.equal(ownerReturnInstanceSourceInventory.length,232);
  const tables=(await admin.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);assert.deepEqual(tables,ownerReturnInstanceSourceInventory.map(row=>row.source));
  for(const descriptor of ownerReturnInstanceSourceInventory){const columns=(await admin.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',[descriptor.source])).rows.map(row=>row.attname);assert.deepEqual([...columns].sort(),[...descriptor.columns,...descriptor.excluded].sort(),descriptor.source);}
  const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');assert.equal(currentBusinessInventoryForProfile('crest.owner-return-business-candidate.v1'),undefined);
  for(const descriptor of ownerReturnSourceAdditions){await assert.rejects(exporter.query('SELECT * FROM '+descriptor.source),error=>error.code==='42501');assert.equal((await admin.query("SELECT has_table_privilege('crest_backup_reader',$1,'SELECT') AS allowed",[descriptor.source])).rows[0].allowed,true);}
  await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v13($1,$2,NULL,NULL,100)',[business,'crest.owner_capital_return_reversals']),error=>error.code==='25001');
  step='older-format-refusal';await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');try{await assert.rejects(captureOwnerFundingCandidateSource(business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{}),error=>error.code==='42501'&&error.message==='OWNER_RETURN_SOURCE_VOCABULARY_REQUIRED');}finally{await exporter.query('ROLLBACK');}
  step='capture';await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');let envelope;try{envelope=await captureOwnerReturnCandidateSource(business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});}finally{await exporter.query('ROLLBACK');}
  const capture=envelope.forRecoveryTools();assert.equal(capture.sources.length,210);assert.throws(()=>JSON.stringify(envelope));assert.throws(()=>formatOwnerFundingCandidateSource(envelope,'a'.repeat(40)));assert.throws(()=>verifyOwnerFundingSourceIntegrity(capture));assert.throws(()=>verifyOwnerSettlementSourceIntegrity(capture));
  // Synthetic declared business rows only; retained privately for offline failure diagnosis.
  await writeFile(directory+'/return-source-capture.json',JSON.stringify(capture)+'\n');
  step='independent-source-proof';const financial=verifyOwnerReturnSourceIntegrity(capture);assert.equal(financial.corrections,3);assert.equal(financial.retiredOriginals,1);
  for(const mutation of ['amount','custody_parent','capital_parent','offset','original_evidence','new_lot','contra','receipt','payload','audit','retired_epoch','retired_posting','orphan_capital_restore']){
   const changed=structuredClone(capture),rows=name=>changed.sources.find(source=>source.source===(name.startsWith('crest')?name:'crest.'+name)).rows,c=rows('owner_capital_return_reversals')[0],op=rows('crest_private.operations').find(op=>op.operation_id===c.operation_id),retired=rows('crest_private.operations').find(op=>op.command_type==='finance.owner.capital_return_reversal.retire'),e=rows('financial_events').find(e=>e.owner_capital_return_reversal_id===c.id),cash=rows('owner_custody_range_movements').find(r=>r.source_return_reversal_id===c.id),capital=rows('owner_contribution_movements').find(r=>r.source_return_reversal_id===c.id);assert(c&&op&&retired&&e&&cash&&capital);
   if(mutation==='amount')c.cents=(BigInt(c.cents)+1n).toString();if(mutation==='custody_parent')cash.restoration_of_id=randomUUID();if(mutation==='capital_parent')capital.restoration_of_id=randomUUID();if(mutation==='offset')cash.offset_cents=(BigInt(cash.offset_cents)+1n).toString();if(mutation==='original_evidence')c.original_external_evidence_id=randomUUID();
   if(mutation==='new_lot')rows('owner_contribution_lots').push({...rows('owner_contribution_lots')[0],id:randomUUID(),event_id:e.id});
   if(mutation==='contra'){const entry=rows('journal_entries').find(j=>j.event_id===e.id);rows('journal_lines').find(l=>l.entry_id===entry.id&&l.credit_cents!=='0').account_id=randomUUID();}
   if(mutation==='receipt'){const receipt=JSON.parse(op.result);receipt.reason='Changed recorded correction';op.result=JSON.stringify(receipt);}
   if(mutation==='payload')op.payload_hash='0'.repeat(64);if(mutation==='audit')rows('crest_private.audit_events').find(a=>a.operation_id===c.operation_id).hash_input='{}';
   if(mutation==='retired_epoch'){const receipt=JSON.parse(retired.result);receipt.reviewEpoch=randomUUID();retired.result=JSON.stringify(receipt);}
   if(mutation==='retired_posting')rows('atomic_finance_groups').push({...rows('atomic_finance_groups')[0],id:randomUUID(),operation_id:retired.operation_id});
   if(mutation==='orphan_capital_restore')rows('owner_contribution_movements').push({...capital,id:randomUUID(),source_return_reversal_id:null});
   assert.throws(()=>verifyOwnerReturnSourceIntegrity(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message));
  }
  step='format';const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),output=formatOwnerReturnCandidateSource(envelope,head),manifest=JSON.parse(output.manifest);assert.equal(manifest.sourceCount,210);assert.equal(Object.keys(output.files).length,215);assert.equal(manifest.completeBackup,false);assert.equal(manifest.postingIntegrityVerified,false);assert.equal(manifest.completePortableExport,false);assert.equal(manifest.catalogRegistered,false);
  for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
  const escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString('utf8')),workbook=unzipSync(output.files['business_records.xlsx']),coverage=JSON.parse(Buffer.from(output.files['workbook_coverage.json']).toString('utf8'));assert.equal(coverage.sheets.length,213);
  for(const [index,source] of capture.sources.entries()){
   const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[name]).toString('utf8'),source.columns,escapes[name]),source.rows);
   const column=source.source==='crest.businesses'?'id':'business_id',count=(await admin.query('SELECT count(*)::int AS n FROM '+source.source+' WHERE '+column+'=$1',[business])).rows[0].n;assert.equal(source.rows.length,count,source.source);
   const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>{const value=row[column];return value===null||value.length<=32767?value:'Full value in '+name+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.';}));assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],source.source);
  }
  step='neutral-import';const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString('utf8'));
  for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_return_candidate_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}
  await assert.rejects(neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString('utf8')),error=>error.code==='42P06');await neutral.query('ROLLBACK');
  const proof={profile:manifest.profile,sourceCodeId:head,sourceTables:210,declaredPrivateSources:232,allPrivatePhysicalColumnsChecked:true,records:capture.recordCount,csvFiles:210,workbookSheets:213,files:215,allRowsCsvAndWorkbookExact:true,independentNeutralRowsExact:true,existingImportRefusedWithoutOverwrite:true,olderFundingFormatAndVerifiersRefused:true,normalFormatAdmitted:false,financialSourceProof:financial,financialMutationCases:13,wholeLedgerCapacityReplayed:false,expandedEncryptedRecoveryAccepted:false,completeBackup:false,realUseReady:false};await writeFile(directory+'/return-source-proof.json',JSON.stringify(proof,null,2)+'\n');await writeFile(directory+'/return-source-manifest.json',output.manifest);await writeFile(directory+'/return-source-candidate.zip',zipSync({...output.files,'candidate_manifest.json':Buffer.from(output.manifest)},{level:6}));return proof;
 }catch(error){const safe={checkStage:step,code:typeof error?.code==='string'&&/^[A-Z0-9_]{2,40}$/.test(error.code)?error.code:null,boundary:typeof error?.message==='string'&&/^[A-Z][A-Z0-9_]{1,100}$/.test(error.message)?error.message:null,constraint:typeof error?.constraint==='string'&&/^[a-z0-9_]{1,100}$/.test(error.constraint)?error.constraint:null};await writeFile(directory+'/return-source-failure.json',JSON.stringify(safe,null,2)+'\n');throw Object.assign(Error('OWNER_RETURN_SOURCE_NATIVE_CHECK_FAILED'),safe);}
}
