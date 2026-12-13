import { recoveryOwnerSourceVersion } from './recovery-owner-operations177-identity.ts';
import { hasPostedOpeningRecoverySources } from './recovery-opening-source-mode.ts';
// Read-only checks of ACCOUNTING original receipt-root/partition invariants.
// No security-definer execution, new grants, financial posting or repair.
import { isLiveRecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
export class RecoveryFundingRootError extends Error {
  constructor() {
    super('RECOVERY_FUNDING_ROOT_REVIEW_REQUIRED');
    this.name = 'RecoveryFundingRootError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new RecoveryFundingRootError();
}
export async function verifyRecoveryFundingRoots(snapshot: RecoveryBackupSnapshot, signal: AbortSignal) {
  try {
    require(isLiveRecoveryBackupSnapshot(snapshot));
    signal.throwIfAborted();
    const posted = await hasPostedOpeningRecoverySources(snapshot, signal);
    const edition = await recoveryOwnerSourceVersion(snapshot, signal);
    const identified = edition !== false;
    const earlier = edition === 183 || edition === 184;
    const mode = (
      await snapshot.query(
        "SELECT current_setting('transaction_read_only') AS read_only,current_setting('transaction_isolation') AS isolation",
      )
    ).rows[0];
    require(mode?.read_only === 'on' && mode.isolation === 'repeatable read');
    // P35 retains one customer-neutral receipt root. A later identification
    // creates a customer lot and does not manufacture a second payment.
    // A pre-opening receipt must explain exactly one matching funding root.
    const earlierRoots = earlier
      ? `
   AND NOT EXISTS(SELECT 1 FROM
    (SELECT business_id,id,customer_id,cents,currency FROM crest.funding_origins
      WHERE payment_id IS NULL AND opening_root_id IS NULL AND opening_cutover_id IS NULL AND customer_id IS NOT NULL) o
     FULL JOIN (SELECT business_id,id,customer_id,cents FROM crest.legacy_settlements WHERE kind='register') r
      ON (r.business_id,r.id)=(o.business_id,o.id)
     WHERE r.id IS NULL OR o.id IS NULL OR o.currency IS DISTINCT FROM 'USD'
       OR (o.customer_id,o.cents) IS DISTINCT FROM (r.customer_id,r.cents))
   AND NOT EXISTS(SELECT 1 FROM crest.funding_origins
      WHERE payment_id IS NULL AND opening_root_id IS NULL AND opening_cutover_id IS NOT NULL)
 `
      : '';
    const deposits = identified
      ? `
   AND NOT EXISTS(SELECT 1 FROM crest.unclassified_money_items i
    LEFT JOIN crest.funding_origins o ON (o.business_id,o.id)=(i.business_id,i.funding_origin_id)
    WHERE i.kind='inflow' AND (o.id IS NULL OR o.payment_id IS NOT NULL OR o.opening_root_id IS NOT NULL
      OR o.opening_cutover_id IS NOT NULL OR o.customer_id IS NOT NULL OR o.cents<=0
      OR o.currency IS DISTINCT FROM 'USD' OR o.cents IS DISTINCT FROM i.cents))
   AND NOT EXISTS(SELECT 1 FROM crest.funding_origins o
     LEFT JOIN crest.unclassified_money_items i ON (i.business_id,i.funding_origin_id,i.kind)=(o.business_id,o.id,'inflow')
     WHERE o.payment_id IS NULL AND o.opening_root_id IS NULL ${earlier ? 'AND o.customer_id IS NULL' : ''}
     GROUP BY o.business_id,o.id HAVING count(i.id)<>1)
   AND NOT EXISTS(SELECT 1 FROM crest.unclassified_money_items i
     JOIN crest.funding_partitions p ON (p.business_id,p.origin_id)=(i.business_id,i.funding_origin_id)
     WHERE i.kind='inflow' AND (p.position<>1 OR p.first_cent<>1 OR p.last_cent<>i.cents))`
      : '';
    const openingRoots = posted
      ? `SELECT
   NOT EXISTS(SELECT 1 FROM crest.funding_origins r LEFT JOIN crest.payments p ON p.business_id=r.business_id AND p.id=r.payment_id
    WHERE r.payment_id IS NOT NULL AND (p.id IS NULL OR r.cents<=0 OR r.currency IS DISTINCT FROM 'USD' OR r.cents IS DISTINCT FROM p.gross_cents OR r.customer_id IS DISTINCT FROM p.customer_id OR r.opening_root_id IS NOT NULL OR r.opening_cutover_id IS NOT NULL))
   AND NOT EXISTS(SELECT 1 FROM crest.payments p LEFT JOIN crest.funding_origins r ON r.business_id=p.business_id AND r.payment_id=p.id WHERE r.id IS NULL)
   AND (SELECT count(*) FROM crest.funding_origins WHERE payment_id IS NOT NULL)=(SELECT count(*) FROM crest.payments)
   AND NOT EXISTS(SELECT 1 FROM crest.funding_origins r
    LEFT JOIN crest.opening_cutovers c ON c.business_id=r.business_id AND c.id=r.opening_cutover_id
    LEFT JOIN crest.opening_funds_origins o ON o.business_id=r.business_id AND o.id=r.opening_root_id
    LEFT JOIN LATERAL(SELECT sum(l.original_cents::numeric) AS cents,count(DISTINCT l.customer_id) AS customers,min(l.customer_id::text)::uuid AS customer FROM crest.customer_fund_lots l WHERE l.business_id=r.business_id AND l.origin_id=r.id AND l.opening_cutover_id=r.opening_cutover_id AND l.opening_item_id IS NOT NULL) t ON true
    WHERE r.payment_id IS NULL ${identified ? 'AND r.opening_root_id IS NOT NULL' : ''} AND (c.id IS NULL OR o.id IS NULL OR r.cents<=0 OR r.currency IS DISTINCT FROM 'USD' OR t.cents IS DISTINCT FROM r.cents::numeric OR r.customer_id IS DISTINCT FROM CASE WHEN t.customers=1 THEN t.customer END)) ${deposits} ${earlierRoots} AS valid`
      : null;
    const payments = (
      await snapshot.query(
        openingRoots ??
          `SELECT
   NOT EXISTS(SELECT 1 FROM crest.funding_origins r LEFT JOIN crest.payments p ON p.business_id=r.business_id AND p.id=r.payment_id
    WHERE p.id IS NULL OR r.cents<=0 OR r.currency IS DISTINCT FROM 'USD' OR r.cents IS DISTINCT FROM p.gross_cents OR r.customer_id IS DISTINCT FROM p.customer_id)
   AND NOT EXISTS(SELECT 1 FROM crest.payments p LEFT JOIN crest.funding_origins r ON r.business_id=p.business_id AND r.payment_id=p.id WHERE r.id IS NULL)
   AND (SELECT count(*) FROM crest.funding_origins)=(SELECT count(*) FROM crest.payments)
   AS valid`,
      )
    ).rows[0];
    require(payments?.valid === true);
    signal.throwIfAborted();
    require(isLiveRecoveryBackupSnapshot(snapshot));
    const partitions = (
      await snapshot.query(`WITH ordered AS (
   SELECT p.*,row_number() OVER(PARTITION BY p.business_id,p.origin_id ORDER BY p.position,p.id) AS ordinal,
    lag(p.last_cent::numeric,1,0::numeric) OVER(PARTITION BY p.business_id,p.origin_id ORDER BY p.position,p.id) AS prior
   FROM crest.funding_partitions p
  ) SELECT
   NOT EXISTS(SELECT 1 FROM ordered p LEFT JOIN crest.funding_origins r ON r.business_id=p.business_id AND r.id=p.origin_id
    WHERE r.id IS NULL OR p.position IS DISTINCT FROM p.ordinal OR p.position<1 OR p.position>${earlier ? 'CASE WHEN r.payment_id IS NULL AND (r.opening_root_id IS NOT NULL OR r.customer_id IS NOT NULL) THEN 200 ELSE 180 END' : posted ? 'CASE WHEN r.opening_root_id IS NOT NULL THEN 200 ELSE 180 END' : '180'} OR p.first_cent<=0 OR p.last_cent<p.first_cent
     OR p.first_cent::numeric<>p.prior+1 OR p.last_cent>r.cents)
   AND NOT EXISTS(SELECT 1 FROM crest.funding_origins r LEFT JOIN (
    SELECT business_id,origin_id,count(*) AS n,max(last_cent) AS last_cent,sum(last_cent::numeric-first_cent::numeric+1) AS cents
    FROM crest.funding_partitions GROUP BY business_id,origin_id
   ) p ON p.business_id=r.business_id AND p.origin_id=r.id WHERE p.n IS NULL OR p.last_cent IS DISTINCT FROM r.cents OR p.cents IS DISTINCT FROM r.cents::numeric)
   AS valid`)
    ).rows[0];
    require(partitions?.valid === true);
    signal.throwIfAborted();
    require(isLiveRecoveryBackupSnapshot(snapshot));
    // Restored/recredited lots may reuse an original root. Do not demand that
    // descendants form a new root or that their original amounts sum to a root.
    // Starting at the verified decision prevents a disconnected cycle, or
    // another customer's share of the deposit, from qualifying as a source.
    const lineage = identified
      ? `WITH RECURSIVE identified_lots AS (
   SELECT l.business_id,l.id,l.origin_id,l.parent_partition_id,l.customer_id
   FROM crest.customer_fund_lots l
   JOIN crest.clearing_decisions d ON (d.business_id,d.id)=(l.business_id,l.clearing_decision_id)
   JOIN crest.unclassified_money_items i ON (i.business_id,i.id,i.funding_origin_id)=(l.business_id,d.item_id,l.origin_id)
   WHERE i.kind='inflow' AND (d.id,d.action,d.cause,d.target_id,d.cents)=(l.id,'classify','customer_payment',l.customer_id,l.original_cents)
     AND l.opening_cutover_id IS NULL AND l.opening_item_id IS NULL
   ${earlier ? `UNION
   SELECT l.business_id,l.id,l.origin_id,l.parent_partition_id,l.customer_id
   FROM crest.customer_fund_lots l
   JOIN crest.legacy_settlements d ON (d.business_id,d.id,d.customer_id,d.root_id,d.cents)=(l.business_id,l.id,l.customer_id,l.origin_id,l.original_cents)
   JOIN crest.legacy_settlements prior ON (prior.business_id,prior.id,prior.customer_id,prior.kind)=(d.business_id,d.root_id,d.customer_id,'register')
   WHERE d.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery')
    AND l.parent_partition_id=(d.review->>'partitionId')::uuid
    AND num_nonnulls(l.opening_cutover_id,l.opening_item_id,l.clearing_decision_id,l.unapplication_id)=0` : ''}
   UNION
   SELECT child.business_id,child.id,child.origin_id,child.parent_partition_id,child.customer_id
   FROM identified_lots parent
   JOIN crest.customer_fund_applications a ON (a.business_id,a.fund_lot_id)=(parent.business_id,parent.id)
   JOIN crest.allocation_unapplications u ON (u.business_id,u.fund_application_id)=(a.business_id,a.id)
   JOIN crest.customer_fund_lots child ON (child.business_id,child.unapplication_id)=(u.business_id,u.id)
   WHERE (child.origin_id,child.parent_partition_id,child.customer_id)=(parent.origin_id,parent.parent_partition_id,parent.customer_id)
    AND u.first_cent>=a.first_cent AND u.last_cent<=a.last_cent
 )`
      : '';
    const lots = (
      await snapshot.query(`${lineage} SELECT NOT EXISTS(
   SELECT 1 FROM crest.customer_fund_lots l
   LEFT JOIN crest.funding_origins r ON r.business_id=l.business_id AND r.id=l.origin_id
   LEFT JOIN crest.funding_partitions p ON p.business_id=l.business_id AND p.id=l.parent_partition_id
   WHERE r.id IS NULL OR p.id IS NULL OR p.origin_id IS DISTINCT FROM r.id OR ${
     posted
       ? `(r.payment_id IS NOT NULL AND l.customer_id IS DISTINCT FROM r.customer_id OR r.payment_id IS NULL AND ${
           identified
             ? `NOT EXISTS(SELECT 1 FROM identified_lots d WHERE (d.business_id,d.id)=(l.business_id,l.id)) AND`
             : ''
         } NOT EXISTS(SELECT 1 FROM crest.customer_fund_lots original WHERE original.business_id=l.business_id AND original.origin_id=l.origin_id AND original.parent_partition_id=l.parent_partition_id AND original.customer_id=l.customer_id AND original.opening_cutover_id=r.opening_cutover_id AND original.opening_item_id IS NOT NULL))`
       : 'l.customer_id IS DISTINCT FROM r.customer_id'
   }
    OR l.original_cents<=0 OR l.original_cents::numeric>p.last_cent::numeric-p.first_cent::numeric+1
  ) AS valid`)
    ).rows[0];
    require(lots?.valid === true);
    signal.throwIfAborted();
    require(isLiveRecoveryBackupSnapshot(snapshot));
    return Object.freeze({
      profile: 'crest.funding-root-integrity.v1' as const,
      paymentRootClosureVerified: true as const,
      originalPartitionClosureVerified: true as const,
      fundLotRootLineageVerified: true as const,
      fullBusinessReconciliationVerified: false as const,
      completeBackup: false as const,
    });
  } catch {
    throw new RecoveryFundingRootError();
  }
}
