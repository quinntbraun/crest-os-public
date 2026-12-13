import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {saveOwnerCustodyReceiptWithFee} from '../../src/bookkeeping/owner-custody-receipt-fee-command.ts';
import {command} from './invoice-outstanding-fixture.mjs';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function seedCustodyIntervalReceipts({admin,finance,owner,epoch,channel}){
 const business=owner.business,on='2026-07-01',query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
 const version=(await admin.query('SELECT * FROM crest.money_channel_versions WHERE business_id=$1 AND channel_id=$2 ORDER BY version DESC LIMIT 1',[business,channel])).rows[0];assert(['bank','wallet'].includes(version.kind));
 const mapping=async purpose=>(await admin.query('SELECT id FROM crest.account_mapping_versions WHERE business_id=$1 AND purpose=$2 AND effective_from<=$3 ORDER BY effective_from DESC,version DESC LIMIT 1',[business,purpose,on])).rows[0].id;
 const feeMapping=await mapping('fee'),fundsMapping=await mapping('customer_funds'),evidence={reference:'Synthetic gross fee settlement excerpt',sha256:'f'.repeat(64)},receipts=[];
 for(const fee of ['5','100']){
  const gross='100',net=(BigInt(gross)-BigInt(fee)).toString(),externalIdentity={namespace:'CustodyIntervalReceipt163',id:randomUUID(),rawReference:'Synthetic independent provider settlement'};
  const input={receipt:{reference:{operationId:randomUUID(),recoveryEpoch:epoch,paymentId:randomUUID()},customerId:owner.customer,channelId:channel,channelVersion:String(version.version),actualOn:on,grossCents:gross,confirmation:'Synthetic gross receipt independently confirmed',distinctReason:'Synthetic distinct provider settlement reviewed by its original reference',externalIdentity,applications:{},fundsMappingId:fundsMapping},embeddedFee:{cents:fee,netCents:net,mappingId:feeMapping,confirmation:'Synthetic provider withheld this exact fee'},feeIdentity:{operationId:randomUUID(),componentId:randomUUID(),economicFee:{businessId:business,providerNamespace:version.provider_namespace,externalAccountId:version.account_id,namespace:'CustodyIntervalFee163',id:randomUUID(),normalizationRule:'exact_case_v1'},feeEvidence:evidence,reason:'Synthetic exact economic fee attribution'}};
  const saved=await tx(finance,()=>saveOwnerCustodyReceiptWithFee(query,owner.auth(),business,epoch,input));assert.equal(saved.state,'committed');assert.equal(saved.receipt.custody.cents,net);assert.equal(saved.feeAttribution.cents,fee);
  const envelopeId=randomUUID(),revisionId=randomUUID(),grossAllocation=randomUUID(),feeAllocation=randomUUID();
  const retained={reference:{operationId:randomUUID(),recoveryEpoch:epoch,envelopeId,revisionId},channelId:channel,channelVersion:String(version.version),identity:{namespace:externalIdentity.namespace,id:externalIdentity.id},previousRevisionId:null,content:{externalOn:on,signedCents:net,providerStatus:'confirmed',rawReference:'Synthetic gross and fee shown separately',evidence,reason:'Synthetic complete business settlement decomposition',allocations:[{id:grossAllocation,scope:'business',signedCents:gross,reason:'Synthetic gross customer receipt',evidence},{id:feeAllocation,scope:'business',signedCents:(-BigInt(fee)).toString(),reason:'Synthetic withheld provider fee',evidence}]}};
  assert.equal((await tx(finance,()=>command(finance,'save_fictional_owner_external_evidence',[...owner.auth(),epoch,retained]))).state,'committed');
  const sequence=(await admin.query('SELECT max(commit_sequence)::text AS sequence FROM crest.atomic_finance_groups WHERE business_id=$1',[business])).rows[0].sequence;
  const match={reference:{operationId:randomUUID(),recoveryEpoch:epoch,matchId:randomUUID()},envelopeId,revisionId,expectedFinanceSequence:sequence,reason:'Synthetic gross plus fee match without net duplication',slices:[{allocationId:grossAllocation,allocationOffsetCents:'0',componentKind:'receipt_gross',componentId:saved.receipt.paymentId,componentOffsetCents:'0',cents:gross},{allocationId:feeAllocation,allocationOffsetCents:'0',componentKind:'receipt_fee',componentId:input.feeIdentity.componentId,componentOffsetCents:'0',cents:fee}]};
  assert.equal((await tx(finance,()=>command(finance,'save_fictional_owner_external_match',[...owner.auth(),epoch,match]))).state,'committed');
  assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2',[business,saved.receipt.eventId])).rows[0].count,net==='0'?0:1);
  receipts.push({paymentId:saved.receipt.paymentId,eventId:saved.receipt.eventId,componentId:input.feeIdentity.componentId,grossCents:gross,feeCents:fee,netCents:net,envelopeId,input});
 }
 return {receipts};
}
