import { isVolumeEdition } from '../export/volume-edition.ts';
import { verifyRecoveryCurrentUnclassifiedIdentity } from './recovery-current-accounting175-identity.ts';
import { verifyUnclassified173Journal } from './recovery-unclassified-journal.ts';
import { captureUnclassifiedResolutionHistories } from './recovery-unclassified-resolution-history.ts';
import { verifyCurrentClosing173RecoveryIdentity } from './recovery-current-closing173-identity.ts';
import { verifyCurrent172RecoveryIdentity } from './recovery-current172-identity.ts';
import { verifyCurrent171RecoveryIdentity } from './recovery-current171-identity.ts';
import { verifyCurrent170RecoveryIdentity } from './recovery-current170-identity.ts';
import {
  hasBusinessTransferRecoverySources,
  verifyRecoveryBusinessTransfers,
} from './recovery-business-transfers.ts';
import { hasPostedOpeningRecoverySources } from './recovery-opening-source-mode.ts';
// The sixteen issued/posted source roots required by the registered schema138
// contracts. Drafts are deliberately absent. Restored tips belong to their
// settlement event through components, checked by recovery-funding-ranges.
import { isLiveRecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
type SourceStage =
  | 'identity'
  | 'catalog_identity'
  | 'opening_mode'
  | 'transfer_mode'
  | 'version'
  | 'candidate'
  | 'transaction'
  | 'new_journal'
  | 'event_roots'
  | 'business_sources';
export class RecoveryFinancialSourcesError extends Error {
  readonly stage: SourceStage | undefined;
  constructor(stage?: SourceStage) {
    super('RECOVERY_FINANCIAL_SOURCES_REVIEW_REQUIRED');
    this.name = 'RecoveryFinancialSourcesError';
    this.stage = stage;
  }
}
export async function verifyRecoveryFinancialSources(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
  candidate?:
    | 'ownerCustody'
    | 'ownerFunding'
    | 'ownerOpening'
    | 'ownerActualReturn'
    | 'ownerExternalEvidence'
    | 'ownerExternalMatch'
    | 'ownerExternalMatchCorrections'
    | 'ownerCustodyFees'
    | 'ownerMixedFees'
    | 'ownerAliases'
    | 'intervalReviews165'
    | 'workspace167',
) {
  let stage: SourceStage = 'identity';
  try {
    if (!isLiveRecoveryBackupSnapshot(snapshot)) throw new RecoveryFinancialSourcesError();
    signal.throwIfAborted();
    stage = 'catalog_identity';
    await verifyCurrent170RecoveryIdentity(snapshot, signal);
    const exactClosing171 = await verifyCurrent171RecoveryIdentity(snapshot, signal),
      exactClosing172 = await verifyCurrent172RecoveryIdentity(snapshot, signal),
      exactClosing173 = await verifyCurrentClosing173RecoveryIdentity(snapshot, signal),
      exactUnclassified = await verifyRecoveryCurrentUnclassifiedIdentity(snapshot, signal);
    stage = 'opening_mode';
    const posted = await hasPostedOpeningRecoverySources(snapshot, signal);
    stage = 'transfer_mode';
    const transfers = await hasBusinessTransferRecoverySources(snapshot, signal);
    stage = 'version';
    const openingTransfers = (
      await snapshot.query('SELECT count(*)::integer AS count FROM supabase_migrations.schema_migrations')
    ).rows[0]?.count;
    const earlierPayments = (openingTransfers === 183 || openingTransfers === 184) && exactUnclassified;
    const reviewedBooks =
      (openingTransfers === 181 || openingTransfers === 182 || openingTransfers === 183 || openingTransfers === 184) && exactUnclassified;
    const ownerOperations =
      (openingTransfers === 177 || isVolumeEdition(openingTransfers)) && exactUnclassified;
    const workspaceInstalled =
      [167, 168, 169, 170].includes(openingTransfers) ||
      (openingTransfers === 171 && exactClosing171) ||
      (openingTransfers === 172 && exactClosing172) ||
      (openingTransfers === 173 && exactClosing173) ||
      ([174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184].includes(openingTransfers) && exactUnclassified);
    const hasFees =
      workspaceInstalled ||
      [150, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166].includes(
        openingTransfers,
      );
    const hasOpeningTransfers = openingTransfers === 148 || openingTransfers === 149 || hasFees;
    const workspace = candidate === 'workspace167' || (candidate === undefined && workspaceInstalled);
    if (workspace && !workspaceInstalled) throw new RecoveryFinancialSourcesError();
    stage = 'candidate';
    const interval =
        workspace ||
        candidate === 'intervalReviews165' ||
        (candidate === undefined && (openingTransfers === 165 || openingTransfers === 166)),
      aliases =
        interval ||
        candidate === 'ownerAliases' ||
        (candidate === undefined && (openingTransfers === 163 || openingTransfers === 164)),
      mixedFees =
        candidate === 'ownerMixedFees' ||
        (candidate === undefined && (openingTransfers === 161 || openingTransfers === 162)),
      custodyFees = candidate === 'ownerCustodyFees',
      corrections =
        aliases ||
        mixedFees ||
        custodyFees ||
        candidate === 'ownerExternalMatchCorrections' ||
        (candidate === undefined && openingTransfers === 160),
      matching =
        corrections ||
        candidate === 'ownerExternalMatch' ||
        (candidate === undefined && openingTransfers === 159),
      externalEvidence =
        matching ||
        candidate === 'ownerExternalEvidence' ||
        (candidate === undefined && openingTransfers === 158);
    if (externalEvidence) candidate = 'ownerActualReturn';
    if (
      candidate !== undefined &&
      (!['ownerCustody', 'ownerFunding', 'ownerOpening', 'ownerActualReturn'].includes(candidate) || !hasFees)
    )
      throw new RecoveryFinancialSourcesError();
    stage = 'transaction';
    const mode = (
      await snapshot.query(
        "SELECT current_setting('transaction_read_only') AS read_only,current_setting('transaction_isolation') AS isolation",
      )
    ).rows[0];
    if (mode?.read_only !== 'on' || mode.isolation !== 'repeatable read')
      throw new RecoveryFinancialSourcesError();
    stage = 'new_journal';
    // From 177 the retained source includes P16, P35 and typed liabilities.
    // Enforce posting and closing consistency on that same read-only snapshot.
    // 178 pairs its SQL checks with inline replay for the 177 envelope.
    if (exactUnclassified) {
      if (!ownerOperations) await verifyUnclassified173Journal(snapshot, signal);
      await captureUnclassifiedResolutionHistories(snapshot, signal, ownerOperations ? 177 : 173);
    }
    stage = 'event_roots';
    // One multiset comparison catches orphans, omissions and duplicates on
    // either side. A repeated anti-join over the materialized CTE caused the
    // planner to rescan tens of thousands of rows per source after ANALYZE.
    const result = (
      await snapshot.query(`WITH sources AS (
   SELECT business_id,id,'invoice_id' AS kind FROM crest.invoices
   UNION ALL SELECT business_id,id,'payment_id' FROM crest.payments
   UNION ALL SELECT business_id,id,'posted_expense_id' FROM crest.posted_expenses
   UNION ALL SELECT business_id,id,'unapplication_id' FROM crest.allocation_unapplications
   UNION ALL SELECT business_id,id,'fund_application_id' FROM crest.customer_fund_applications
   UNION ALL SELECT business_id,id,'tip_realization_id' FROM crest.tip_realizations WHERE restored_settlement_component_id IS NULL
   UNION ALL SELECT business_id,id,'invoice_credit_id' FROM crest.invoice_credits
   UNION ALL SELECT business_id,id,'service_refund_id' FROM crest.service_credit_refunds
   UNION ALL SELECT business_id,id,'excess_return_id' FROM crest.excess_receipt_returns
   UNION ALL SELECT business_id,id,'tip_return_id' FROM crest.tip_returns
   UNION ALL SELECT business_id,id,'collection_failure_id' FROM crest.collection_failures
   UNION ALL SELECT business_id,id,'refund_transfer_adjustment_id' FROM crest.refund_transfer_adjustments
   UNION ALL SELECT business_id,id,'collection_failure_recredit_id' FROM crest.collection_failure_recredits
   UNION ALL SELECT business_id,id,'collection_failure_settlement_id' FROM crest.collection_failure_settlements
   UNION ALL SELECT business_id,id,'supplier_payable_id' FROM crest.supplier_payables${posted ? ' WHERE opening_cutover_id IS NULL' : ''}
   UNION ALL SELECT business_id,id,'supplier_payable_settlement_id' FROM crest.supplier_payable_settlements
   ${posted ? "UNION ALL SELECT business_id,id,'opening_cutover_id' FROM crest.opening_cutovers" : ''}
   ${transfers ? "UNION ALL SELECT business_id,id,'business_transfer_leg_id' FROM crest.business_transfer_legs" + (exactUnclassified ? ' WHERE unclassified_dispatch_resolution_id IS NULL' : '') : ''}
   ${hasOpeningTransfers ? "UNION ALL SELECT business_id,id,'opening_transfer_settlement_id' FROM crest.opening_transfer_settlements" : ''}
   ${hasFees ? "UNION ALL SELECT business_id,id,'money_account_fee_id' FROM crest.money_account_fees" : ''}
   ${candidate !== undefined ? "UNION ALL SELECT business_id,id,'owner_settlement_id' FROM crest.owner_settlements" : ''}
   ${candidate === 'ownerFunding' || candidate === 'ownerOpening' || candidate === 'ownerActualReturn' ? "UNION ALL SELECT business_id,id,'owner_funding_correction_id' FROM crest.owner_funding_corrections" : ''}
   ${candidate === 'ownerOpening' || candidate === 'ownerActualReturn' ? "UNION ALL SELECT business_id,id,'owner_capital_return_reversal_id' FROM crest.owner_capital_return_reversals" : ''}
   ${candidate === 'ownerActualReturn' ? "UNION ALL SELECT business_id,id,'owner_actual_capital_return_id' FROM crest.owner_actual_capital_returns" : ''}
   ${
     exactUnclassified
       ? `UNION ALL SELECT business_id,id,'unclassified_money_item_id' FROM crest.unclassified_money_items
   UNION ALL SELECT business_id,event_id,'unclassified_resolution_event_id' FROM crest.unclassified_outflow_resolutions GROUP BY business_id,event_id
   UNION ALL SELECT business_id,id,'capital_recognition_event_id' FROM crest.capital_recognition_events`
       : ''
   }
   ${
     ownerOperations
       ? `UNION ALL SELECT business_id,id,'inflow_return_id' FROM crest.unclassified_inflow_returns
    UNION ALL SELECT business_id,id,'clearing_decision_id' FROM crest.clearing_decisions WHERE kind IN ('inflow','claim')`
       : ''
   }
  ${reviewedBooks ? "UNION ALL SELECT business_id,id,'book_adjustment_id' FROM crest.book_adjustments WHERE kind<>'split_purchase'" : ''}
  ${earlierPayments ? "UNION ALL SELECT business_id,id,'legacy_settlement_id' FROM crest.legacy_settlements WHERE kind<>'register'" : ''}
 ), event_sources AS (
   SELECT e.business_id,e.id AS event_id,r.kind,r.source_id FROM crest.financial_events e
   CROSS JOIN LATERAL (VALUES
    ('invoice_id',e.invoice_id),('payment_id',e.payment_id),('posted_expense_id',e.posted_expense_id),
    ('unapplication_id',e.unapplication_id),('fund_application_id',e.fund_application_id),('tip_realization_id',e.tip_realization_id),
    ('invoice_credit_id',e.invoice_credit_id),('service_refund_id',e.service_refund_id),('excess_return_id',e.excess_return_id),
    ('tip_return_id',e.tip_return_id),('collection_failure_id',e.collection_failure_id),('refund_transfer_adjustment_id',e.refund_transfer_adjustment_id),
    ('collection_failure_recredit_id',e.collection_failure_recredit_id),('collection_failure_settlement_id',e.collection_failure_settlement_id),
    ('supplier_payable_id',e.supplier_payable_id),('supplier_payable_settlement_id',e.supplier_payable_settlement_id)${posted ? ",('opening_cutover_id',e.opening_cutover_id)" : ''}
    ${transfers ? ",('business_transfer_leg_id',e.business_transfer_leg_id)" : ''}
    ${hasOpeningTransfers ? ",('opening_transfer_settlement_id',e.opening_transfer_settlement_id)" : ''}
    ${hasFees ? ",('money_account_fee_id',e.money_account_fee_id)" : ''}
    ${candidate !== undefined ? ",('owner_settlement_id',e.owner_settlement_id)" : ''}
    ${candidate === 'ownerFunding' || candidate === 'ownerOpening' || candidate === 'ownerActualReturn' ? ",('owner_funding_correction_id',e.owner_funding_correction_id)" : ''}
    ${candidate === 'ownerOpening' || candidate === 'ownerActualReturn' ? ",('owner_capital_return_reversal_id',e.owner_capital_return_reversal_id)" : ''}
    ${candidate === 'ownerActualReturn' ? ",('owner_actual_capital_return_id',e.owner_actual_capital_return_id)" : ''}
   ${
     ownerOperations
       ? `,('unclassified_money_item_id',CASE WHEN EXISTS(
       SELECT 1 FROM crest.unclassified_money_items i WHERE (i.business_id,i.id,i.event_id)=(e.business_id,e.unclassified_money_item_id,e.id)
     ) THEN e.unclassified_money_item_id END)`
       : exactUnclassified
         ? ",('unclassified_money_item_id',e.unclassified_money_item_id)"
         : ''
   }
   ) r(kind,source_id) WHERE r.source_id IS NOT NULL
   ${
     exactUnclassified
       ? `UNION ALL SELECT business_id,id,'unclassified_resolution_event_id',id FROM crest.financial_events WHERE template='P34'
   UNION ALL SELECT business_id,event_id,'capital_recognition_event_id',id FROM crest.capital_recognition_events`
       : ''
   }
   ${
     ownerOperations
       ? `UNION ALL SELECT business_id,event_id,'inflow_return_id',id FROM crest.unclassified_inflow_returns
    UNION ALL SELECT business_id,event_id,'clearing_decision_id',id FROM crest.clearing_decisions WHERE kind IN ('inflow','claim')`
       : ''
   }
  ${
    reviewedBooks
      ? `UNION ALL SELECT b.business_id,e.id,'book_adjustment_id',b.id FROM crest.book_adjustments b
      JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
      JOIN crest.atomic_finance_groups g ON (g.business_id,g.id,g.operation_id)=(b.business_id,e.group_id,b.operation_id)
      WHERE b.kind<>'split_purchase'`
      : ''
  }
  ${
    earlierPayments
      ? `UNION ALL SELECT d.business_id,e.id,'legacy_settlement_id',d.id FROM crest.legacy_settlements d
    JOIN crest.financial_events e ON (e.business_id,e.id,e.template,e.effective_on)=(d.business_id,d.id,d.review->>'template',d.effective_on)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id,g.operation_id)=(d.business_id,e.group_id,d.operation_id)
    WHERE d.kind<>'register' AND d.event_id=d.id`
      : ''
  }
 ), links AS (
   SELECT business_id,kind,id AS origin,true AS declared FROM sources
   UNION ALL SELECT business_id,kind,source_id,false FROM event_sources
  ) SELECT
   NOT EXISTS(SELECT FROM links GROUP BY business_id,kind,origin
     HAVING origin IS NULL OR count(*) FILTER (WHERE declared)<>1 OR count(*) FILTER(WHERE NOT declared)<>1)
   AND NOT EXISTS(
     SELECT business_id,id FROM crest.financial_events
     EXCEPT SELECT business_id,event_id FROM event_sources
   )
   AS valid`)
    ).rows[0];
    signal.throwIfAborted();
    if (!isLiveRecoveryBackupSnapshot(snapshot) || result?.valid !== true)
      throw new RecoveryFinancialSourcesError();
    stage = 'business_sources';
    if (transfers)
      return await verifyRecoveryBusinessTransfers(
        snapshot,
        signal,
        workspace
          ? 'workspace167'
          : interval
            ? 'intervalReviews165'
            : aliases
              ? 'ownerAliases'
              : mixedFees
                ? 'ownerMixedFees'
                : custodyFees
                  ? 'ownerCustodyFees'
                  : corrections
                    ? 'ownerExternalMatchCorrections'
                    : matching
                      ? 'ownerExternalMatch'
                      : externalEvidence
                        ? 'ownerExternalEvidence'
                        : candidate,
      );
  } catch {
    throw new RecoveryFinancialSourcesError(stage);
  }
}
