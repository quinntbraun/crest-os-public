'use client';
import type { FinanceAccountContext } from '../../../client/finance-context';
import { InvoiceSetup } from './invoice-setup';
import { StatementStaging } from './statement-staging';
import { ReconciliationWorkspace } from './reconciliation-workspace';
import { OpeningWorksheet } from './opening-worksheet';
import { OpeningJournalReview } from './opening-journal-review';

export function SetupTools({ context }: { context: FinanceAccountContext }) {
  return (
    <>
      {context.invoiceIssue && <InvoiceSetup businessId={context.businessId} />}
      {context.openingPostedReports && context.statementMatchReview && context.statementMatchDrafts && (
        <ReconciliationWorkspace
          key={'reconciliation:' + context.businessId + ':' + context.binding}
          context={context}
        />
      )}
      {context.statementStaging && (
        <StatementStaging
          key={[context.businessId, context.recoveryEpoch, context.statementCsv, context.writeState].join(
            '.',
          )}
          context={context}
        />
      )}
      {context.openingWorksheet && (
        <OpeningWorksheet
          businessId={context.businessId}
          arPreview={context.openingArPreview === true}
          funds={context.openingFunds === true}
          payables={context.openingPayables === true}
          balanceDetails={context.openingBalanceDetails === true}
        />
      )}
      {context.openingPostedReports &&
        context.openingWorksheet &&
        context.openingArPreview &&
        context.openingFunds &&
        context.openingPayables &&
        context.openingBalanceDetails && (
          <OpeningJournalReview
            key={`${context.businessId}:${context.binding}:${context.recoveryEpoch}`}
            context={context}
          />
        )}
    </>
  );
}
