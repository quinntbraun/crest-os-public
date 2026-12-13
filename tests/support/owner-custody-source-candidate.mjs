import {verifyOwnerSettlementSourceIntegrity} from '../../src/bookkeeping/owner-settlement-source-integrity.ts';
import {verifyOwnerFundingSourceIntegrity} from '../../src/bookkeeping/owner-funding-source-integrity.ts';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {unzipSync,strFromU8,zipSync} from 'fflate';
import {captureOwnerCustodyCandidateSource,formatOwnerCustodyCandidateSource} from '../../src/bookkeeping/owner-custody-source.ts';
import {ownerFundingInstanceSourceInventory} from '../../src/tooling/owner-funding-source-inventory.ts';
import {captureOwnerFundingCandidateSource,formatOwnerFundingCandidateSource} from '../../src/bookkeeping/owner-funding-source.ts';
import {ownerFundingBusinessSourceInventory,ownerFundingSourceAdditions} from '../../src/bookkeeping/owner-funding-source-columns.ts';
import {ownerCustodyBusinessSourceInventory,ownerCustodySourceAdditions} from '../../src/bookkeeping/owner-custody-source-columns.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {currentBusinessInventoryForProfile,currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory.ts';
import {verifyFeeSourceIntegrity} from '../../src/bookkeeping/fee-source-integrity.ts';

