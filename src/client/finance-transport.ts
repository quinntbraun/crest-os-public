import { wholeBookLimits } from '../reports/analytical-reads.ts';
import { earlierPendingKey, bookPendingKey } from './reviewed-book-pending';
import { clearingPendingKey } from './clearing-pending';
import { createPendingPeriodClosingStore } from './pending-period-closing';
import { createPendingPeriodReopeningStore } from './pending-period-reopening';
import { createPendingCustodyIntervalReviewStore } from './pending-custody-interval-review';
import { createPendingOwnerExternalAliasStore } from './owner-external-alias-pending';
import { createPendingOwnerExternalMatchStore } from './pending-owner-external-match';
import { createPendingOwnerExternalEvidenceStore } from './pending-owner-external-evidence';
import { authentication } from './authentication';
import { startFinanceActivity } from './finance-activity';
import type { Proof } from './authentication';
import { requireFinanceAccount as check } from '../bookkeeping/finance-account-contract';
export const bindingPattern = /^[A-Za-z0-9_-]{43}$/;
// Check references at dispatch, including writes from an editor opened before
// a different save lost its reply. Reads must remain available for recovery.
function checkPendingWrites(route: string) {
  if (
    typeof window === 'undefined' ||
    !/(?:^|-)(save|release|issue|post|approve|confirm|record|submit|prepare)$/.test(route)
  )
    return;
  const storage = window.sessionStorage;
  if (route !== 'reviewed-books-save') check(storage.getItem(bookPendingKey) === null);
  if (route !== 'earlier-payments-save') check(storage.getItem(earlierPendingKey) === null);
  if (route !== 'unclassified-incoming-save') check(storage.getItem(clearingPendingKey) === null);
  if (route !== 'unclassified-outflow-save')
    check(storage.getItem('crest.unclassified-outflow.pending-reference.v1') === null);
  if (route !== 'period-closing-save') check(createPendingPeriodClosingStore(storage).read() === null);
  if (route !== 'period-reopening-save') check(createPendingPeriodReopeningStore(storage).read() === null);
  if (route === 'custody-interval-review-save' || route === 'custody-initial-review-save') {
    check(
      [
        'owner-external-alias',
        'owner-external-evidence',
        'owner-external-match',
        'owner-actual-return',
        'owner-repayment',
        'owner-capital-return',
        'owner-funding-edit',
        'owner-return-reversal',
      ].every((name) => storage.getItem('crest.' + name + '.pending-reference.v1') === null),
    );
  }
  const ownerMoney = route.startsWith('owner-money-') && route.endsWith('-save');
  const evidence = route === 'owner-external-evidence-save';
  const matching = route === 'owner-external-match-save' || route === 'owner-external-match-release';
  const alias = route === 'owner-external-alias-save';
  if (ownerMoney || evidence || matching || alias)
    check(createPendingCustodyIntervalReviewStore(storage).read() === null);
  if (evidence || matching) check(createPendingOwnerExternalAliasStore(storage).read() === null);
  if (alias || ownerMoney || matching)
    check(createPendingOwnerExternalEvidenceStore(storage).read() === null);
  if (alias || ownerMoney || evidence) check(createPendingOwnerExternalMatchStore(storage).read() === null);
}

const MiB = 1024 * 1024;
const oneMiBResponses = new Set([
  'invoice-preparation',
  'invoice-draft-read',
  'invoice-issue-tax-review',
  'invoice-issue-prepare',
  'invoice-issue-read',
  'receipt-options',
  'custody-receipt-options',
  'custody-receipt-plain-options',
  'expense-post-options',
  'physical-money-read',
  'opening-report-journal',
  'excess-return-opening-options',
  'fund-application-options',
  'fund-application-receivable-options',
  'held-tip-options',
  'collection-failure-options',
  'payment-recredit-options',
  'grouped-payment-recredit-options',
  'refund-transfer-options',
]);
export function financeResponseLimit(route: string) {
  if (route.startsWith('statement-staging-csv-')) return MiB;
  if (
    route === 'owner-activity' ||
    route === 'owner-batch' ||
    route.startsWith('reviewed-books-') ||
    route.startsWith('earlier-payments-') ||
    route.startsWith('unclassified-') ||
    route.startsWith('period-closing-') ||
    route.startsWith('period-reopening-') ||
    route.startsWith('custody-initial-review-')
  )
    return 8 * MiB;
  if (
    route.startsWith('custody-interval-review-') ||
    route === 'owner-external-alias-workspace' ||
    route === 'owner-custody-interval-aliases' ||
    route === 'statement-reconciliation-workspace'
  )
    return 6 * MiB;
  if (route.startsWith('owner-external-match-') || route.startsWith('fee-attribution-')) return 4 * MiB;
  if (
    route.startsWith('owner-external-evidence-') ||
    route.startsWith('close-work-review-') ||
    route === 'trial-balance' ||
    route === 'recorded-income-statement' ||
    route === 'statement-match-review' ||
    route.startsWith('opening-worksheet-funds-')
  )
    return 2 * MiB;
  if (route.startsWith('period-close-')) return 16 * MiB;
  if (route.startsWith('opening-journal-') || route === 'statement-reconciliation-review') return 3 * MiB;
  if (route.startsWith('opening-balance-details-') || route.startsWith('opening-worksheet-allocations-'))
    return 4_325_376;
  if (route.startsWith('opening-worksheet-payables-')) return 2_162_688;
  if (
    route.startsWith('money-account-fee-') ||
    route.startsWith('owner-money-') ||
    oneMiBResponses.has(route)
  )
    return MiB;
  return 192 * 1024;
}

export async function postFinance(
  route: string,
  body: object,
  signal: AbortSignal,
  binding?: string,
  existingProof?: Proof,
) {
  checkPendingWrites(route);
  const finish = route === 'context' || route === 'invoice-outstanding' ? () => {} : startFinanceActivity();
  try {
    const bounded = AbortSignal.any([signal, AbortSignal.timeout(wholeBookLimits(route)?.clientMs ?? 40000)]),
      proof = existingProof ?? (await authentication.session(bounded));
    check(!bounded.aborted && bindingPattern.test(proof.csrfToken) && proof.expiresAt > Date.now());
    const response = await fetch('/api/business/finance-accounts/' + route, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: {
        'content-type': 'application/json',
        'x-crest-csrf': proof.csrfToken,
        ...(binding ? { 'x-crest-edit-binding': binding } : {}),
      },
      body: JSON.stringify(body),
      signal: bounded,
    });
    check(
      response.headers.get('cache-control')?.includes('no-store') &&
        /^application\/json(?:;\s*charset=utf-8)?$/i.test(response.headers.get('content-type') ?? ''),
    );
    const reader = response.body?.getReader();
    check(reader);
    const limit = financeResponseLimit(route);
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let text = '',
      bytes = 0;
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.byteLength;
        check(bytes <= limit && !bounded.aborted);
        text += decoder.decode(part.value, { stream: true });
      }
      text += decoder.decode();
    } finally {
      void reader.cancel().catch(() => undefined);
      reader.releaseLock();
    }
    check(!bounded.aborted);
    const { status, headers } = response;
    return {
      status,
      value: JSON.parse(text) as unknown,
      headers,
      openingReviewer:
        route === 'opening-balance-details-context' ? headers.get('x-crest-opening-reviewer') : null,
      openingSourceWorksheetRevision:
        route === 'opening-balance-details-read' ? headers.get('x-crest-opening-worksheet-revision') : null,
    };
  } finally {
    finish();
  }
}
