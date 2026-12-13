import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {unzipSync,strFromU8,zipSync} from 'fflate';
import {captureOwnerActualReturnCandidateSource,formatOwnerActualReturnCandidateSource} from '../../src/bookkeeping/owner-actual-return-source.ts';
import {captureOwnerOpeningCandidateSource,formatOwnerOpeningCandidateSource} from '../../src/bookkeeping/owner-opening-source.ts';
import {ownerActualReturnInstanceSourceInventory} from '../../src/tooling/owner-actual-return-source-inventory.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {sheetRows} from './owner-custody-source-candidate.mjs';
import {verifyOwnerActualReturnSourceIntegrity} from '../../src/bookkeeping/owner-actual-return-source-integrity.ts';
import {verifyOwnerActualReturnSourceCapacity,verifyOwnerOpeningSourceCapacity} from '../../src/bookkeeping/owner-return-source-capacity.ts';
import {verifyOwnerActualReturnRecoveryConsistency} from '../../src/bookkeeping/owner-actual-return-recovery-consistency.ts';
import {verifyOwnerOpeningRecoveryConsistency} from '../../src/bookkeeping/owner-opening-recovery-consistency.ts';
import {exerciseOwnerActualReturnNormalFormats} from './owner-actual-return-normal-formats.mjs';

export function exerciseOwnerActualReturnSourceIntegrity(capture){
 const result=verifyOwnerActualReturnSourceIntegrity(capture);assert.equal(result.actualReceipts,2);assert.equal(result.retiredOriginals,1);assert.equal(result.wholeLedgerCapacityReplayed,false);assert.equal(result.historicalAuthorizationVerified,false);assert.equal(result.externalCoverageVerified,false);assert.equal(result.completeBackup,false);
 for(const mutation of ['amount','confirmation','original','original_flow','channel_owner','mapping','external_amount','external_identity','duplicate_external_identity','new_capital','new_custody','journal','receipt','payload','audit','range_overlap','retired_epoch','retired_audit','retired_posting','orphan_source','orphan_lot','event_source','cross_business']){
  const changed=structuredClone(capture),rows=name=>changed.sources.find(source=>source.source===(name.startsWith('crest')?name:'crest.'+name)).rows,c=rows('owner_actual_capital_returns')[0],other=rows('owner_actual_capital_returns')[1],op=rows('crest_private.operations').find(row=>row.operation_id===c.operation_id),retired=rows('crest_private.operations').find(row=>row.command_type==='finance.owner.actual_capital_return.retire'),event=rows('financial_events').find(row=>row.owner_actual_capital_return_id===c.id),external=rows('external_money_evidence').find(row=>row.id===c.external_evidence_id);assert(c&&other&&op&&retired&&event&&external);
  if(mutation==='amount')c.cents='2';if(mutation==='confirmation')c.confirmed_contribution='false';if(mutation==='original')c.original_settlement_id=randomUUID();if(mutation==='original_flow')rows('owner_settlements').find(row=>row.id===c.original_settlement_id).flow='noncash_designation';
  if(mutation==='channel_owner')rows('money_channel_versions').find(row=>row.id===c.channel_version_id).owner_actor_id=randomUUID();if(mutation==='mapping')c.contribution_mapping_id=randomUUID();if(mutation==='external_amount')external.signed_cents='-1';if(mutation==='external_identity')external.raw_reference='Changed retained transfer';if(mutation==='duplicate_external_identity')rows('external_money_evidence').push({...external,id:randomUUID()});
  if(mutation==='new_capital')rows('owner_contribution_lots').find(row=>row.id===c.contribution_lot_id).cents='2';if(mutation==='new_custody')rows('owner_custody_lots').find(row=>row.id===c.custody_lot_id).movement_id=randomUUID();
  if(mutation==='journal'){const entry=rows('journal_entries').find(row=>row.event_id===event.id);rows('journal_lines').find(row=>row.entry_id===entry.id&&row.credit_cents==='1').account_id=randomUUID();}
  if(mutation==='receipt'){const result=JSON.parse(op.result);result.reason='Changed receipt';op.result=JSON.stringify(result);}if(mutation==='payload')op.payload_hash='0'.repeat(64);if(mutation==='audit')rows('crest_private.audit_events').find(row=>row.operation_id===op.operation_id).hash_input='{}';
  if(mutation==='range_overlap'){c.custody_slices=other.custody_slices;c.contribution_slices=other.contribution_slices;}
  if(mutation==='retired_epoch'){const result=JSON.parse(retired.result);result.originalEpoch=randomUUID();retired.result=JSON.stringify(result);}if(mutation==='retired_audit')rows('crest_private.audit_events').find(row=>row.operation_id===retired.operation_id).event_hash='0'.repeat(64);if(mutation==='retired_posting')rows('atomic_finance_groups').push({...rows('atomic_finance_groups')[0],id:randomUUID(),operation_id:retired.operation_id});
  if(mutation==='orphan_source')rows('owner_actual_capital_returns').splice(0,1);if(mutation==='orphan_lot')rows('owner_contribution_lots').push({...rows('owner_contribution_lots').find(row=>row.id===c.contribution_lot_id),id:randomUUID(),event_id:rows('financial_events').find(row=>row.owner_settlement_id===c.original_settlement_id).id});if(mutation==='event_source')event.owner_actual_capital_return_id=null;if(mutation==='cross_business')c.business_id=randomUUID();
  assert.throws(()=>verifyOwnerActualReturnSourceIntegrity(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message),mutation);
 }
 return result;
}