const decode=value=>value.replace(/&(?:amp|lt|gt|quot|#13);/g,token=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#13;':'\r'}[token])).replace(/_x([0-9a-f]{4})_/gi,(_match,hex)=>String.fromCharCode(parseInt(hex,16)));
export function sheetRows(xml,width){
 assert(!/<f(?: |>)/.test(xml));const matrix=[];
 for(const match of xml.matchAll(/<row\b[^>]*\br="([0-9]+)"[^>]*>([\s\S]*?)<\/row>/g)){
  const index=Number(match[1])-1;assert.equal(index,matrix.length);const row=Array(width).fill(null),seen=new Set();
  for(const cell of match[2].matchAll(/<c\b([^>]*)><is><t\b[^>]*>([\s\S]*?)<\/t><\/is><\/c>/g)){
   assert(cell[1].includes('t="inlineStr"'));const ref=/\br="([A-Z]+)([0-9]+)"/.exec(cell[1]);assert(ref);assert.equal(Number(ref[2]),index+1);let column=0;for(const letter of ref[1])column=column*26+letter.charCodeAt(0)-64;column--;assert(column>=0&&column<width&&!seen.has(column));seen.add(column);row[column]=decode(cell[2]);
  }matrix.push(row);
 }return matrix;
}
export async function exerciseOwnerCustodySourceCandidate({sandbox,target,admin,business,directory,onStage,requireAllOwnerTables=true,vocabulary=11}){
 assert([11,12].includes(vocabulary));const expanded=vocabulary===12,inventory=expanded?ownerFundingBusinessSourceInventory:ownerCustodyBusinessSourceInventory,additions=expanded?[...ownerCustodySourceAdditions,...ownerFundingSourceAdditions]:ownerCustodySourceAdditions,captureSource=expanded?captureOwnerFundingCandidateSource:captureOwnerCustodyCandidateSource,formatSource=expanded?formatOwnerFundingCandidateSource:formatOwnerCustodyCandidateSource,count=expanded?208:205,prefix=expanded?'funding':'custody',schema=expanded?'crest_funding_candidate_source':'crest_custody_candidate_source';
 const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');
 assert.equal(inventory.length,count);assert.equal(additions.length,expanded?12:9);
 assert.equal(currentBusinessInventoryForProfile('crest.current-business-rows.v11'),undefined);assert.equal(currentBusinessBindingMatches('crest.current-business-rows.v11',151),false);
 for(const descriptor of additions)await assert.rejects(exporter.query('SELECT * FROM '+descriptor.source),error=>error.code==='42501');
 await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v'+vocabulary+'($1,$2,NULL,NULL,100)',[business,'crest.owner_settlements']),error=>error.code==='25001');
 if(expanded){
  assert.equal(ownerFundingInstanceSourceInventory.length,230);
  const tables=(await admin.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);
  assert.deepEqual(tables,ownerFundingInstanceSourceInventory.map(row=>row.source));
  for(const descriptor of ownerFundingInstanceSourceInventory){
   const columns=(await admin.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',[descriptor.source])).rows.map(row=>row.attname);
   assert.deepEqual([...columns].sort(),[...descriptor.columns,...descriptor.excluded].sort(),descriptor.source);
  }
  for(const descriptor of ownerFundingSourceAdditions)assert.equal((await admin.query("SELECT has_table_privilege('crest_backup_reader',$1,'SELECT') AS allowed",[descriptor.source])).rows[0].allowed,true);
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v11($1,$2,NULL,NULL,100)',[business,'crest.owner_settlements']),error=>error.code==='42501'&&error.message==='OWNER_FUNDING_SOURCE_VOCABULARY_REQUIRED');}finally{await exporter.query('ROLLBACK');}
 }
 onStage('custody-source-capture');await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 let envelope;try{
  envelope=await captureSource(business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});
  await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v'+vocabulary+'($1,$2,$3,NULL,100)',[business,'crest.owner_settlements','0'.repeat(64)]),error=>error.code==='22023');
 }finally{await exporter.query('ROLLBACK');}
 const capture=envelope.forRecoveryTools();assert.equal(capture.sources.length,count);
 let sourceProof;const feeRows=capture.sources.find(source=>source.source==='crest.receipt_embedded_fees').rows;
 {
 sourceProof=verifyFeeSourceIntegrity(capture);assert(feeRows.length>=2);assert.equal(sourceProof.receipts.feeReceipts,feeRows.length);assert.equal(sourceProof.receipts.positiveNetReceipts,feeRows.filter(row=>row.net_cents!=='0').length);assert.equal(sourceProof.receipts.zeroNetReceipts,feeRows.filter(row=>row.net_cents==='0').length);
 for(const change of ['net','lot','bank','receipt','audit','hash']){
  const changed=structuredClone(capture),rows=name=>changed.sources.find(source=>source.source==='crest.'+name||source.source===name).rows;
  const fee=rows('receipt_embedded_fees').find(row=>row.net_cents!=='0'),event=rows('financial_events').find(row=>row.payment_id===fee.payment_id),payment=rows('payments').find(row=>row.id===fee.payment_id),movement=rows('owner_custody_movements').find(row=>row.event_id===event.id),lot=rows('owner_custody_lots').find(row=>row.movement_id===movement.id),operation=rows('crest_private.operations').find(row=>row.operation_id===payment.operation_id);
  if(change==='net')movement.cents='89';if(change==='lot')lot.cents='89';
  if(change==='bank')rows('money_movements').push({...rows('money_movements')[0],id:randomUUID(),event_id:event.id,account_id:payment.account_id,signed_cents:fee.net_cents,evidence_id:movement.evidence_id});
  if(change==='receipt'){const result=JSON.parse(operation.result);result.custody.lotId=randomUUID();operation.result=JSON.stringify(result);}
  if(change==='audit')rows('crest_private.audit_events').find(row=>row.operation_id===operation.operation_id).hash_input='{}';
  if(change==='hash')rows('fee_components').find(row=>row.event_id===event.id).source_sha256='0'.repeat(64);
  assert.throws(()=>verifyFeeSourceIntegrity(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message));
 }
 }
 if(expanded){
  assert(sourceProof.ownerFundingCorrections.forwardCorrections>0&&sourceProof.ownerFundingCorrections.inverseCorrections>0&&sourceProof.ownerFundingCorrections.retiredOriginals>0);
  for(const mutation of ['amount','mapping','receipt','request_hash','audit','restored_link','restored_offset','restored_receipt','retired_epoch','retired_audit','retired_posting']){
   const changed=structuredClone(capture),rows=name=>changed.sources.find(source=>source.source===(name.startsWith('crest')?name:'crest.'+name)).rows;
   const forward=rows('owner_funding_corrections').find(c=>c.kind==='contribution_to_obligation'),inverse=rows('owner_funding_corrections').find(c=>c.kind==='obligation_to_contribution'&&rows('owner_contribution_movements').some(m=>m.source_correction_id===c.id)),op=rows('crest_private.operations').find(op=>op.operation_id===forward.operation_id),restored=rows('owner_contribution_movements').find(m=>m.source_correction_id===inverse.id),retired=rows('crest_private.operations').find(op=>op.command_type.endsWith('.retire')&&op.command_type.startsWith('finance.owner.funding_'));
   assert(forward&&inverse&&op&&restored&&retired);
   if(mutation==='amount')forward.cents=(BigInt(forward.cents)+1n).toString();
   if(mutation==='mapping'){const e=rows('financial_events').find(e=>e.owner_funding_correction_id===forward.id),j=rows('journal_entries').find(j=>j.event_id===e.id);rows('journal_lines').find(l=>l.entry_id===j.id).fixed_mapping_id=randomUUID();}
   if(mutation==='receipt'){const receipt=JSON.parse(op.result);receipt.reason='Synthetic changed original receipt';op.result=JSON.stringify(receipt);}
   if(mutation==='request_hash')op.payload_hash='0'.repeat(64);
   if(mutation==='audit')rows('crest_private.audit_events').find(a=>a.operation_id===op.operation_id).hash_input='{}';
   if(mutation==='restored_link')restored.restoration_of_id=randomUUID();
   if(mutation==='restored_offset')restored.offset_cents=(BigInt(restored.offset_cents)+1n).toString();
   if(mutation==='restored_receipt'){const op=rows('crest_private.operations').find(op=>op.operation_id===inverse.operation_id),receipt=JSON.parse(op.result);receipt.restoredSlices[0].originalMovementId=randomUUID();op.result=JSON.stringify(receipt);}
   if(mutation==='retired_epoch'){const receipt=JSON.parse(retired.result);receipt.reviewEpoch=randomUUID();retired.result=JSON.stringify(receipt);}
   if(mutation==='retired_audit')rows('crest_private.audit_events').find(a=>a.operation_id===retired.operation_id).delta='{}';
   if(mutation==='retired_posting')rows('atomic_finance_groups').push({...rows('atomic_finance_groups')[0],id:randomUUID(),operation_id:retired.operation_id});
   assert.throws(()=>verifyOwnerFundingSourceIntegrity(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message));
  }
 }
 if(expanded){
  assert(sourceProof.ownerSettlements.reimbursements>0&&sourceProof.ownerSettlements.capitalReturns>0&&sourceProof.ownerSettlements.retiredOriginals>0);
  for(const mutation of ['amount','journal','custody','funding','external','channel_owner','receipt','payload','audit','retirement','retirement_posting']){
   const changed=structuredClone(capture),rows=name=>changed.sources.find(source=>source.source===(name.startsWith('crest')?name:'crest.'+name)).rows;
   const s=rows('owner_settlements').find(s=>s.kind==='capital_return'),op=rows('crest_private.operations').find(op=>op.operation_id===s.operation_id),retired=rows('crest_private.operations').find(op=>['finance.owner.reimburse.retire','finance.owner.capital_return.retire'].includes(op.command_type));
   assert(s&&op&&retired);
   if(mutation==='amount')s.cents=(BigInt(s.cents)+1n).toString();
   if(mutation==='journal'){const e=rows('financial_events').find(e=>e.owner_settlement_id===s.id),j=rows('journal_entries').find(j=>j.event_id===e.id);rows('journal_lines').find(l=>l.entry_id===j.id&&l.debit_cents!=='0').debit_cents='999';}
   if(mutation==='custody'){const e=rows('financial_events').find(e=>e.owner_settlement_id===s.id),m=rows('owner_custody_movements').find(m=>m.event_id===e.id),x=rows('owner_custody_consumptions').find(x=>x.movement_id===m.id);x.offset_cents=(BigInt(x.offset_cents)+1n).toString();}
   if(mutation==='funding'){const x=rows('owner_contribution_consumptions').find(x=>x.settlement_id===s.id);x.cents=(BigInt(x.cents)+1n).toString();}
   if(mutation==='external'){const external=rows('owner_settlements').find(s=>s.flow==='external');assert(external);rows('external_money_evidence').find(x=>x.id===external.external_evidence_id).signed_cents='1';}
   if(mutation==='channel_owner')rows('money_channel_versions').find(v=>v.id===s.channel_version_id).owner_actor_id=randomUUID();
   if(mutation==='receipt'){const r=JSON.parse(op.result);r.reason='Synthetic changed settlement receipt';op.result=JSON.stringify(r);}
   if(mutation==='payload')op.payload_hash='0'.repeat(64);
   if(mutation==='audit')rows('crest_private.audit_events').find(a=>a.operation_id===op.operation_id).hash_input='{}';
   if(mutation==='retirement'){const r=JSON.parse(retired.result);r.reviewEpoch=randomUUID();retired.result=JSON.stringify(r);}
   if(mutation==='retirement_posting')rows('atomic_finance_groups').push({...rows('atomic_finance_groups')[0],id:randomUUID(),operation_id:retired.operation_id});
   assert.throws(()=>verifyOwnerSettlementSourceIntegrity(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message));
  }
 }
 const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),output=formatSource(envelope,head),manifest=JSON.parse(output.manifest);
 assert.equal(manifest.sourceCount,count);assert.equal(Object.keys(output.files).length,count+5);assert.equal(manifest.completeBackup,false);assert.equal(manifest.completePortableExport,false);assert.equal(manifest.postingIntegrityVerified,false);assert.equal(manifest.catalogRegistered,false);
 assert.throws(()=>JSON.stringify(envelope));assert.throws(()=>formatSource({...envelope},head));
 for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
 const escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString('utf8'));
 const workbook=unzipSync(output.files['business_records.xlsx']),coverage=JSON.parse(Buffer.from(output.files['workbook_coverage.json']).toString('utf8'));assert.equal(coverage.sheets.length,count+3);
 let ownerRows=0;
 for(const [index,source]of capture.sources.entries()){
  const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[name]).toString('utf8'),source.columns,escapes[name]),source.rows);
  const column=source.source==='crest.businesses'?'id':'business_id',actual=(await admin.query('SELECT count(*)::int AS n FROM '+source.source+' WHERE '+column+'=$1',[business])).rows[0].n;assert.equal(source.rows.length,actual,source.source);
  if(additions.some(item=>item.source===source.source)){if(requireAllOwnerTables)assert(actual>0,source.source);ownerRows+=actual;}
  const rows=sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>{const value=row[column];return value===null||value.length<=32767?value:'Full value in '+name+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.';}));
  assert.deepEqual(rows,[[...source.columns],...expected],source.source);
 }
 onStage('custody-source-neutral-import');const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString('utf8'));
 for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM '+schema+'."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}
 await assert.rejects(neutral.query(Buffer.from(output.files['neutral_reimport.sql']).toString('utf8')),error=>error.code==='42P06');await neutral.query('ROLLBACK');
 const result={profile:manifest.profile,sourceTables:count,newOwnerTables:additions.length,newOwnerRows:ownerRows,independentFeeSourcesVerified:true,feeSourceMutationCases:6,ownerFundingPostingSources:sourceProof.ownerFundingCorrections??null,ownerFundingMutationCases:expanded?11:0,ownerSettlementPostingSources:sourceProof.ownerSettlements??null,ownerSettlementMutationCases:expanded?11:0,feeReceipts:feeRows.length,unknownCustodyReferences:sourceProof?.receipts.unknownCustodyReferences??null,records:capture.recordCount,csvFiles:count,workbookSheets:count+3,files:count+5,allRowsCsvAndWorkbookExact:true,independentNeutralRowsExact:true,existingImportRefusedWithoutOverwrite:true,restrictedSnapshotAndScope:true,olderIncompleteVocabularyRefused:expanded,declaredPrivateSourceCount:expanded?230:227,privatePhysicalColumnsChecked:expanded,sourceCodeId:head,postingIntegrityVerified:false,completeBackup:false,normalFormatAdmitted:false,realUseReady:false};
 await writeFile(directory+'/'+prefix+'-source-proof.json',JSON.stringify(result,null,2)+'\n');await writeFile(directory+'/'+prefix+'-source-manifest.json',output.manifest);
 await writeFile(directory+'/'+prefix+'-source-candidate.zip',zipSync({...output.files,'candidate_manifest.json':Buffer.from(output.manifest)},{level:6}));return result;
}
