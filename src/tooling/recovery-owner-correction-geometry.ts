// Independent read-only derivation. Never invokes a posting/repair/source trigger.
import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
export async function verifyRecoveryOwnerCorrectionGeometry(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 function require(value:unknown):asserts value{if(!value)throw Error('RECOVERY_OWNER_CORRECTION_GEOMETRY_REQUIRED');}
 require(isLiveRecoveryBackupSnapshot(snapshot)&&snapshot.databaseRole==='crest_backup_reader');signal.throwIfAborted();
 const result=(await snapshot.query(`WITH selected AS(
  SELECT c.*,item.ordinality,item.value,coalesce(sum((item.value->>'cents')::numeric) OVER(PARTITION BY c.business_id,c.id ORDER BY item.ordinality ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS cumulative_offset
  FROM crest.owner_funding_corrections c CROSS JOIN LATERAL jsonb_array_elements(c.selected_slices) WITH ORDINALITY item
 ), expected_payable_consumptions AS(
  SELECT business_id,id AS source_correction_id,(value->>'obligationId')::uuid AS obligation_id,(value->>'offsetCents')::bigint AS offset_cents,(value->>'cents')::bigint AS cents FROM selected WHERE kind='obligation_to_contribution'
 ), actual_payable_consumptions AS(
  SELECT business_id,source_correction_id,obligation_id,offset_cents,cents FROM crest.owner_funding_correction_consumptions
 ), expected_movements AS(
  SELECT x.business_id,x.contribution_lot_id,e.id AS event_id,s.owner_actor_id,s.account_id,'capital_return'::text AS kind,x.offset_cents,x.cents,x.id AS source_consumption_id,NULL::uuid AS source_correction_id,NULL::bigint AS obligation_offset_cents,NULL::uuid AS restoration_of_id,NULL::uuid AS source_correction_consumption_id
  FROM crest.owner_contribution_consumptions x JOIN crest.owner_settlements s ON(s.business_id,s.id)=(x.business_id,x.settlement_id) JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id)
  UNION ALL SELECT c.business_id,(c.value->>'contributionLotId')::uuid,e.id,c.owner_actor_id,c.contribution_account_id,'conversion',(c.value->>'offsetCents')::bigint,(c.value->>'cents')::bigint,NULL::uuid,c.id,c.cumulative_offset::bigint,NULL::uuid,NULL::uuid
   FROM selected c JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id) WHERE c.kind='contribution_to_obligation'
  UNION ALL SELECT c.business_id,m.contribution_lot_id,e.id,c.owner_actor_id,c.contribution_account_id,'conversion_restore',
   (m.offset_cents::numeric+(greatest(x.offset_cents::numeric,m.obligation_offset_cents::numeric)-m.obligation_offset_cents))::bigint,
   (least(x.offset_cents::numeric+x.cents,m.obligation_offset_cents::numeric+m.cents)-greatest(x.offset_cents::numeric,m.obligation_offset_cents::numeric))::bigint,
   NULL::uuid,c.id,greatest(x.offset_cents::numeric,m.obligation_offset_cents::numeric)::bigint,m.id,x.id
   FROM crest.owner_funding_corrections c JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id)
   JOIN crest.owner_funding_correction_consumptions x ON(x.business_id,x.source_correction_id)=(c.business_id,c.id)
   JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id)
   JOIN crest.owner_contribution_movements m ON(m.business_id,m.source_correction_id,m.kind)=(o.business_id,o.source_correction_id,'conversion')
   WHERE c.kind='obligation_to_contribution' AND x.offset_cents::numeric<m.obligation_offset_cents::numeric+m.cents AND m.obligation_offset_cents::numeric<x.offset_cents::numeric+x.cents
 ), actual_movements AS(
  SELECT business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id,source_correction_id,obligation_offset_cents,restoration_of_id,source_correction_consumption_id FROM crest.owner_contribution_movements
 ), differences AS(
  (SELECT * FROM expected_movements EXCEPT ALL SELECT * FROM actual_movements)
  UNION ALL(SELECT * FROM actual_movements EXCEPT ALL SELECT * FROM expected_movements)
 ), payable_differences AS(
  (SELECT * FROM expected_payable_consumptions EXCEPT ALL SELECT * FROM actual_payable_consumptions)
  UNION ALL(SELECT * FROM actual_payable_consumptions EXCEPT ALL SELECT * FROM expected_payable_consumptions)
 ) SELECT NOT EXISTS(SELECT FROM differences) AND NOT EXISTS(SELECT FROM payable_differences)
 AND NOT EXISTS(SELECT FROM crest.owner_funding_corrections c LEFT JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id) LEFT JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  LEFT JOIN crest_private.operations op ON(op.business_id,op.operation_id)=(c.business_id,c.operation_id)
  WHERE e.id IS NULL OR(e.template,e.template_version,e.effective_on,g.operation_id,g.created_by,op.actor_id,op.state) IS DISTINCT FROM('P21',3,c.actual_on,c.operation_id,c.created_by,c.created_by,'committed')
   OR c.confirmed IS DISTINCT FROM true OR c.owner_actor_id<>c.created_by
   OR c.cents::numeric<>(SELECT coalesce(sum((value->>'cents')::numeric),0) FROM jsonb_array_elements(c.selected_slices) item(value))
   OR c.new_contribution_cents::numeric<>(CASE WHEN c.kind='obligation_to_contribution' THEN(SELECT coalesce(sum(x.cents::numeric),0) FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) WHERE(x.business_id,x.source_correction_id)=(c.business_id,c.id) AND o.source_funding_split_id IS NOT NULL) ELSE 0 END)
   OR EXISTS(SELECT FROM crest.money_movements m WHERE(m.business_id,m.event_id)=(e.business_id,e.id))
   OR EXISTS(SELECT FROM crest.owner_custody_movements m WHERE(m.business_id,m.event_id)=(e.business_id,e.id))
 ) AS valid`)).rows[0];
 signal.throwIfAborted();require(isLiveRecoveryBackupSnapshot(snapshot)&&result?.valid===true);
 return Object.freeze({derivedMovementGeometryVerified:true as const,selectedObligationConsumptionsVerified:true as const,correctionAmountAndEventIdentityVerified:true as const,authorizationAndAuditProofVerified:false as const,fullBusinessReconciliationVerified:false as const});
}
