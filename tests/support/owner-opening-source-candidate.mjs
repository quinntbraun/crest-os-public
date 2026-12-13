import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {unzipSync,strFromU8,zipSync} from 'fflate';
import {captureOwnerOpeningCandidateSource,formatOwnerOpeningCandidateSource} from '../../src/bookkeeping/owner-opening-source.ts';
import {captureOwnerReturnCandidateSource,formatOwnerReturnCandidateSource} from '../../src/bookkeeping/owner-return-source.ts';
import {ownerOpeningBusinessSourceInventory} from '../../src/bookkeeping/owner-opening-source-columns.ts';
import {ownerReturnSourceAdditions} from '../../src/bookkeeping/owner-return-source-columns.ts';
import {ownerOpeningInstanceSourceInventory} from '../../src/tooling/owner-opening-source-inventory.ts';
import {verifyOwnerOpeningReturnSourceIntegrity,verifyOwnerReturnSourceIntegrity} from '../../src/bookkeeping/owner-return-source-integrity.ts';
import {verifyOwnerOpeningSourceCapacity} from '../../src/bookkeeping/owner-return-source-capacity.ts';
import {verifyOwnerFundingSourceIntegrity} from '../../src/bookkeeping/owner-funding-source-integrity.ts';
import {verifyOwnerSettlementSourceIntegrity} from '../../src/bookkeeping/owner-settlement-source-integrity.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {currentBusinessInventoryForProfile} from '../../src/security/current-business-source-inventory.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
export async function exerciseOwnerOpeningSourceCandidate({sandbox,target,admin,business,directory}){
 let step='migration';
 try{
  await sandbox.applyHeldSql(admin,await readFile('planning/proposals/20270510040000_opening_owner_source_vocabulary.sql','utf8'));
  step='private-inventory';assert.equal(ownerOpeningBusinessSourceInventory.length,210);assert.equal(ownerOpeningInstanceSourceInventory.length,232);
  const tables=(await admin.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);assert.deepEqual(tables,ownerOpeningInstanceSourceInventory.map(row=>row.source));
  for(const descriptor of ownerOpeningInstanceSourceInventory){const columns=(await admin.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',[descriptor.source])).rows.map(row=>row.attname);assert.deepEqual([...columns].sort(),[...descriptor.columns,...descriptor.excluded].sort(),descriptor.source);}
  const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');assert.equal(currentBusinessInventoryForProfile('crest.owner-opening-business-candidate.v1'),undefined);
  for(const descriptor of ownerReturnSourceAdditions){await assert.rejects(exporter.query('SELECT * FROM '+descriptor.source),error=>error.code==='42501');assert.equal((await admin.query("SELECT has_table_privilege('crest_backup_reader',$1,'SELECT') AS allowed",[descriptor.source])).rows[0].allowed,true);}
  await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v14($1,$2,NULL,NULL,100)',[business,'crest.owner_capital_return_reversals']),error=>error.code==='25001');
  step='older-format-refusal';await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');try{await assert.rejects(captureOwnerReturnCandidateSource(business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{}),error=>error.code==='42501'&&error.message==='OWNER_OPENING_SOURCE_VOCABULARY_REQUIRED');}finally{await exporter.query('ROLLBACK');}
  step='capture';await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');let envelope;try{envelope=await captureOwnerOpeningCandidateSource(business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});}finally{await exporter.query('ROLLBACK');}
  const capture=envelope.forRecoveryTools();assert.equal(capture.sources.length,210);assert.throws(()=>JSON.stringify(envelope));assert.throws(()=>formatOwnerReturnCandidateSource(envelope,'a'.repeat(40)));assert.throws(()=>verifyOwnerFundingSourceIntegrity(capture));assert.throws(()=>verifyOwnerSettlementSourceIntegrity(capture));
  // Synthetic declared business rows only; retained privately for offline failure diagnosis.
  await writeFile(directory+'/opening-source-capture.json',JSON.stringify(capture)+'\n');
  step='independent-source-proof';const financial=verifyOwnerOpeningReturnSourceIntegrity(capture),capacity=verifyOwnerOpeningSourceCapacity(capture);assert.equal(capacity.journalControlBalancesMatched,true);assert.throws(()=>verifyOwnerReturnSourceIntegrity(capture));assert.equal(financial.corrections,3);assert.equal(financial.retiredOriginals,1);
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
   assert.throws(()=>verifyOwnerOpeningReturnSourceIntegrity(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message));
  }
  step='opening-source-mutations';
  for(const mutation of ['root_owner','root_amount','root_component','opening_evidence','opening_debit','opening_receipt','opening_audit','opening_approval']){
   const changed=structuredClone(capture),rows=name=>changed.sources.find(s=>s.source===(name.startsWith('crest')?name:'crest.'+name)).rows,root=rows('owner_obligations').find(r=>r.source_opening_component_id!==null),component=rows('opening_posted_components').find(c=>c.id===root.source_opening_component_id),cutover=rows('opening_cutovers').find(c=>c.id===component.cutover_id),op=rows('crest_private.operations').find(o=>o.operation_id===cutover.operation_id);
   if(mutation==='root_owner')root.owner_actor_id=randomUUID();if(mutation==='root_amount')root.cents=(BigInt(root.cents)+1n).toString();if(mutation==='root_component')root.source_opening_component_id=randomUUID();
   if(mutation==='opening_evidence'){const basis=JSON.parse(component.basis);basis.source.detail.ownerId=randomUUID();component.basis=JSON.stringify(basis);}
   if(mutation==='opening_debit')rows('journal_lines').find(l=>l.owner_opening_obligation_id!==null).owner_opening_obligation_id=randomUUID();
   if(mutation==='opening_receipt'){const receipt=JSON.parse(op.result);receipt.planSha256='0'.repeat(64);op.result=JSON.stringify(receipt);}
   if(mutation==='opening_audit')rows('crest_private.audit_events').find(a=>a.id===cutover.audit_event_id).hash_input='{}';
   if(mutation==='opening_approval')rows('opening_journal_approvals').find(a=>a.id===cutover.approval_id).source_material_sha256='0'.repeat(64);
   assert.throws(()=>verifyOwnerOpeningReturnSourceIntegrity(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message));
  }
  step='capacity-mutations';for(const mutation of ['capital_control','custody_control','derived_restore']){const changed=structuredClone(capture),rows=name=>changed.sources.find(s=>s.source==='crest.'+name).rows;
   if(mutation==='capital_control'){const account=rows('accounts').find(a=>a.code==='3100'),line=rows('journal_lines').find(l=>l.account_id===account.id&&l.credit_cents!=='0');line.credit_cents=(BigInt(line.credit_cents)+1n).toString();}
   if(mutation==='custody_control'){const account=rows('accounts').find(a=>a.control_kind==='owner_custody'),line=rows('journal_lines').find(l=>l.account_id===account.id&&l.debit_cents!=='0');line.debit_cents=(BigInt(line.debit_cents)+1n).toString();}
   if(mutation==='derived_restore')rows('owner_custody_range_movements').find(r=>r.kind==='restore').offset_cents='9223372036854775807';
   assert.throws(()=>verifyOwnerOpeningSourceCapacity(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message));
  }
  step='format';const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),output=formatOwnerOpeningCandidateSource(envelope,head),manifest=JSON.parse(output.manifest);assert.equal(manifest.sourceCount,210);assert.equal(Object.keys(output.files).length,215);assert.equal(manifest.completeBackup,false);assert.equal(manifest.postingIntegrityVerified,false);assert.equal(manifest.completePortableExport,false);assert.equal(manifest.catalogRegistered,false);
  for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
  const escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString('utf8')),workbook=unzipSync(output.files['business_records.xlsx']),coverage=JSON.parse(Buffer.from(output.files['workbook_coverage.json']).toString('utf8'));assert.equal(coverage.sheets.length,213);
  for(const [index,source] of capture.sources.entries()){
   const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[name]).toString('utf8'),source.columns,escapes[name]),source.rows);
   const column=source.source==='crest.businesses'?'id':'business_id',count=(await admin.query('SELECT count(*)::int AS n FROM '+source.source+' WHERE '+column+'=$1',[business])).rows[0].n;assert.equal(source.rows.length,count,source.source);
   const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>{const value=row[column];return value===null||value.length<=32767?value:'Full value in '+name+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.';}));assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],source.source);
  }
  step='neutral-import';const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString('utf8'));
  for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_opening_owner_candidate_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}
  await assert.rejects(neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString('utf8')),error=>error.code==='42P06');await neutral.query('ROLLBACK');
  const proof={profile:manifest.profile,sourceCodeId:head,sourceTables:210,declaredPrivateSources:232,allPrivatePhysicalColumnsChecked:true,records:capture.recordCount,csvFiles:210,workbookSheets:213,files:215,allRowsCsvAndWorkbookExact:true,independentNeutralRowsExact:true,existingImportRefusedWithoutOverwrite:true,olderFundingFormatAndVerifiersRefused:true,normalFormatAdmitted:false,financialSourceProof:financial,financialMutationCases:21,capacityMutationCases:3,capacityProof:capacity,wholeLedgerCapacityReplayed:true,expandedEncryptedRecoveryAccepted:false,completeBackup:false,realUseReady:false};await writeFile(directory+'/opening-source-proof.json',JSON.stringify(proof,null,2)+'\n');await writeFile(directory+'/opening-source-manifest.json',output.manifest);await writeFile(directory+'/opening-source-candidate.zip',zipSync({...output.files,'candidate_manifest.json':Buffer.from(output.manifest)},{level:6}));return proof;
 }catch(error){const safe={checkStage:step,code:typeof error?.code==='string'&&/^[A-Z0-9_]{2,40}$/.test(error.code)?error.code:null,boundary:typeof error?.message==='string'&&/^[A-Z][A-Z0-9_]{1,100}$/.test(error.message)?error.message:null,constraint:typeof error?.constraint==='string'&&/^[a-z0-9_]{1,100}$/.test(error.constraint)?error.constraint:null};await writeFile(directory+'/opening-source-failure.json',JSON.stringify(safe,null,2)+'\n');throw Object.assign(Error('OWNER_OPENING_SOURCE_NATIVE_CHECK_FAILED'),safe);}
}