export function exerciseOwnerActualReturnSourceCapacity(capture){
 const result=verifyOwnerActualReturnSourceCapacity(capture);assert.equal(result.funding.availableContributionCents,'5');assert.equal(result.funding.unpaidObligationCents,'94');assert.equal(result.custodyAvailableCents,'99');assert.equal(result.journalControlBalancesMatched,true);assert.equal(result.personalAccountBalanceVerified,false);assert.equal(result.completeBackup,false);assert.throws(()=>verifyOwnerOpeningSourceCapacity(capture));
 const receipts=capture.sources.find(source=>source.source==='crest.owner_actual_capital_returns').rows,original=receipts[0].original_settlement_id;assert.equal(result.funding.capitalReturns.find(row=>row.id===original).remainingReversibleCents,'0');assert.deepEqual(result.funding.contributions.filter(row=>receipts.some(c=>c.contribution_lot_id===row.id)).map(row=>row.availableCents).sort(),['0','1']);
 for(const mutation of ['opening_custody_lot','later_consumption','custody_control','capital_control']){
  const changed=structuredClone(capture),rows=name=>changed.sources.find(source=>source.source==='crest.'+name).rows;
  if(mutation==='opening_custody_lot')rows('owner_custody_lots').find(row=>row.cents==='100').cents='101';
  if(mutation==='later_consumption'){const newLots=rows('owner_actual_capital_returns').map(row=>row.custody_lot_id);rows('owner_custody_consumptions').find(row=>newLots.includes(row.lot_id)).offset_cents='1';}
  if(mutation==='custody_control'){const lot=rows('owner_custody_lots').find(row=>row.cents==='100'),movement=rows('owner_custody_movements').find(row=>row.id===lot.movement_id);rows('journal_lines').find(row=>row.account_id===movement.account_id&&row.debit_cents==='100').debit_cents='101';}
  if(mutation==='capital_control')rows('journal_lines').find(row=>row.credit_cents==='6').credit_cents='7';
  // These preserve the actual-receipt source records; independent replay must
  // additionally reject the inconsistent old custody/control records.
  verifyOwnerActualReturnSourceIntegrity(changed);assert.throws(()=>verifyOwnerActualReturnSourceCapacity(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message),mutation);
 }
 return result;
}

export function exerciseOwnerActualReturnRecoveryConsistency(capture){
 const proof=verifyOwnerActualReturnRecoveryConsistency(capture);assert.equal(proof.sourceConsistencyVerified,true);assert.equal(proof.actualReceipts.actualReceipts,2);assert.equal(proof.ownerCapacity.journalControlBalancesMatched,true);assert.equal(proof.completeBackup,false);assert.throws(()=>verifyOwnerOpeningRecoveryConsistency(capture));
 for(const command of ['finance.owner.funding_restore','finance.owner.capital_return','finance.owner.capital_return_reversal']){const changed=structuredClone(capture),operations=changed.sources.find(row=>row.source==='crest_private.operations').rows,op=operations.find(row=>row.command_type===command);assert(op,command);op.payload_hash='0'.repeat(64);verifyOwnerActualReturnSourceIntegrity(changed);assert.throws(()=>verifyOwnerActualReturnRecoveryConsistency(changed),error=>error instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(error.message),command);}
 return proof;
}

