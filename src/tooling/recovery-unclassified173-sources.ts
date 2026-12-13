// Read-only source closure for the proposed P33/P34 and capital-recognition roots.
// This supplements, and never replaces, the existing financial integrity checks.
import {isLiveRecoveryBackupSnapshot,type RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {unclassified173History} from './unclassified173-identity.ts';
import {unclassified174History} from './unclassified174-identity.ts';
import {currentAccounting175History} from './current-accounting175-identity.ts';
import {resolutionReference176History} from './resolution-reference176-identity.ts';

export const unclassified173FinancialRootsSql=`WITH roots AS (
 SELECT business_id,event_id,id AS source_id,'P33'::text AS template FROM crest.unclassified_money_items WHERE kind='outflow'
 UNION ALL SELECT business_id,event_id,event_id,'P34' FROM crest.unclassified_outflow_resolutions GROUP BY business_id,event_id
 UNION ALL SELECT business_id,event_id,id,CASE kind WHEN 'depreciation' THEN 'P25' WHEN 'prepaid_release' THEN 'P32' END FROM crest.capital_recognition_events
), events AS (
 SELECT * FROM crest.financial_events WHERE template IN('P33','P34','P25','P32')
) SELECT
 NOT EXISTS(SELECT 1 FROM roots r LEFT JOIN events e ON (e.business_id,e.id,e.template)=(r.business_id,r.event_id,r.template)
  WHERE e.id IS NULL OR e.template_version<>1 OR e.zero_effect_reason IS NOT NULL
   OR (r.template='P33' AND e.unclassified_money_item_id IS DISTINCT FROM r.source_id)
   OR (r.template<>'P33' AND e.unclassified_money_item_id IS NOT NULL))
 AND NOT EXISTS(SELECT 1 FROM events e LEFT JOIN roots r ON (r.business_id,r.event_id,r.template)=(e.business_id,e.id,e.template)
  GROUP BY e.business_id,e.id HAVING count(r.source_id)<>1)
 AND NOT EXISTS(SELECT 1 FROM crest.unclassified_money_items WHERE kind<>'outflow')
 AND NOT EXISTS(SELECT 1 FROM crest.business_transfer_legs l LEFT JOIN crest.unclassified_transfer_dispatch_resolutions d
   ON (d.business_id,d.id,d.leg_id,d.transfer_id)=(l.business_id,l.unclassified_dispatch_resolution_id,l.id,l.transfer_id)
  LEFT JOIN crest.unclassified_outflow_resolutions r ON (r.business_id,r.id)=(d.business_id,d.id)
  WHERE l.unclassified_dispatch_resolution_id IS NOT NULL AND (d.id IS NULL OR r.id IS NULL OR r.cause<>'transfer_dispatch' OR r.action<>'classify' OR l.kind<>'dispatch'))
 AND NOT EXISTS(SELECT 1 FROM crest.unclassified_transfer_dispatch_resolutions d
  LEFT JOIN crest.unclassified_outflow_resolutions r ON (r.business_id,r.id)=(d.business_id,d.id)
  LEFT JOIN crest.business_transfer_legs l ON (l.business_id,l.id,l.transfer_id,l.unclassified_dispatch_resolution_id)=
   (d.business_id,d.leg_id,d.transfer_id,CASE r.action WHEN 'reverse' THEN r.reverses_id WHEN 'classify' THEN d.id END)
  WHERE l.id IS NULL OR r.id IS NULL OR r.cause<>'transfer_dispatch')
 AS valid`;

export async function verifyRecoveryUnclassified173Sources(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 try{
  if(!isLiveRecoveryBackupSnapshot(snapshot))throw Error();signal.throwIfAborted();
  const rows=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 177')).rows;
  if(!unclassified173History(rows)&&!unclassified174History(rows)&&!currentAccounting175History(rows)&&!resolutionReference176History(rows))throw Error();
  const mode=(await snapshot.query("SELECT current_setting('transaction_read_only') AS read_only,current_setting('transaction_isolation') AS isolation")).rows[0];
  if(mode?.read_only!=='on'||mode.isolation!=='repeatable read')throw Error();
  const result=(await snapshot.query(unclassified173FinancialRootsSql)).rows;
  signal.throwIfAborted();if(!isLiveRecoveryBackupSnapshot(snapshot)||result.length!==1||result[0]?.valid!==true)throw Error();
 }catch{throw Error('RECOVERY_UNCLASSIFIED173_SOURCES_REVIEW_REQUIRED');}
}
