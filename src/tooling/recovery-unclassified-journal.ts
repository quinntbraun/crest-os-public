import {isLiveRecoveryBackupSnapshot,type RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {verifyRecoveryUnclassified173Sources} from './recovery-unclassified173-sources.ts';

// Independent posting-line interpretation of the retained P33/P34/P25/P32
// contracts. A balanced journal alone does not prove the intended posting.
export const unclassifiedJournalSql=`WITH events AS (
 SELECT business_id,id FROM crest.financial_events WHERE template IN('P33','P34','P25','P32')
), families AS (
 SELECT d.business_id,d.id,d.owner_mapping_id AS mapping_id,NULL::uuid AS channel_version_id,'unclassified_distribution'::text AS prefix,r.cause='owner_distribution' AS valid_cause
 FROM crest.unclassified_owner_distribution_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id)
 UNION ALL SELECT d.business_id,d.id,d.category_mapping_id,NULL::uuid,'unclassified_expense',r.cause='ordinary_expense'
 FROM crest.unclassified_expense_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id)
 UNION ALL SELECT d.business_id,d.id,d.mapping_id,NULL::uuid,'unclassified_capital',r.cause IN('fixed_asset','prepaid')
 FROM crest.unclassified_capital_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id)
 UNION ALL SELECT d.business_id,d.id,NULL::uuid,d.channel_version_id,'bank_error_return',r.cause='bank_error_return'
 FROM crest.unclassified_bank_returns d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id)
 UNION ALL SELECT d.business_id,d.id,p.payable_mapping_id,NULL::uuid,'payable_resolution',r.cause='payable_settlement'
 FROM crest.unclassified_payable_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id)
 LEFT JOIN crest.supplier_payables p ON(p.business_id,p.id)=(d.business_id,d.payable_id)
 UNION ALL SELECT d.business_id,d.id,d.transit_mapping_id,NULL::uuid,'unclassified_transfer',r.cause='transfer_dispatch'
 FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id)
), expected AS (
 SELECT i.business_id,i.event_id,m.account_id,'unclassified_outflow_clearing'::text AS purpose,i.cents::numeric AS debit_cents,0::numeric AS credit_cents,i.clearing_mapping_id AS fixed_mapping_id,NULL::uuid AS money_movement_id,i.id AS unclassified_money_item_id
 FROM crest.unclassified_money_items i LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(i.business_id,i.clearing_mapping_id)
 UNION ALL SELECT i.business_id,i.event_id,v.account_id,'unclassified_outflow_money',0::numeric,i.cents::numeric,NULL::uuid,i.money_movement_id,i.id
 FROM crest.unclassified_money_items i LEFT JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(i.business_id,i.channel_version_id)
 UNION ALL SELECT r.business_id,r.event_id,CASE WHEN f.prefix='bank_error_return' THEN v.account_id ELSE m.account_id END,
  f.prefix||CASE WHEN f.prefix='bank_error_return' THEN '_money' ELSE '_target' END,
  CASE WHEN r.action='classify' THEN r.cents ELSE 0 END::numeric,CASE WHEN r.action='reverse' THEN r.cents ELSE 0 END::numeric,
  f.mapping_id,CASE WHEN f.prefix='bank_error_return' THEN r.money_movement_id ELSE NULL::uuid END,NULL::uuid
 FROM crest.unclassified_outflow_resolutions r JOIN families f ON(f.business_id,f.id)=(r.business_id,r.id)
 LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(f.business_id,f.mapping_id)
 LEFT JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(f.business_id,f.channel_version_id)
 UNION ALL SELECT r.business_id,r.event_id,m.account_id,f.prefix||'_clearing',
  CASE WHEN r.action='reverse' THEN r.cents ELSE 0 END::numeric,CASE WHEN r.action='classify' THEN r.cents ELSE 0 END::numeric,i.clearing_mapping_id,NULL::uuid,NULL::uuid
 FROM crest.unclassified_outflow_resolutions r JOIN families f ON(f.business_id,f.id)=(r.business_id,r.id)
 LEFT JOIN crest.unclassified_money_items i ON(i.business_id,i.id)=(r.business_id,r.item_id)
 LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(i.business_id,i.clearing_mapping_id)
 UNION ALL SELECT h.business_id,h.event_id,m.account_id,'capital_recognition_expense',
  CASE WHEN h.action='post' THEN h.cents ELSE 0 END::numeric,CASE WHEN h.action='reverse' THEN h.cents ELSE 0 END::numeric,h.expense_mapping_id,NULL::uuid,NULL::uuid
 FROM crest.capital_recognition_events h LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(h.business_id,h.expense_mapping_id)
 UNION ALL SELECT h.business_id,h.event_id,m.account_id,'capital_recognition_control',
  CASE WHEN h.action='reverse' THEN h.cents ELSE 0 END::numeric,CASE WHEN h.action='post' THEN h.cents ELSE 0 END::numeric,h.control_mapping_id,NULL::uuid,NULL::uuid
 FROM crest.capital_recognition_events h LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(h.business_id,h.control_mapping_id)
), actual AS (
 SELECT l.business_id,j.event_id,l.account_id,l.purpose,l.debit_cents::numeric,l.credit_cents::numeric,l.fixed_mapping_id,l.money_movement_id,l.unclassified_money_item_id
 FROM events e JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id)
 JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id)
) SELECT NOT EXISTS((SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 AND NOT EXISTS(SELECT 1 FROM events e LEFT JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id) GROUP BY e.business_id,e.id HAVING count(j.id)<>1 OR min(j.entry_sequence)<>1)
 AND NOT EXISTS(SELECT 1 FROM families WHERE valid_cause IS DISTINCT FROM true)
 AND NOT EXISTS(SELECT 1 FROM crest.unclassified_outflow_resolutions r LEFT JOIN families f ON(f.business_id,f.id)=(r.business_id,r.id) GROUP BY r.business_id,r.id HAVING count(f.id)<>1)
 AND NOT EXISTS(SELECT 1 FROM events e JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id) JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id)
  CROSS JOIN LATERAL jsonb_each(to_jsonb(l)) field WHERE right(field.key,3)='_id' AND field.key NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','unclassified_money_item_id') AND field.value<>'null'::jsonb)
 AS valid,(SELECT count(*)::int FROM events) AS events,(SELECT count(*)::int FROM actual) AS lines`;

export async function verifyUnclassified173Journal(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 try{
  await verifyRecoveryUnclassified173Sources(snapshot,signal);
  const result=(await snapshot.query(unclassifiedJournalSql)).rows[0];signal.throwIfAborted();
  if(!isLiveRecoveryBackupSnapshot(snapshot)||result?.valid!==true||!Number.isSafeInteger(result.events)||!Number.isSafeInteger(result.lines))throw Error();
  return Object.freeze({events:result.events as number,lines:result.lines as number,expectedPostingLinesVerified:true as const,fullFinancialInterpretationVerified:false as const,completeBackup:false as const});
 }catch{throw Error('RECOVERY_UNCLASSIFIED_JOURNAL_REVIEW_REQUIRED');}
}
