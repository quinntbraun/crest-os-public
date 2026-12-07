import {isLiveRecoveryBackupSnapshot,type RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {unclassified173History} from './unclassified173-identity.ts';

// ACCOUNTING P35/24.4: independently interpret the retained sources, not their
// stored journal totals or the database's posting-verification functions.
export const unclassifiedInflowJournalSql=`WITH sources AS (
 SELECT i.business_id,i.event_id,i.id AS item_id,'deposit'::text AS kind,i.cents,i.actual_on AS effective_on,
 i.clearing_mapping_id,i.channel_version_id,i.money_movement_id,i.evidence_id,i.funding_origin_id,
 1::bigint AS direction,i.cents>0 AND i.funding_origin_id IS NOT NULL AS valid_source
 FROM crest.unclassified_money_items i WHERE i.kind='inflow'
 UNION ALL
 SELECT r.business_id,r.event_id,r.item_id,r.action,r.cents,r.effective_on,r.clearing_mapping_id,
 r.channel_version_id,r.money_movement_id,r.evidence_id,r.funding_origin_id,
 CASE r.action WHEN 'return' THEN -1 WHEN 'bank_recredit' THEN 1 END,
 r.action IN('return','bank_recredit') AND r.cents>0 AND i.kind='inflow'
 AND r.funding_origin_id=i.funding_origin_id AND r.effective_on>=i.actual_on
 FROM crest.unclassified_inflow_returns r LEFT JOIN crest.unclassified_money_items i ON(i.business_id,i.id)=(r.business_id,r.item_id)
), events AS (
 SELECT e.* FROM crest.financial_events e WHERE e.template='P35'
 OR EXISTS(SELECT 1 FROM sources s WHERE(s.business_id,s.event_id)=(e.business_id,e.id))
), expected AS (
 SELECT s.business_id,s.event_id,m.account_id,
 CASE WHEN s.kind='deposit' THEN 'unclassified_inflow_clearing' ELSE 'unclassified_inflow_return_clearing' END AS purpose,
 CASE WHEN s.direction=-1 THEN s.cents ELSE 0 END::numeric AS debit_cents,
 CASE WHEN s.direction=1 THEN s.cents ELSE 0 END::numeric AS credit_cents,
 s.clearing_mapping_id AS fixed_mapping_id,NULL::uuid AS money_movement_id,s.item_id AS unclassified_money_item_id
 FROM sources s LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(s.business_id,s.clearing_mapping_id)
 UNION ALL
 SELECT s.business_id,s.event_id,v.account_id,
 CASE WHEN s.kind='deposit' THEN 'unclassified_inflow_money' ELSE 'unclassified_inflow_return_money' END,
 CASE WHEN s.direction=1 THEN s.cents ELSE 0 END::numeric,
 CASE WHEN s.direction=-1 THEN s.cents ELSE 0 END::numeric,NULL::uuid,s.money_movement_id,s.item_id
 FROM sources s LEFT JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(s.business_id,s.channel_version_id)
), actual AS (
 SELECT l.business_id,j.event_id,l.account_id,l.purpose,l.debit_cents::numeric,l.credit_cents::numeric,
 l.fixed_mapping_id,l.money_movement_id,l.unclassified_money_item_id
 FROM events e JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id)
 JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id)
) SELECT
 NOT EXISTS((SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 AND NOT EXISTS(SELECT 1 FROM sources WHERE valid_source IS DISTINCT FROM true)
 AND NOT EXISTS(SELECT 1 FROM events e LEFT JOIN sources s ON(s.business_id,s.event_id)=(e.business_id,e.id)
 GROUP BY e.business_id,e.id HAVING count(s.event_id)<>1)
 AND NOT EXISTS(SELECT 1 FROM sources s LEFT JOIN events e ON(e.business_id,e.id)=(s.business_id,s.event_id)
 WHERE e.id IS NULL OR(e.template,e.template_version,e.event_sequence,e.effective_on,e.unclassified_money_item_id)
 IS DISTINCT FROM('P35',1,1,s.effective_on,s.item_id))
 AND NOT EXISTS(SELECT 1 FROM events e LEFT JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id)
 GROUP BY e.business_id,e.id HAVING count(j.id)<>1 OR min(j.entry_sequence)<>1)
 AND NOT EXISTS(SELECT 1 FROM sources s
 LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(s.business_id,s.clearing_mapping_id)
 LEFT JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(s.business_id,s.channel_version_id)
 LEFT JOIN crest.funding_origins f ON(f.business_id,f.id)=(s.business_id,s.funding_origin_id)
 WHERE m.id IS NULL OR m.purpose<>'unidentified_inflow' OR v.id IS NULL OR f.id IS NULL)
 AND NOT EXISTS(SELECT 1 FROM sources s
 LEFT JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(s.business_id,s.channel_version_id)
 LEFT JOIN crest.money_movements z ON(z.business_id,z.event_id)=(s.business_id,s.event_id)
 LEFT JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(s.business_id,s.evidence_id)
 WHERE(z.id,z.account_id,z.evidence_id,z.signed_cents,z.unclassified_money_item_id,x.currency,x.signed_cents)
 IS DISTINCT FROM(s.money_movement_id,v.account_id,s.evidence_id,s.direction*s.cents,s.item_id,'USD',s.direction*s.cents))
 AND NOT EXISTS(SELECT 1 FROM sources s LEFT JOIN crest.money_movements z ON(z.business_id,z.event_id)=(s.business_id,s.event_id)
 GROUP BY s.business_id,s.event_id HAVING count(z.id)<>1)
 AND NOT EXISTS(SELECT 1 FROM events e CROSS JOIN LATERAL jsonb_each(to_jsonb(e)) field
 WHERE right(field.key,3)='_id' AND field.key NOT IN('business_id','id','group_id','period_id','unclassified_money_item_id') AND field.value<>'null'::jsonb)
 AND NOT EXISTS(SELECT 1 FROM events e JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id)
 JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id) CROSS JOIN LATERAL jsonb_each(to_jsonb(l)) field
 WHERE right(field.key,3)='_id' AND field.key NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','unclassified_money_item_id') AND field.value<>'null'::jsonb)
 AS valid,(SELECT count(*)::int FROM events) AS events,(SELECT count(*)::int FROM actual) AS lines,
 (SELECT count(*)::int FROM sources WHERE kind='deposit') AS deposits,
 (SELECT count(*)::int FROM sources WHERE kind='return') AS returns,
 (SELECT count(*)::int FROM sources WHERE kind='bank_recredit') AS bank_recredits`;

export async function verifyUnclassifiedInflowJournal(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 try{
  signal.throwIfAborted();
  if(!isLiveRecoveryBackupSnapshot(snapshot)||snapshot.databaseRole!=='crest_backup_reader')throw Error();
  const history=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  if(!unclassified173History(history))throw Error();
  const row=(await snapshot.query(unclassifiedInflowJournalSql)).rows[0];signal.throwIfAborted();
  if(!isLiveRecoveryBackupSnapshot(snapshot)||row?.valid!==true
   ||!['events','lines','deposits','returns','bank_recredits'].every(key=>Number.isSafeInteger(row[key])&&row[key]>=0)
   ||row.events!==row.deposits+row.returns+row.bank_recredits||row.lines!==row.events*2)throw Error();
  return Object.freeze({events:row.events as number,lines:row.lines as number,deposits:row.deposits as number,returns:row.returns as number,
   bankRecredits:row.bank_recredits as number,expectedPostingLinesVerified:true as const,fullFinancialInterpretationVerified:false as const,completeBackup:false as const});
 }catch{throw Error('RECOVERY_UNCLASSIFIED_INFLOW_JOURNAL_REVIEW_REQUIRED');}
}
