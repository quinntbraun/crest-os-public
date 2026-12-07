import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readOwnerActualReturnDirectory} from '../../src/bookkeeping/owner-money-workspace.ts';
import {selectOwnerCapitalReturnSources} from '../../src/bookkeeping/owner-capital-return-selection.ts';
import {saveOwnerCapitalReturn} from '../../src/bookkeeping/owner-capital-return-command.ts';
import {readOwnerReturnReview} from '../../src/bookkeeping/owner-return-review.ts';
import {prepareOwnerReturnReversal} from '../../src/bookkeeping/owner-return-review-contract.ts';
import {saveOwnerCapitalReturnReversal} from '../../src/bookkeeping/owner-capital-return-reversal-command.ts';
import {command} from './invoice-outstanding-fixture.mjs';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function seedCustodyIntervalCorrection({admin,finance,owner,epoch,channel}){
 const on='2026-07-01',query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result,auth=()=>owner.auth(),business=owner.business;
 const directory=kind=>tx(finance,()=>readOwnerActualReturnDirectory(query,auth(),business,{kind,actualOn:on,afterId:null}));
 const capital=await directory('contribution'),funds=await directory('custody'),lot=funds.rows.find(row=>row.channelId===channel&&BigInt(row.availableCents)>0n),root=capital.rows.find(row=>row.ownerId===lot?.ownerId&&BigInt(row.availableCents)>0n);assert(lot&&root);
 const version=(await admin.query('SELECT version::text FROM crest.money_channel_versions WHERE business_id=$1 AND channel_id=$2 ORDER BY version DESC LIMIT 1',[business,channel])).rows[0].version;
 const evidence={reference:'Synthetic exact original transaction correction',sha256:'e'.repeat(64)},externalIdentity={namespace:'CustodyIntervalCorrection163',id:randomUUID(),rawReference:'Synthetic retained original outflow'};
 const sent={reference:{operationId:randomUUID(),recoveryEpoch:epoch,settlementId:randomUUID()},channelId:channel,channelVersion:version,actualOn:on,flow:'external',...selectOwnerCapitalReturnSources(root,[lot],{id:channel,ownerId:root.ownerId},'1'),evidence,reason:'Synthetic separately reviewed capital return',externalIdentity};
 assert.equal((await tx(finance,()=>saveOwnerCapitalReturn(query,auth(),business,epoch,sent))).state,'committed');
 const movement=(await admin.query('SELECT m.id FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) WHERE(e.business_id,e.owner_settlement_id)=($1,$2)',[business,sent.reference.settlementId])).rows[0].id;
 const envelopeId=randomUUID(),revisionId=randomUUID(),allocationId=randomUUID();
 const savedEvidence={reference:{operationId:randomUUID(),recoveryEpoch:epoch,envelopeId,revisionId},channelId:channel,channelVersion:version,identity:{namespace:externalIdentity.namespace,id:externalIdentity.id},previousRevisionId:null,content:{externalOn:on,signedCents:'-1',providerStatus:'confirmed',rawReference:'Synthetic original custody outflow',evidence,reason:'Synthetic full original business amount',allocations:[{id:allocationId,scope:'business',signedCents:'-1',reason:'Synthetic original business portion',evidence}]}};
 assert.equal((await tx(finance,()=>command(finance,'save_fictional_owner_external_evidence',[...auth(),epoch,savedEvidence]))).state,'committed');
 const sequence=(await admin.query('SELECT max(commit_sequence)::text AS sequence FROM crest.atomic_finance_groups WHERE business_id=$1',[business])).rows[0].sequence;
 const match={reference:{operationId:randomUUID(),recoveryEpoch:epoch,matchId:randomUUID()},envelopeId,revisionId,expectedFinanceSequence:sequence,reason:'Synthetic matching before correction',slices:[{allocationId,allocationOffsetCents:'0',componentKind:'custody_movement',componentId:movement,componentOffsetCents:'0',cents:'1'}]};
 const original=await tx(finance,()=>command(finance,'save_fictional_owner_external_match',[...auth(),epoch,match]));assert.equal(original.state,'committed');
 return {envelopeId,matchId:match.reference.matchId,correct:async()=>{
  const review=await tx(finance,()=>readOwnerReturnReview(query,auth(),business,sent.reference.settlementId,on));
  const save=prepareOwnerReturnReversal(review,{cents:'1',reference:{operationId:randomUUID(),recoveryEpoch:epoch,reversalId:randomUUID()},evidence,reason:'Synthetic original outflow was recorded in error'});
  const corrected=await tx(finance,()=>saveOwnerCapitalReturnReversal(query,auth(),business,epoch,save));assert.equal(corrected.state,'committed');
  assert.deepEqual(await tx(finance,()=>command(finance,'lookup_fictional_owner_external_match',[...auth(),epoch,epoch,match.reference.operationId,match.reference.matchId,'match'])),original);
  return corrected;
 }};
}