export async function exerciseOwnerActualReturnCandidateSource({sandbox,target,admin,business,directory,owner,web}){
 const tables=(await admin.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);assert.deepEqual(tables,ownerActualReturnInstanceSourceInventory.map(row=>row.source));
 for(const descriptor of ownerActualReturnInstanceSourceInventory){const columns=(await admin.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',[descriptor.source])).rows.map(row=>row.attname);assert.deepEqual([...columns].sort(),[...descriptor.columns,...descriptor.excluded].sort(),descriptor.source);}
 const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');await assert.rejects(exporter.query('SELECT * FROM crest.owner_actual_capital_returns'),error=>error.code==='42501');
 assert.equal((await admin.query("SELECT has_function_privilege('crest_export','crest_commands.business_source_page_v15(uuid,text,text,text[],integer)','EXECUTE') AS allowed")).rows[0].allowed,true);
 await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v15($1,$2,NULL,NULL,100)',[business,'crest.owner_actual_capital_returns']),error=>error.code==='25001');
 await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');try{await assert.rejects(captureOwnerOpeningCandidateSource(business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{}),error=>error.code==='42501');}finally{await exporter.query('ROLLBACK');}
 await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');let envelope;
 try{envelope=await captureOwnerActualReturnCandidateSource(business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_v15($1,$2,$3,NULL,100)',[business,'crest.owner_actual_capital_returns','0'.repeat(64)]),error=>error.code==='22023');}finally{await exporter.query('ROLLBACK');}
 const capture=envelope.forRecoveryTools(),head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),output=formatOwnerActualReturnCandidateSource(envelope,head),manifest=JSON.parse(output.manifest);assert.equal(capture.sources.length,211);assert.equal(manifest.sourceCount,211);assert.equal(Object.keys(output.files).length,216);assert.equal(manifest.catalogRegistered,false);assert.equal(manifest.postingIntegrityVerified,false);assert.equal(manifest.completeBackup,false);assert.equal(manifest.completePortableExport,false);
 assert.throws(()=>JSON.stringify(envelope));assert.throws(()=>formatOwnerActualReturnCandidateSource({...envelope},head));assert.throws(()=>formatOwnerOpeningCandidateSource(envelope,head));
 for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
 const escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString()),workbook=unzipSync(output.files['business_records.xlsx']),coverage=JSON.parse(Buffer.from(output.files['workbook_coverage.json']).toString());assert.equal(coverage.sheets.length,214);
 const receipts=capture.sources.find(source=>source.source==='crest.owner_actual_capital_returns').rows;assert.equal(receipts.length,2);
 const sourceIntegrity=exerciseOwnerActualReturnSourceIntegrity(capture);
 const ownerCapacity=exerciseOwnerActualReturnSourceCapacity(capture);
 const recoveryConsistency=exerciseOwnerActualReturnRecoveryConsistency(capture);
 for(const [index,source]of capture.sources.entries()){
  const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[name]).toString(),source.columns,escapes[name]),source.rows,source.source);
  const column=source.source==='crest.businesses'?'id':'business_id',count=(await admin.query('SELECT count(*)::int AS n FROM '+source.source+' WHERE '+column+'=$1',[business])).rows[0].n;assert.equal(source.rows.length,count,source.source);
  const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>{const value=row[column];return value===null||value.length<=32767?value:'Full value in '+name+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.';}));assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],source.source);
 }
 const neutral=await sandbox.connect(await sandbox.database()),sql=Buffer.from(output.files['neutral_reimport.sql']).toString();await neutral.query(sql);
 for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_actual_return_candidate_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}
 await assert.rejects(neutral.query(sql),error=>error.code==='42P06');await neutral.query('ROLLBACK');
 const normalFormats=await exerciseOwnerActualReturnNormalFormats({sandbox,target,business,owner,web,heldCapture:capture,appReleaseId:head,directory});
 const proof={sourceCodeId:head,businessSources:211,privateSources:233,records:capture.recordCount,actualReceipts:receipts.length,sourceIntegrity,ownerCapacity,recoveryConsistency,normalFormats,allPrivatePhysicalColumnsChecked:true,allBusinessCsvRowsExact:true,allWorkbookRowsExact:true,independentNeutralRowsExact:true,existingNeutralImportRefusesOverwrite:true,olderIncompleteVocabularyRefused:true,consistentReadOnlySnapshotRequired:true,normalFormatAdmitted:true,normalRuntimeAdmitted:false,postingIntegrityVerified:false,completeBackup:false,productionActivation:false};
 await writeFile(directory+'/actual-return-source-capture.json',JSON.stringify(capture)+'\n');await writeFile(directory+'/actual-return-source-proof.json',JSON.stringify(proof,null,2)+'\n');await writeFile(directory+'/actual-return-source-candidate.zip',zipSync({...output.files,'candidate_manifest.json':Buffer.from(output.manifest)},{level:6}));return proof;
}
