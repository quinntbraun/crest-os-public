import {verifyRecoveryOwnerCorrectionGeometry} from './recovery-owner-correction-geometry.ts';
// Read-only retained source/range/control checks for the explicitly selected held
// custody cohort. No current posting eligibility, repair, external coverage or close approval.
import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {verifyRecoveryOwnerFundingCapacity} from './recovery-owner-funding-capacity.ts';
export async function verifyRecoveryOwnerCustodyControls(snapshot:RecoveryBackupSnapshot,signal:AbortSignal,candidate?:'ownerFunding'){
 if(candidate!==undefined&&candidate!=='ownerFunding')throw Error('RECOVERY_OWNER_CUSTODY_CONTROLS_REQUIRED');const expanded=candidate==='ownerFunding';
 let stage='snapshot';try{
  if(!isLiveRecoveryBackupSnapshot(snapshot)||snapshot.databaseRole!=='crest_backup_reader')throw Error();signal.throwIfAborted();
  stage='sources';const source=(await snapshot.query(`WITH movement_sources AS(
   SELECT m.*,e.template,e.template_version,e.effective_on,e.event_sequence,g.commit_sequence,
    v.channel_id AS pinned_channel,v.account_id AS pinned_account,v.owner_actor_id AS pinned_owner,v.ownership_scope,v.effective_from,
    a.control_kind,a.account_type,a.normal_side,a.report_role,
    CASE m.cause
     WHEN 'opening' THEN e.template='P27' AND c.source_kind='owner_custody' AND c.cutover_id=e.opening_cutover_id AND c.account_id=m.account_id AND c.debit_cents=m.cents AND c.credit_cents=0 AND m.direction='increase' AND m.flow='opening'
     WHEN 'receipt' THEN e.template='P03' AND p.channel_version_id=m.channel_version_id AND p.account_id=m.account_id AND m.cents::numeric=p.gross_cents::numeric-coalesce(f.cents,0) AND(f.payment_id IS NULL OR f.net_cents=m.cents) AND m.direction='increase' AND m.flow='external'
     WHEN 'cost' THEN e.template='P12' AND x.channel_version_id=m.channel_version_id AND x.money_account_id=m.account_id AND m.cents=coalesce(s.custody_cents,x.gross_cents) AND m.direction='decrease' AND m.flow='external'
     WHEN 'owner_reimbursement' THEN e.template='P31' AND e.template_version=1 AND t.kind='reimbursement' AND t.channel_version_id=m.channel_version_id AND t.cents=m.cents AND t.flow=m.flow AND m.direction='decrease' AND t.external_evidence_id IS NOT DISTINCT FROM m.evidence_id
     WHEN 'capital_return' THEN e.template='P21' AND e.template_version=2 AND t.kind='capital_return' AND t.channel_version_id=m.channel_version_id AND t.cents=m.cents AND t.flow=m.flow AND m.direction='decrease' AND t.external_evidence_id IS NOT DISTINCT FROM m.evidence_id
     ELSE false END AS typed_source
   FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
   JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(m.business_id,m.channel_version_id) JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id)
   LEFT JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(m.business_id,m.opening_component_id)
   LEFT JOIN crest.payments p ON(p.business_id,p.id)=(e.business_id,e.payment_id) LEFT JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id)=(p.business_id,p.id)
   LEFT JOIN crest.posted_expenses x ON(x.business_id,x.id)=(e.business_id,e.posted_expense_id) LEFT JOIN crest.owner_funding_splits s ON(s.business_id,s.event_id)=(e.business_id,e.id)
   LEFT JOIN crest.owner_settlements t ON(t.business_id,t.id)=(e.business_id,e.owner_settlement_id)
  ), dated AS(SELECT sum(CASE WHEN direction='increase' THEN cents::numeric ELSE -cents::numeric END) OVER(PARTITION BY business_id,channel_id ORDER BY effective_on,CASE WHEN cause='opening' THEN 0 ELSE 1 END,commit_sequence,event_sequence ROWS UNBOUNDED PRECEDING) AS balance FROM movement_sources)
  SELECT NOT EXISTS(SELECT FROM movement_sources m WHERE m.typed_source IS DISTINCT FROM true OR(m.channel_id,m.account_id,m.owner_actor_id) IS DISTINCT FROM(m.pinned_channel,m.pinned_account,m.pinned_owner) OR m.ownership_scope<>'mixed_personal' OR m.effective_from>m.effective_on OR(m.control_kind,m.account_type,m.normal_side,m.report_role) IS DISTINCT FROM('owner_custody','asset','debit','owner_custody')
   OR(SELECT coalesce(sum(l.cents::numeric),0) FROM crest.owner_custody_lots l WHERE(l.business_id,l.movement_id)=(m.business_id,m.id))<>(CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE 0 END)
   OR(SELECT coalesce(sum(x.cents::numeric),0) FROM crest.owner_custody_consumptions x WHERE(x.business_id,x.movement_id)=(m.business_id,m.id))<>(CASE WHEN m.direction='decrease' THEN m.cents::numeric ELSE 0 END)
   OR(SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents::numeric),0) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id,l.account_id)=(m.business_id,m.event_id,m.account_id))<>(CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE -m.cents::numeric END))
  AND NOT EXISTS(SELECT FROM dated WHERE balance<0)
  AND NOT EXISTS(SELECT FROM crest.opening_posted_components c WHERE c.source_kind='owner_custody' AND NOT EXISTS(SELECT FROM crest.owner_custody_movements m WHERE(m.business_id,m.opening_component_id)=(c.business_id,c.id)))
  AND NOT EXISTS(SELECT FROM crest.payments p JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(p.business_id,p.id) JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(p.business_id,p.channel_version_id) LEFT JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id)=(p.business_id,p.id)
   WHERE v.ownership_scope='mixed_personal' AND(SELECT count(*) FROM crest.owner_custody_movements m WHERE(m.business_id,m.event_id,m.cause)=(p.business_id,e.id,'receipt'))<>(CASE WHEN p.gross_cents::numeric-coalesce(f.cents,0)>0 THEN 1 ELSE 0 END))
  AND NOT EXISTS(SELECT FROM crest.posted_expenses p JOIN crest.financial_events e ON(e.business_id,e.posted_expense_id)=(p.business_id,p.id) JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(p.business_id,p.channel_version_id) LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.event_id)=(e.business_id,e.id)
   WHERE v.ownership_scope='mixed_personal' AND(SELECT count(*) FROM crest.owner_custody_movements m WHERE(m.business_id,m.event_id,m.cause)=(p.business_id,e.id,'cost'))<>(CASE WHEN coalesce(f.custody_cents,p.gross_cents)>0 THEN 1 ELSE 0 END))
  AND NOT EXISTS(SELECT FROM crest.owner_settlements s JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id) WHERE(SELECT count(*) FROM crest.owner_custody_movements m WHERE(m.business_id,m.event_id)=(e.business_id,e.id))<>1)
  AS valid`)).rows[0];
  if(source?.valid!==true)throw Error();
  stage='ranges';const ranges=(await snapshot.query(`SELECT
   NOT EXISTS(SELECT FROM crest.owner_custody_consumptions x JOIN crest.owner_custody_lots l ON(l.business_id,l.id)=(x.business_id,x.lot_id)
    JOIN crest.owner_custody_movements incoming ON(incoming.business_id,incoming.id)=(l.business_id,l.movement_id) JOIN crest.owner_custody_movements outgoing ON(outgoing.business_id,outgoing.id)=(x.business_id,x.movement_id)
    JOIN crest.financial_events ie ON(ie.business_id,ie.id)=(incoming.business_id,incoming.event_id) JOIN crest.atomic_finance_groups ig ON(ig.business_id,ig.id)=(ie.business_id,ie.group_id)
    JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(outgoing.business_id,outgoing.event_id) JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
    WHERE incoming.direction<>'increase' OR outgoing.direction<>'decrease' OR x.offset_cents::numeric+x.cents::numeric>l.cents OR(incoming.channel_id,incoming.account_id,incoming.owner_actor_id) IS DISTINCT FROM(outgoing.channel_id,outgoing.account_id,outgoing.owner_actor_id)
    OR(ie.effective_on,CASE WHEN incoming.cause='opening' THEN 0 ELSE 1 END,ig.commit_sequence,ie.event_sequence)>=(oe.effective_on,1,og.commit_sequence,oe.event_sequence))
   AND NOT EXISTS(SELECT FROM crest.owner_custody_consumptions a JOIN crest.owner_custody_consumptions b ON(a.business_id,a.lot_id)=(b.business_id,b.lot_id) AND a.id<>b.id WHERE a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
   AS valid`)).rows[0];if(ranges?.valid!==true)throw Error();
  for(const [table,origins,key,kind]of [['owner_obligation_consumptions','owner_obligations','obligation_id','reimbursement'],['owner_contribution_consumptions','owner_contribution_lots','contribution_lot_id','capital_return']] as const){
   stage='capacity';signal.throwIfAborted();const capacity=(await snapshot.query(`SELECT NOT EXISTS(SELECT FROM crest.${table} x JOIN crest.${origins} origin ON(origin.business_id,origin.id)=(x.business_id,x.${key}) JOIN crest.owner_settlements s ON(s.business_id,s.id)=(x.business_id,x.settlement_id)
    JOIN crest.financial_events ie ON(ie.business_id,ie.id)=(origin.business_id,origin.event_id) JOIN crest.atomic_finance_groups ig ON(ig.business_id,ig.id)=(ie.business_id,ie.group_id)
    JOIN crest.financial_events oe ON(oe.business_id,oe.owner_settlement_id)=(s.business_id,s.id) JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
    WHERE s.kind<>$1 OR(origin.owner_actor_id,origin.account_id) IS DISTINCT FROM(s.owner_actor_id,s.account_id) OR x.offset_cents::numeric+x.cents::numeric>origin.cents OR(ie.effective_on,ig.commit_sequence,ie.event_sequence)>=(oe.effective_on,og.commit_sequence,oe.event_sequence))
    AND NOT EXISTS(SELECT FROM crest.${table} a JOIN crest.${table} b ON(a.business_id,a.${key})=(b.business_id,b.${key}) AND a.id<>b.id WHERE a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
    AND NOT EXISTS(SELECT FROM crest.owner_settlements s WHERE s.kind=$1 AND(SELECT coalesce(sum(x.cents::numeric),0) FROM crest.${table} x WHERE(x.business_id,x.settlement_id)=(s.business_id,s.id))<>s.cents)
    AS valid`,[kind])).rows[0];if(capacity?.valid!==true)throw Error();
  }
  stage='funding';const funding=(await snapshot.query(`WITH origins AS(
   SELECT business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id,'contribution' AS kind FROM crest.owner_contribution_lots
   UNION ALL SELECT business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id,'reimbursement_due' FROM crest.owner_obligations
  ) SELECT NOT EXISTS(SELECT FROM crest.owner_funding_splits f JOIN crest.financial_events e ON(e.business_id,e.id)=(f.business_id,f.event_id) JOIN crest.posted_expenses p ON(p.business_id,p.id)=(f.business_id,f.posted_expense_id) JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(p.business_id,p.channel_version_id)
   JOIN crest.account_mapping_versions mapping ON(mapping.business_id,mapping.id)=(f.business_id,f.mapping_id) JOIN crest.accounts a ON(a.business_id,a.id)=(f.business_id,f.account_id)
   WHERE e.template<>'P12' OR e.posted_expense_id<>p.id OR f.owner_actor_id<>v.owner_actor_id OR v.ownership_scope<>'mixed_personal' OR f.custody_cents::numeric+f.personal_cents+f.dedicated_cents<>p.gross_cents OR f.dedicated_cents<>0
   OR(mapping.account_id,mapping.purpose) IS DISTINCT FROM(f.account_id,CASE WHEN f.personal_kind='contribution' THEN 'owner_contribution' ELSE 'due_owner' END)
   OR(a.code,a.account_type,a.normal_side) IS DISTINCT FROM(CASE WHEN f.personal_kind='contribution' THEN '3100' ELSE '2350' END,CASE WHEN f.personal_kind='contribution' THEN 'equity' ELSE 'liability' END,'credit')
   OR(SELECT count(*) FROM origins o WHERE(o.business_id,o.source_funding_split_id)=(f.business_id,f.id))<>1
   OR NOT EXISTS(SELECT FROM origins o WHERE(o.business_id,o.source_funding_split_id,o.event_id,o.owner_actor_id,o.account_id,o.cents,o.kind)=(f.business_id,f.id,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents,f.personal_kind))
   OR(SELECT coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric),0) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id,l.account_id)=(f.business_id,f.event_id,f.account_id))<>f.personal_cents
   OR(SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents::numeric),0) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id,l.account_id)=(p.business_id,e.id,p.expense_account_id))<>p.gross_cents)
  AND NOT EXISTS(SELECT FROM origins o JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(o.business_id,o.source_funding_split_id) WHERE(o.event_id,o.owner_actor_id,o.account_id,o.cents,o.kind) IS DISTINCT FROM(f.event_id,f.owner_actor_id,f.account_id,f.personal_cents,f.personal_kind))
  AND NOT EXISTS(SELECT FROM crest.owner_settlements s JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id) JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(s.business_id,s.channel_version_id) JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(s.business_id,s.mapping_id) JOIN crest.accounts a ON(a.business_id,a.id)=(s.business_id,s.account_id)
   WHERE s.owner_actor_id<>v.owner_actor_id OR(m.account_id,m.purpose) IS DISTINCT FROM(s.account_id,CASE WHEN s.kind='capital_return' THEN 'owner_contribution' ELSE 'due_owner' END)
   OR(a.code,a.account_type,a.normal_side) IS DISTINCT FROM(CASE WHEN s.kind='capital_return' THEN '3100' ELSE '2350' END,CASE WHEN s.kind='capital_return' THEN 'equity' ELSE 'liability' END,'credit')
   OR(SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents::numeric),0) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id,l.account_id)=(s.business_id,e.id,s.account_id))<>s.cents)
  AS valid`)).rows[0];if(funding?.valid!==true)throw Error();
  stage='controls';const controls=(await snapshot.query(`SELECT NOT EXISTS(SELECT FROM crest.accounts a WHERE
   (a.control_kind='owner_custody' AND(SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents::numeric),0) FROM crest.journal_lines l WHERE(l.business_id,l.account_id)=(a.business_id,a.id))<>(SELECT coalesce(sum(CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE -m.cents::numeric END),0) FROM crest.owner_custody_movements m WHERE(m.business_id,m.account_id)=(a.business_id,a.id)))
   OR(a.control_kind='due_owner' AND(SELECT coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric),0) FROM crest.journal_lines l WHERE(l.business_id,l.account_id)=(a.business_id,a.id))<>
    (SELECT coalesce(sum(o.cents::numeric),0) FROM crest.owner_obligations o WHERE(o.business_id,o.account_id)=(a.business_id,a.id))+(SELECT coalesce(sum(c.credit_cents::numeric-c.debit_cents::numeric),0) FROM crest.opening_posted_components c WHERE(c.business_id,c.account_id,c.source_kind)=(a.business_id,a.id,'due_owner'))-(SELECT coalesce(sum(x.cents::numeric),0) FROM crest.owner_obligation_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) WHERE(o.business_id,o.account_id)=(a.business_id,a.id))
    ${expanded?"-(SELECT coalesce(sum(x.cents::numeric),0) FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) WHERE(o.business_id,o.account_id)=(a.business_id,a.id))":''})
   OR(a.code='3100' AND(SELECT coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric),0) FROM crest.journal_lines l WHERE(l.business_id,l.account_id)=(a.business_id,a.id))<>
    (SELECT coalesce(sum(o.cents::numeric),0) FROM crest.owner_contribution_lots o WHERE(o.business_id,o.account_id)=(a.business_id,a.id))-${expanded?"(SELECT coalesce(sum(CASE WHEN x.kind='conversion_restore' THEN -x.cents::numeric ELSE x.cents::numeric END),0) FROM crest.owner_contribution_movements x WHERE(x.business_id,x.account_id)=(a.business_id,a.id))":"(SELECT coalesce(sum(x.cents::numeric),0) FROM crest.owner_contribution_consumptions x JOIN crest.owner_contribution_lots o ON(o.business_id,o.id)=(x.business_id,x.contribution_lot_id) WHERE(o.business_id,o.account_id)=(a.business_id,a.id))"})
   ) AS valid`)).rows[0];if(controls?.valid!==true)throw Error();
  signal.throwIfAborted();if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error();
  stage='funding';const ownerFundingCapacity=await verifyRecoveryOwnerFundingCapacity(snapshot,signal,candidate);
  const corrections=expanded?await verifyRecoveryOwnerCorrectionGeometry(snapshot,signal):undefined;
  return Object.freeze({profile:expanded?'crest.recovery-owner-custody-controls.v2' as const:'crest.recovery-owner-custody-controls.v1' as const,ownerFundingCapacity,...(corrections?{corrections}:{}),recordedSourceGeometryVerified:true as const,controlTotalsVerified:true as const,authorizationAndAuditProofVerified:false as const,externalCoverageVerified:false as const,fullBusinessReconciliationVerified:false as const});
 }catch(error){throw Object.assign(Error('RECOVERY_OWNER_CUSTODY_CONTROLS_REQUIRED'),{stage,code:typeof error==='object'&&error!==null&&'code' in error&&typeof error.code==='string'&&/^[A-Z0-9]{5}$/.test(error.code)?error.code:null});}
}
