import {exerciseFee150Portable} from './fee150-portable.mjs';
import {verifyReceiptFeeSourceIntegrity} from '../../src/bookkeeping/receipt-fee-source-integrity.ts';
import {verifyFeeLedgerSourceIntegrity} from '../../src/bookkeeping/fee-ledger-source-integrity.ts';
import {verifyFeeSourceHashes,feeSourceJsonb,feeSourceSqlRow} from '../../src/bookkeeping/fee-source-hashes.ts';
// Candidate-only bounded source transport. Does not admit an export format or release.
import assert from 'node:assert/strict';
import {currentBusinessSourceInventoryFees,currentBusinessSourceInventoryOpeningTransfers,currentBusinessInventoryForProfile} from '../../src/security/current-business-source-inventory.ts';
import {feeSourceAdditions,feeSourceExtensions} from '../../src/bookkeeping/fee-source-columns.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
export async function exerciseFee150Sources({sandbox,target,admin}){
 assert.equal(currentBusinessSourceInventoryFees.length,196);
 assert.equal(currentBusinessSourceInventoryOpeningTransfers.length,193);
 // Candidate format vocabulary remains exact; it does not register a release.
 assert.equal(currentBusinessInventoryForProfile('crest.current-business-rows.v10'),currentBusinessSourceInventoryFees);
 assert.equal(currentBusinessInventoryForProfile('crest.current-business-rows.v11'),undefined);
 const businesses=(await admin.query('SELECT DISTINCT business_id FROM crest.fee_components ORDER BY business_id')).rows;
 assert(businesses.length>=3);
 const exporter=await sandbox.connect(target);
 await exporter.query('SET ROLE crest_export');
 const sql='SELECT crest_commands.business_source_page_v10($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page';
 await assert.rejects(exporter.query(sql,[businesses[0].business_id,'crest.fee_components',null,null,2]),{code:'25001'});
 for(const descriptor of feeSourceAdditions)await assert.rejects(exporter.query('SELECT * FROM '+descriptor.source),{code:'42501'});
 let exportedFeeRows=0,pages=0,embeddedHashes=0,standaloneHashes=0,ledgerAttributions=0,ledgerStandalone=0,ledgerRetirements=0,feeReceiptProofs=0,feeReceiptPositive=0,feeReceiptZero=0,feeReceiptUnknown=0,feeReceiptTips=0;const portable=[],receiptMutationCoverage=new Set();
 try{
  for(const {business_id:business}of businesses){
   await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   let snapshot=null,observed=null;const captured=[];
   for(const descriptor of currentBusinessSourceInventoryFees){
    let cursor=null,previous=null,rows=[],types,primaryKey;
    do{
     const page=(await exporter.query(sql,[business,descriptor.source,snapshot,cursor,2])).rows[0].page;
     pages++;types=page.types;primaryKey=page.primaryKey;assert.equal(page.schemaVersion,1);assert.equal(page.businessId,business);assert.equal(page.source,descriptor.source);assert.deepEqual(page.columns,descriptor.columns);
     assert.deepEqual(Object.keys(page.types).sort(),[...descriptor.columns].sort());
     assert(page.primaryKey.length>0&&page.primaryKey.every(key=>descriptor.columns.includes(key)));
     if(snapshot===null){snapshot=page.snapshotToken;observed=page.observedAt;}
     assert.equal(page.snapshotToken,snapshot);assert.equal(page.observedAt,observed);assert(page.rows.length<=2);
     for(const row of page.rows){
      assert.deepEqual(Object.keys(row).sort(),[...descriptor.columns].sort());
      assert(Object.values(row).every(value=>value===null||typeof value==='string'));
      assert.equal(descriptor.source==='crest.businesses'?row.id:row.business_id,business);
      const key=page.primaryKey.map(column=>row[column]);assert(key.every(value=>typeof value==='string'));
      if(previous!==null)assert(compareSourceKeys(previous,key)<0);previous=key;rows.push(row);
     }
     cursor=page.nextCursor;
     if(cursor!==null){assert.equal(page.rows.length,2);assert.deepEqual(cursor,previous);}
    }while(cursor!==null);
    captured.push({source:descriptor.source,columns:descriptor.columns,types,primaryKey,rows});
    if(feeSourceAdditions.some(item=>item.source===descriptor.source)||feeSourceExtensions.some(item=>item.source===descriptor.source)){
     const expected=Number((await admin.query('SELECT count(*)::text AS count FROM '+descriptor.source+' WHERE business_id=$1',[business])).rows[0].count);
     assert.equal(rows.length,expected);
     if(feeSourceAdditions.some(item=>item.source===descriptor.source))exportedFeeRows+=rows.length;
    }
   }
   const capture={businessId:business,sources:captured},proof=verifyFeeSourceHashes(capture);embeddedHashes+=proof.embeddedHashes;standaloneHashes+=proof.standaloneHashes;assert.equal(proof.fullPostingProof,false);
   const receiptProof=verifyReceiptFeeSourceIntegrity(capture);feeReceiptProofs+=receiptProof.feeReceipts;feeReceiptPositive+=receiptProof.positiveNetReceipts;feeReceiptZero+=receiptProof.zeroNetReceipts;feeReceiptUnknown+=receiptProof.unknownBankReferences;feeReceiptTips+=receiptProof.tipReceipts;
   if(receiptProof.feeReceipts>0)for(const change of ['gross','fee','net','fundingRoot','partition','heldLiability','tipTax','operationDigest','originalReceipt','audit','bankMovement','feeJournal','zeroEnvelope','missingFee','duplicateReview']){
    const changed=structuredClone(capture),find=name=>changed.sources.find(source=>source.source===name),fee=find('crest.receipt_embedded_fees').rows.find(f=>change==='bankMovement'?f.net_cents!=='0':change==='heldLiability'?find('crest.financial_events').rows.some(e=>e.payment_id===f.payment_id&&find('crest.customer_fund_lots').rows.some(l=>l.receipt_event_id===e.id)):true);if(!fee)continue;
    const payment=find('crest.payments').rows.find(row=>row.id===fee.payment_id),event=find('crest.financial_events').rows.find(row=>row.payment_id===payment.id),op=find('crest_private.operations').rows.find(row=>row.operation_id===payment.operation_id),root=find('crest.funding_origins').rows.find(row=>row.payment_id===payment.id);
    if(change==='gross')payment.gross_cents=String(BigInt(payment.gross_cents)+1n);
    if(change==='fee')fee.cents=String(BigInt(fee.cents)+1n);
    if(change==='net')fee.net_cents=String(BigInt(fee.net_cents)+1n);
    if(change==='fundingRoot')root.cents=String(BigInt(root.cents)+1n);
    if(change==='partition')find('crest.funding_partitions').rows.find(row=>row.origin_id===root.id).first_cent='2';
    if(change==='heldLiability')find('crest.customer_fund_lots').rows.find(row=>row.receipt_event_id===event.id).original_cents='1';
    if(change==='tipTax'){const tip=find('crest.tip_realizations').rows.find(row=>find('crest.financial_events').rows.some(e=>e.tip_realization_id===row.id&&find('crest.receipt_embedded_fees').rows.some(f=>f.payment_id===e.payment_id)));if(!tip)continue;tip.tax_cents='0';}
    if(change==='operationDigest')op.payload_hash='0'.repeat(64);
    if(change==='originalReceipt')op.result='{}';
    if(change==='audit')find('crest_private.audit_events').rows.find(row=>row.operation_id===op.operation_id).event_hash='0'.repeat(64);
    if(change==='bankMovement')find('crest.money_movements').rows.find(row=>row.event_id===event.id).signed_cents='1';
    if(change==='feeJournal'){const journal=find('crest.journal_entries').rows.find(row=>row.event_id===event.id);find('crest.journal_lines').rows.find(row=>row.entry_id===journal.id&&row.purpose==='receipt_fee').debit_cents='1';}
    if(change==='zeroEnvelope'){const envelope=find('crest.external_money_evidence').rows.find(row=>row.signed_cents==='0');if(!envelope)continue;envelope.zero_net_receipt_payment_id=envelope.zero_net_receipt_payment_id===payment.id?find('crest.payments').rows.find(row=>row.id!==payment.id).id:payment.id;}
    if(change==='missingFee')find('crest.receipt_embedded_fees').rows.shift();
    if(change==='duplicateReview'){const unknown=find('crest.receipt_embedded_fees').rows.find(f=>f.net_cents!=='0'&&find('crest.financial_events').rows.some(e=>e.payment_id===f.payment_id&&find('crest.money_movements').rows.some(m=>m.event_id===e.id&&m.evidence_id===null)));if(!unknown)continue;const p=find('crest.payments').rows.find(row=>row.id===unknown.payment_id);assert(p.distinct_reason);p.distinct_reason=null;}
    assert.throws(()=>verifyReceiptFeeSourceIntegrity(changed),error=>error instanceof Error&&/^(RECEIPT_FEE_SOURCE_INTEGRITY_REQUIRED|FEE_SOURCE_HASH_REQUIRED|DIRECT_RECEIPT_FEE_REVIEW_REQUIRED|FINANCE_ACCOUNT_REVIEW_REQUIRED|FINANCE_CENT_ALLOCATION_REVIEW_REQUIRED)$/.test(error.message),change);receiptMutationCoverage.add(change);
   }
   const ledger=verifyFeeLedgerSourceIntegrity(capture);ledgerAttributions+=ledger.embeddedAttributions;ledgerStandalone+=ledger.standaloneFees;ledgerRetirements+=ledger.retirements;assert.equal(ledger.fullFeePostingProof,false);
   for(const change of ['operationHash','receipt','auditHash','remaining','bankJournal','bankMovement','orphanComponent','missingOperation','missingRetirementAudit']){
    const changed=structuredClone(capture),find=name=>changed.sources.find(source=>source.source===name),component=find('crest.fee_components').rows.find(row=>row.mode==='embedded'),op=find('crest_private.operations').rows.find(row=>row.operation_id===component.operation_id),fee=find('crest.money_account_fees').rows[0];assert(fee);
    if(change==='operationHash')op.payload_hash='0'.repeat(64);
    if(change==='receipt')op.result='{}';
    if(change==='auditHash')find('crest_private.audit_events').rows.find(row=>row.operation_id===op.operation_id).event_hash='0'.repeat(64);
    if(change==='remaining')component.expected_remaining_cents=String(BigInt(component.expected_remaining_cents)+1n);
    if(change==='bankJournal')find('crest.journal_lines').rows.find(row=>row.money_account_fee_id===fee.id&&row.purpose==='money_account_fee_money').credit_cents='1';
    if(change==='bankMovement')find('crest.money_movements').rows.find(row=>row.money_account_fee_id===fee.id).signed_cents='-1';
    if(change==='orphanComponent')find('crest.fee_components').rows=find('crest.fee_components').rows.filter(row=>row.id!==component.id);
    if(change==='missingOperation')find('crest_private.operations').rows=find('crest_private.operations').rows.filter(row=>row.operation_id!==op.operation_id);
    if(change==='missingRetirementAudit'){const retirement=find('crest_private.operations').rows.find(row=>row.command_type==='finance.money_account_fee.retire'||row.command_type==='finance.fee.attribute_retire');if(!retirement)continue;find('crest_private.audit_events').rows=find('crest_private.audit_events').rows.filter(row=>row.operation_id!==retirement.operation_id);}
    assert.throws(()=>verifyFeeLedgerSourceIntegrity(changed),error=>error instanceof Error&&/^(FEE_LEDGER_SOURCE_INTEGRITY_REQUIRED|FEE_SOURCE_HASH_REQUIRED|FEE_ATTRIBUTION_REVIEW_REQUIRED|MONEY_ACCOUNT_FEE_COMMAND_REVIEW_REQUIRED)$/.test(error.message),change);
   }
   for(const change of ['digest','integerType','sourceTimestamp','capacity']){
    const changed=structuredClone(capture),find=name=>changed.sources.find(source=>source.source===name),component=find('crest.fee_components').rows.find(row=>row.mode==='embedded');assert(component);
    const event=find('crest.financial_events').rows.find(row=>row.id===component.event_id);
    if(change==='digest')component.source_sha256='0'.repeat(64);
    if(change==='integerType')find('crest.financial_events').types.event_sequence='text';
    if(change==='sourceTimestamp')event.posted_at=event.posted_at.slice(0,-2)+(event.posted_at.at(-2)==='9'?'8':'9')+'Z';
    if(change==='capacity')component.cents='9223372036854775807';
    assert.throws(()=>verifyFeeSourceHashes(changed),{message:'FEE_SOURCE_HASH_REQUIRED'});
   }
   portable.push(await exerciseFee150Portable({sandbox,exporter,business,raw:capture}));
   await exporter.query('COMMIT');
  }
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await assert.rejects(exporter.query(sql,[businesses[0].business_id,'crest_private.provider_sessions',null,null,2]),{code:'22023'});
  await exporter.query('ROLLBACK');
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await assert.rejects(exporter.query(sql,[businesses[0].business_id,'crest.fee_components','0'.repeat(64),null,2]),{code:'22023'});
  await exporter.query('ROLLBACK');
 }finally{await exporter.query('ROLLBACK');}
 assert(exportedFeeRows>0);
 // Source hashes must survive a restore/session with a different time zone.
 const hashes=async()=>{
  const embedded=(await admin.query("SELECT c.id,c.source_sha256 AS stored,crest_private.embedded_fee_line(c.business_id,c.event_id,c.journal_line_id)->>'sourceSha256' AS actual FROM crest.fee_components c WHERE c.mode='embedded' ORDER BY c.id")).rows;
  const standalone=(await admin.query("SELECT c.id,c.source_sha256 AS stored,crest_private.money_account_fee_source_sha(f,crest_private.fee_component_receipt(c)->'economicFee',jsonb_build_object('reference',c.evidence_reference,'sha256',c.evidence_sha256),c.reason) AS actual FROM crest.money_account_fees f JOIN crest.fee_components c ON(c.business_id,c.id)=(f.business_id,f.fee_component_id) ORDER BY c.id")).rows;
  assert(embedded.length>0&&standalone.length>0);for(const row of [...embedded,...standalone])assert.equal(row.actual,row.stored);
  return{embedded,standalone};
 };
 await admin.query('BEGIN');
 try{
  await admin.query("SET LOCAL timezone='UTC'");const utc=await hashes();
  const scalar={columns:['cents','created_at','empty','active','name'],types:{cents:'bigint',created_at:'timestamp with time zone',empty:'uuid',active:'boolean',name:'text'}},row={cents:'9223372036854775807',created_at:'2026-06-01T12:34:56.123400Z',empty:null,active:'true',name:'Synthetic café 🚗'};
  const postgres=(await admin.query("SELECT jsonb_build_object('cents',$1::bigint,'created_at',$2::timestamptz,'empty',NULL,'active',true,'name',$3::text)::text AS value",[row.cents,row.created_at,row.name])).rows[0].value;
  assert.equal(feeSourceJsonb(feeSourceSqlRow(scalar,row)),postgres);
  assert.throws(()=>feeSourceSqlRow(scalar,{...row,cents:'9223372036854775808'}),{message:'FEE_SOURCE_HASH_REQUIRED'});

  await admin.query("SET LOCAL timezone='America/Los_Angeles'");assert.deepEqual(await hashes(),utc);
  await admin.query("SET LOCAL timezone='Asia/Kathmandu'");assert.deepEqual(await hashes(),utc);
 }finally{await admin.query('ROLLBACK');}
 assert(ledgerAttributions>0&&ledgerStandalone>0&&ledgerRetirements>=2);assert.equal(receiptMutationCoverage.size,15);assert(feeReceiptProofs>=7&&feeReceiptPositive>=5&&feeReceiptZero>=2&&feeReceiptUnknown>=2&&feeReceiptTips>=2);
 return{candidatePortableBusinessExports:portable,feeCsvExactRoundtrip:true,feeWorkbookEveryCellVerified:true,feeNeutralReimportExact:true,feeFormatsRefuseAlteredOriginals:true,offlineFeeReceiptProofs:feeReceiptProofs,offlinePositiveNetReceiptProofs:feeReceiptPositive,offlineZeroNetReceiptProofs:feeReceiptZero,offlineUnknownReferenceReceiptProofs:feeReceiptUnknown,offlineTipFeeReceiptProofs:feeReceiptTips,offlineFeeReceiptCorruptionsRefused:[...receiptMutationCoverage].sort(),offlineFeeLedgerAttributions:ledgerAttributions,offlineStandaloneFeePostings:ledgerStandalone,offlineFeeRetirements:ledgerRetirements,offlineFeeLedgerCorruptionsRefused:true,offlineEmbeddedFeeHashes:embeddedHashes,offlineStandaloneFeeHashes:standaloneHashes,offlineFeeHashCorruptionsRefused:true,exactBigintAndMicrosecondJsonb:true,fullFeePostingProof:false,candidateBusinessSourceVocabulary:10,candidateBusinessSourceCount:196,feeSourceRowsRead:exportedFeeRows,feeSourcePagesRead:pages,feeSourceBusinessIsolation:true,feeSourceDirectTableReadDenied:true,feeSourceSnapshotMismatchRefused:true,feeSourceHashesTimezoneIndependent:true,feeBusinessFormatCandidateAdmitted:true,feeFinancePrivateRecoveryAdmitted:false};
}
