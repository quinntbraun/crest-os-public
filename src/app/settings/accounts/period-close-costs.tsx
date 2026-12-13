'use client';
import { useState } from 'react';
import type { parsePeriodCloseCostInventoryWire } from '../../../bookkeeping/period-close-cost-contract';
import type { parseCloseCostReviewRegister } from '../../../bookkeeping/period-close-cost-review-contract';
import { dollars } from './opening-worksheet-fields';
import styles from './period-close-counts.module.css';
type Costs = ReturnType<typeof parsePeriodCloseCostInventoryWire>;
export function PeriodCloseCosts({
  inventory,
  reviews = null,
}: {
  inventory: Costs;
  reviews?: ReturnType<typeof parseCloseCostReviewRegister> | null;
}) {
  const [view, setView] = useState<'expenses' | 'bills' | 'cancelled'>('expenses'),
    [limit, setLimit] = useState(25);
  const count =
    view === 'expenses'
      ? inventory.pendingExpenses.length
      : view === 'bills'
        ? inventory.pendingBills.length
        : inventory.supplierCancellations.length;
  const status = (kind: 'expense_draft' | 'supplier_bill_draft', id: string) => {
    if (!reviews) return 'Posting still needed';
    const row = reviews.rows.find((item) => item.itemKind === kind && item.itemId === id);
    if (!row || row.reviewSequence === '0') return 'Review not recorded';
    if (!row.sourceCurrent) return 'Review needs updating';
    return row.disclosureApproved
      ? 'Approved disclosure · Qualified month only'
      : 'Reviewed · Disclosure not approved';
  };
  return (
    <section className={styles.workReview} aria-labelledby="closing-costs-heading">
      <header>
        <div>
          <p className={styles.eyebrow}>COSTS AT MONTH-END</p>
          <h4 id="closing-costs-heading">Unfinished costs</h4>
          <p>
            Review these recorded drafts through {inventory.throughOn}. Posting and statement checks still
            apply.
          </p>
        </div>
      </header>
      {inventory.postedCostProof && (
        <p className={styles.workNote}>
          {Number(inventory.postedCostProof.count).toLocaleString('en-US')} posted expenses are included in
          the month-end fingerprint. Their entries and receipts are available in{' '}
          <a href="/expenses?view=purchases">Expenses</a>.
        </p>
      )}
      <div className={styles.metrics}>
        <div>
          <span>Expense records</span>
          <strong>{inventory.pendingExpenses.length}</strong>
          <small>Awaiting posting or a review decision</small>
        </div>
        <div>
          <span>Supplier bill drafts</span>
          <strong>{inventory.pendingBills.length}</strong>
          <small>Awaiting posting or a review decision</small>
        </div>
        <div>
          <span>Boundary checks</span>
          <strong>{inventory.movedOutsidePeriod.length + inventory.preCutoverSources.length}</strong>
          <small>Date changes and opening references</small>
        </div>
      </div>
      {inventory.movedOutsidePeriod.length > 0 && (
        <p className={styles.warning}>
          {inventory.movedOutsidePeriod.length}{' '}
          {inventory.movedOutsidePeriod.length === 1 ? 'record was' : 'records were'} moved beyond this month.
          Earlier versions remain in the review and need a boundary check.
        </p>
      )}
      {inventory.preCutoverSources.length > 0 && (
        <p className={styles.warning}>
          {inventory.preCutoverSources.length}{' '}
          {inventory.preCutoverSources.length === 1 ? 'reference is' : 'references are'} dated before the
          opening boundary. Review them with the opening records.
        </p>
      )}
      <nav className={styles.workFilters} aria-label="Unfinished cost filters">
        <button
          type="button"
          aria-pressed={view === 'expenses'}
          onClick={() => {
            setView('expenses');
            setLimit(25);
          }}
        >
          Expenses ({inventory.pendingExpenses.length})
        </button>
        <button
          type="button"
          aria-pressed={view === 'bills'}
          onClick={() => {
            setView('bills');
            setLimit(25);
          }}
        >
          Supplier bills ({inventory.pendingBills.length})
        </button>
        {inventory.profile === 'crest.period-close-cost-inventory.v3' && (
          <button
            type="button"
            aria-pressed={view === 'cancelled'}
            onClick={() => {
              setView('cancelled');
              setLimit(25);
            }}
          >
            Cancelled duplicates ({inventory.supplierCancellations.length})
          </button>
        )}
      </nav>
      {count === 0 ? (
        <p>
          {view === 'cancelled'
            ? 'No cancelled duplicate supplier drafts in the sources reviewed.'
            : 'No unfinished ' +
              (view === 'expenses' ? 'expense records' : 'supplier bill drafts') +
              ' in the sources reviewed.'}
        </p>
      ) : (
        <ul className={styles.workItems}>
          {view === 'expenses'
            ? inventory.pendingExpenses.slice(0, limit).map((row) => (
                <li key={row.expenseId}>
                  <div>
                    <strong>{row.payload.description}</strong>
                    <span>${dollars(row.payload.amountCents)}</span>
                  </div>
                  <p>
                    {row.payload.vendor ?? 'Vendor not recorded'} · Paid{' '}
                    <time dateTime={row.payload.paidOn}>{row.payload.paidOn}</time>
                  </p>
                  <small>
                    Revision {row.revision} · {status('expense_draft', row.expenseId)}
                  </small>
                </li>
              ))
            : view === 'bills'
              ? inventory.pendingBills.slice(0, limit).map((row) => (
                  <li key={row.billId}>
                    <div>
                      <strong>{row.payload.purpose}</strong>
                      <span>${dollars(row.payload.grossCents)}</span>
                    </div>
                    <p>
                      {row.payload.vendor ?? 'Vendor not recorded'} · Incurred{' '}
                      <time dateTime={row.payload.incurredOn}>{row.payload.incurredOn}</time>
                    </p>
                    <small>
                      {row.payload.dueOn ? 'Due ' + row.payload.dueOn : 'Due date needs review'} · Revision{' '}
                      {row.revision}
                    </small>
                    <small>{status('supplier_bill_draft', row.billId)}</small>
                  </li>
                ))
              : inventory.supplierCancellations.slice(0, limit).map((row) => (
                  <li key={row.operationId}>
                    <div>
                      <strong>{row.draft.payload.purpose}</strong>
                      <span>${dollars(row.draft.payload.grossCents)}</span>
                    </div>
                    <p>Cancelled as a duplicate · {row.draft.payload.vendor ?? 'Vendor not recorded'}</p>
                    <small>
                      Original bill {row.draft.payload.documentReference ?? 'without a document reference'} ·
                      Revision {row.revision}
                    </small>
                    <details>
                      <summary>Cancellation and original records</summary>
                      <p>{row.reason}</p>
                      <p>Supporting record: {row.evidence.reference}</p>
                      <p>
                        Recorded{' '}
                        <time dateTime={row.recordedAt}>
                          {new Intl.DateTimeFormat('en-US', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                            timeZone: inventory.timeZone,
                          }).format(new Date(row.recordedAt))}
                        </time>
                      </p>
                      <p>Original incurred date: {row.draft.payload.incurredOn}</p>
                      {row.profile === 'crest.supplier-bill-duplicate-cancellation.v1' ? (
                        <>
                          <strong>Bill retained at review</strong>
                          <p>
                            {row.retainedDraft.payload.vendor ?? 'Vendor not recorded'} ·{' '}
                            {row.retainedDraft.payload.documentReference ?? 'Document reference not recorded'}
                          </p>
                          <p>
                            {row.retainedDraft.payload.purpose} · $
                            {dollars(row.retainedDraft.payload.grossCents)} · Revision {row.retainedRevision}
                          </p>
                        </>
                      ) : (
                        <>
                          <strong>Expense retained at review</strong>
                          <p>
                            {row.retainedExpense.payload.vendor ?? 'Vendor not recorded'} ·{' '}
                            {row.retainedExpense.payload.description}
                          </p>
                          <p>
                            Paid {row.retainedExpense.payload.paidOn} · $
                            {dollars(row.retainedExpense.payload.amountCents)} · Revision{' '}
                            {row.retainedRevision}
                          </p>
                        </>
                      )}
                      <p>The original records and this decision stay in history.</p>
                    </details>
                  </li>
                ))}
        </ul>
      )}
      {reviews && (
        <p className={styles.workNote}>
          Reviewing or disclosing a draft does not post the cost or complete the month.
        </p>
      )}
      {count > limit && (
        <button
          type="button"
          className="secondary"
          onClick={() => setLimit((value) => Math.min(value + 25, count))}
        >
          Show more ({count - limit} remaining)
        </button>
      )}
      <p className={styles.workNote}>
        <a href={view === 'expenses' ? '/expenses?view=purchases' : '/expenses?view=suppliers'}>
          {view === 'expenses' ? 'Review expenses' : 'Review supplier bills'}
        </a>
      </p>
    </section>
  );
}
