// Additional independent replay of all currently implemented typed owner sources.
// Future correction sources require explicit adapter/migration adoption, not guessing.
import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {verifyOwnerFundingCapacity} from '../bookkeeping/owner-funding-capacity.ts';

function require(value:unknown):asserts value{if(!value)throw Error('RECOVERY_OWNER_FUNDING_CAPACITY_REQUIRED');}
export async function verifyRecoveryOwnerFundingCapacity(snapshot:RecoveryBackupSnapshot,signal:AbortSignal,candidate?:'ownerFunding'){
 require(candidate===undefined||candidate==='ownerFunding');const expanded=candidate==='ownerFunding';
 require(isLiveRecoveryBackupSnapshot(snapshot)&&snapshot.databaseRole==='crest_backup_reader');signal.throwIfAborted();
 const rows=(await snapshot.query(`WITH sources AS(
  SELECT business_id,id,event_id,owner_actor_id,account_id,'contribution'::text AS kind,source_funding_split_id AS source_id,cents,NULL::jsonb AS slices,NULL::uuid AS result_origin,NULL::jsonb AS evidence,NULL::text AS reason,NULL::uuid AS counter_account_id FROM crest.owner_contribution_lots${expanded?' WHERE source_correction_id IS NULL':''}
  UNION ALL SELECT business_id,id,event_id,owner_actor_id,account_id,'obligation',source_funding_split_id,cents,NULL::jsonb,NULL::uuid,NULL::jsonb,NULL::text,NULL::uuid FROM crest.owner_obligations${expanded?' WHERE source_correction_id IS NULL':''}
  UNION ALL SELECT s.business_id,s.id,e.id,s.owner_actor_id,s.account_id,s.kind,NULL::uuid,s.cents,CASE s.kind WHEN 'capital_return' THEN s.contribution_slices ELSE s.obligation_slices END,NULL::uuid,NULL::jsonb,NULL::text,NULL::uuid
   FROM crest.owner_settlements s LEFT JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id)
  ${expanded?`UNION ALL SELECT c.business_id,c.id,e.id,c.owner_actor_id,CASE c.kind WHEN 'contribution_to_obligation' THEN c.contribution_account_id ELSE c.payable_account_id END,
   CASE c.kind WHEN 'contribution_to_obligation' THEN 'to_obligation' ELSE 'to_contribution' END,NULL::uuid,c.cents,c.selected_slices,CASE c.kind WHEN 'contribution_to_obligation' THEN c.result_obligation_id ELSE c.result_contribution_id END,c.evidence,c.reason,CASE c.kind WHEN 'contribution_to_obligation' THEN c.payable_account_id ELSE c.contribution_account_id END
   FROM crest.owner_funding_corrections c LEFT JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id)`:''}
 ) SELECT s.business_id::text,s.account_id::text,s.counter_account_id::text,e.effective_on::text,
  jsonb_build_object('id',s.id,'eventId',e.id,'effectiveOn',to_char(e.effective_on,'YYYY-MM-DD'),'sequence',row_number() OVER(PARTITION BY s.business_id ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,s.id)::text,'ownerId',s.owner_actor_id,'kind',s.kind)
  ||CASE WHEN s.kind IN('contribution','obligation') THEN jsonb_build_object('sourceId',s.source_id,'cents',s.cents::text)
   ELSE jsonb_build_object('slices',(SELECT coalesce(jsonb_agg(jsonb_build_object('originId',item.value->>CASE s.kind WHEN 'capital_return' THEN 'contributionLotId' WHEN 'to_obligation' THEN 'contributionLotId' ELSE 'obligationId' END,'offsetCents',item.value->>'offsetCents','cents',item.value->>'cents') ORDER BY item.ordinality),'[]'::jsonb) FROM jsonb_array_elements(s.slices) WITH ORDINALITY item)) END
  ||CASE WHEN s.kind IN('to_obligation','to_contribution') THEN jsonb_build_object('resultOriginId',s.result_origin,'evidence',s.evidence,'reason',s.reason) ELSE '{}'::jsonb END AS record
 FROM sources s LEFT JOIN crest.financial_events e ON(e.business_id,e.id)=(s.business_id,s.event_id)
 LEFT JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 ORDER BY s.business_id,e.effective_on,g.commit_sequence,e.event_sequence,s.id LIMIT 100001`)).rows;
 require(rows.length<=100000);signal.throwIfAborted();
 const byBusiness=new Map<string,typeof rows>();let bytes=0;
 for(const row of rows){require(typeof row.business_id==='string');bytes+=Buffer.byteLength(JSON.stringify(row));require(bytes<=67108864);const group=byBusiness.get(row.business_id)??[];group.push(row);byBusiness.set(row.business_id,group);}
 require(byBusiness.size<=10000);
 const accounts=rows.length?(await snapshot.query("SELECT business_id::text,id::text,code,account_type,normal_side FROM crest.accounts WHERE business_id=ANY($1::uuid[]) AND code IN('3100','2350') ORDER BY business_id,code",[[...byBusiness.keys()]])).rows:[];
 let availableContributionCents=0n,unpaidObligationCents=0n,contributionOrigins=0,obligationOrigins=0;
 for(const [businessId,events] of byBusiness){
  signal.throwIfAborted();require(isLiveRecoveryBackupSnapshot(snapshot));
  const capital=accounts.filter(account=>account.business_id===businessId&&account.code==='3100'),debt=accounts.filter(account=>account.business_id===businessId&&account.code==='2350');
  require(capital.length===1&&debt.length===1&&capital[0]?.account_type==='equity'&&capital[0]?.normal_side==='credit'&&debt[0]?.account_type==='liability'&&debt[0]?.normal_side==='credit');
  for(const event of events){require(event.account_id===(event.record.kind==='contribution'||event.record.kind==='capital_return'||event.record.kind==='to_obligation'?capital[0]!.id:debt[0]!.id));require(event.counter_account_id===(event.record.kind==='to_obligation'?debt[0]!.id:event.record.kind==='to_contribution'?capital[0]!.id:null));}
  const throughOn=events.map(event=>event.effective_on).sort().at(-1);
  const result=verifyOwnerFundingCapacity({businessId,throughOn,contributionAccountId:capital[0]!.id,obligationAccountId:debt[0]!.id,events:events.map(event=>event.record)});
  if(expanded){
   const actual=(await snapshot.query("SELECT id::text,owner_actor_id::text,account_id::text,cents::text,source_funding_split_id::text,source_correction_id::text,'contribution' AS kind FROM crest.owner_contribution_lots WHERE business_id=$1 UNION ALL SELECT id::text,owner_actor_id::text,account_id::text,cents::text,source_funding_split_id::text,source_correction_id::text,'obligation' FROM crest.owner_obligations WHERE business_id=$1 LIMIT 100001",[businessId])).rows;
   require(actual.length===result.contributions.length+result.obligations.length&&actual.length<=100000);
   const contributions=new Map(result.contributions.map(item=>[item.id,item])),obligations=new Map(result.obligations.map(item=>[item.id,item]));
   for(const row of actual){const origin=(row.kind==='contribution'?contributions:obligations).get(row.id);
    require(origin&&origin.ownerId===row.owner_actor_id&&origin.originalCents===row.cents&&row.account_id===(row.kind==='contribution'?capital[0]!.id:debt[0]!.id));
    require(origin.source.kind==='original_funding'?row.source_funding_split_id===origin.source.id&&row.source_correction_id===null:row.source_funding_split_id===null&&row.source_correction_id===origin.source.id);
   }
  }
  availableContributionCents+=BigInt(result.availableContributionCents);unpaidObligationCents+=BigInt(result.unpaidObligationCents);contributionOrigins+=result.contributions.length;obligationOrigins+=result.obligations.length;
 }
 return Object.freeze({profile:expanded?'crest.recovery-owner-funding-capacity.v2' as const:'crest.recovery-owner-funding-capacity.v1' as const,businessesChecked:byBusiness.size,contributionOrigins,obligationOrigins,availableContributionCents:availableContributionCents.toString(),unpaidObligationCents:unpaidObligationCents.toString(),currentPostedCapacityReplayed:true as const,correctionCapacityReplayed:expanded,correctionPostingVerified:false as const,sourceAuthorizationVerified:false as const,completeOwnerFundingHistoryVerified:false as const});
}
