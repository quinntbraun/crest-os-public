import assert from 'node:assert/strict';
import {retainUnclassifiedSourceContext} from '../../src/bookkeeping/unclassified-source-context.ts';
import {ownerWorkspace167BusinessSourceInventory} from '../../src/bookkeeping/owner-workspace167-source-columns.ts';
import {verifyOwnerWorkspace167Source} from '../../src/bookkeeping/owner-workspace167-source.ts';
import {verifyUnclassifiedOutflowSourceIntegrity} from '../../src/bookkeeping/unclassified-outflow-source-integrity.ts';
import {verifyUnclassifiedClassificationSourceIntegrity} from '../../src/bookkeeping/unclassified-classification-source-integrity.ts';
import {verifyUnclassifiedPayableSourceIntegrity} from '../../src/bookkeeping/unclassified-payable-source-integrity.ts';
import {verifyCapitalRecognitionSourceIntegrity} from '../../src/bookkeeping/capital-recognition-source-integrity.ts';

const rows=(source,name)=>{const table=source.sources.find(table=>table.source===name);assert(table);return table.rows;};
const first=(source,name,predicate=()=>true)=>{const row=rows(source,name).find(predicate);assert(row);return row;};
function verify(source){verifyUnclassifiedOutflowSourceIntegrity(source);verifyUnclassifiedClassificationSourceIntegrity(source);verifyUnclassifiedPayableSourceIntegrity(source);verifyCapitalRecognitionSourceIntegrity(source);return verifyOwnerWorkspace167Source(retainUnclassifiedSourceContext(source,ownerWorkspace167BusinessSourceInventory));}
export function verifyUnclassified174CashAndTransferMutations(source){
 assert.equal(process.env.CREST_ENV,'test');verify(source);
 const cases=[
  ['withdrawal amount',copy=>{first(copy,'crest.money_movements',row=>row.unclassified_money_item_id!==null).signed_cents='-999';}],
  ['original evidence amount',copy=>{const item=first(copy,'crest.unclassified_money_items');first(copy,'crest.external_money_evidence',row=>row.id===item.evidence_id).signed_cents='-999';}],
  ['original item reason',copy=>{first(copy,'crest.unclassified_money_items').reason='Synthetic changed reason';}],
  ['original resolution owner',copy=>{first(copy,'crest.unclassified_money_items').resolution_assigned_actor_id='00000000-0000-4000-8000-000000000000';}],
  ['review context identity count',copy=>{const item=first(copy,'crest.unclassified_money_items'),context=JSON.parse(item.review_context);context.externalEvidenceCount++;item.review_context=JSON.stringify(context);}],
  ['original review fingerprint',copy=>{const item=first(copy,'crest.unclassified_money_items'),context=JSON.parse(item.review_context);context.sourceSha256='0'.repeat(64);item.review_context=JSON.stringify(context);}],
  ['zero-net prior evidence',copy=>{first(copy,'crest.receipt_embedded_fees',row=>row.zero_net_evidence_id!==null).zero_net_evidence_id=null;}],
  ['transfer origin version',copy=>{first(copy,'crest.business_transfer_legs',row=>row.unclassified_dispatch_resolution_id!==null).origin_version_id='00000000-0000-4000-8000-000000000000';}],
  ['transfer original evidence',copy=>{first(copy,'crest.business_transfer_legs',row=>row.unclassified_dispatch_resolution_id!==null).outflow_evidence_id='00000000-0000-4000-8000-000000000000';}],
  ['transfer source fingerprint',copy=>{first(copy,'crest.unclassified_outflow_resolutions',row=>row.cause==='transfer_dispatch').source_sha256='0'.repeat(64);}],
  ['transfer reversal amount',copy=>{const row=first(copy,'crest.unclassified_outflow_resolutions',row=>row.cause==='transfer_dispatch'&&row.action==='reverse');row.cents=(BigInt(row.cents)+1n).toString();}],
  ['transfer reversal original',copy=>{first(copy,'crest.unclassified_outflow_resolutions',row=>row.cause==='transfer_dispatch'&&row.action==='reverse').original_source_sha256='0'.repeat(64);}],
  ['transfer destination channel',copy=>{first(copy,'crest.business_money_transfers').destination_channel_id='00000000-0000-4000-8000-000000000000';}],
  ['balanced but wrong classification account',copy=>{const line=first(copy,'crest.journal_lines',row=>row.purpose==='unclassified_transfer_target'),other=first(copy,'crest.accounts',row=>row.id!==line.account_id);line.account_id=other.id;}],
  ['arrival amount',copy=>{const row=first(copy,'crest.business_transfer_legs',row=>row.kind==='arrival');row.gross_cents=(BigInt(row.gross_cents)+1n).toString();}],
  ['embedded fee fingerprint',copy=>{first(copy,'crest.fee_components',row=>row.mode==='embedded').source_sha256='0'.repeat(64);}],
  ['distribution mapping',copy=>{first(copy,'crest.unclassified_owner_distribution_resolutions').owner_mapping_id='00000000-0000-4000-8000-000000000000';}],
  ['expense purchase-tax component',copy=>{const row=first(copy,'crest.unclassified_expense_resolutions');row.purchase_tax_cents=(BigInt(row.purchase_tax_cents)+1n).toString();}],
  ['capital schedule evidence',copy=>{const row=first(copy,'crest.unclassified_capital_resolutions'),schedule=JSON.parse(row.schedule);schedule.label='Synthetic changed retained asset';row.schedule=JSON.stringify(schedule);}],
  ['bank return money',copy=>{const resolution=first(copy,'crest.unclassified_outflow_resolutions',row=>row.cause==='bank_error_return'),movement=first(copy,'crest.money_movements',row=>row.id===resolution.money_movement_id);movement.signed_cents=(BigInt(movement.signed_cents)+1n).toString();}],
  ['payable source link',copy=>{first(copy,'crest.unclassified_payable_resolutions').payable_id='00000000-0000-4000-8000-000000000000';}],
  ['resolution history chain',copy=>{first(copy,'crest.unclassified_outflow_resolutions',row=>row.cause==='ordinary_expense').history_sha256='0'.repeat(64);}],
  ['ordinary payable remaining capacity',copy=>{const row=first(copy,'crest.supplier_payable_settlements');row.remaining_before_cents=(BigInt(row.remaining_before_cents)+1n).toString();}],
  ['payable original amount',copy=>{const row=first(copy,'crest.supplier_payables');row.gross_cents=(BigInt(row.gross_cents)+1n).toString();}],
  ['recognition amount',copy=>{const row=first(copy,'crest.capital_recognition_events');row.cents=(BigInt(row.cents)+1n).toString();}],
  ['recognition interval',copy=>{first(copy,'crest.capital_recognition_events').through_on='2099-12-31';}],
  ['recognition original fingerprint',copy=>{first(copy,'crest.capital_recognition_events',row=>row.action==='reverse').original_source_sha256='0'.repeat(64);}],
  ['recognition origin',copy=>{first(copy,'crest.capital_recognition_events').origin_id='00000000-0000-4000-8000-000000000000';}],
 ];
 for(const [name,mutate]of cases){const changed=structuredClone(source);mutate(changed);assert.throws(()=>verify(changed),undefined,'Must refuse '+name);}
 return Object.freeze({sourceMutationsRefused:cases.length,originalSourceUnchanged:true,fullFinancialAdmission:false,completeBackup:false});
}
