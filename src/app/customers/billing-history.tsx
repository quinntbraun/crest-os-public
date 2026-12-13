'use client';
import { useEffect, useRef, useState } from 'react';
import { customerStatements } from '../../client/finance-accounts';
import { businessSettings } from '../../client/business-settings';
import { ownerSession, OwnerRecordError, ownerIssue, type OwnerScope } from '../../client/owner-records';
import { ActivityChanged } from '../../reports/owner-activity';
import { formatMoney } from '../../reports/owner-metrics';
import {
  statementPageSize,
  type CustomerStatement,
  type StatementRequest,
  type CustomerCharge,
  type CustomerChargeEvent,
  type CustomerMovement,
} from '../../reports/customer-statement';
import './billing-history.css';

type Props = Pick<StatementRequest, 'kind' | 'target'> & { scope: OwnerScope };
type Listing = Exclude<StatementRequest['section'], 'activity'>;
const tabNames = {
  invoices: 'All invoices',
  outstanding: 'Open balances',
  cash: 'Receipts & returns',
} satisfies Record<Listing, string>;
const actionNames = {
  received: 'Payment applied',
  applied: 'Held funds applied',
  credited: 'Invoice credit',
  unapplied: 'Allocation removed',
  failed: 'Receipt reversed',
  settled: 'Collection restored',
  payment: 'Payment received',
  identified_receipt: 'Receipt identified',
  service_return: 'Service refund',
  fund_return: 'Excess returned',
  tip_return: 'Tip returned',
  failure: 'Receipt reversed',
  recredit: 'Receipt restored to funds',
  settlement: 'Collection restored',
  refund_recredit: 'Refund credited back',
  refund_retry: 'Refund sent again',
} satisfies Record<CustomerChargeEvent['action'] | CustomerMovement['action'], string>;
const usd = (value: string) => formatMoney(BigInt(value));
const calendar = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
function day(on: string) {
  return <time dateTime={on}>{calendar.format(new Date(on + 'T12:00:00Z'))}</time>;
}
function Reference({ label, id }: { label: string; id: string }) {
  return (
    <details className="statement-reference">
      <summary>{label} reference</summary>
      <code>{id}</code>
    </details>
  );
}
function Bill({
  bill,
  page,
  inspect,
}: {
  bill: CustomerCharge;
  page: CustomerStatement;
  inspect?: (id: string) => void;
}) {
  const { balanceCents, dueOn, receivableId } = bill;
  const due = balanceCents !== null && balanceCents !== '0';
  const late = due && dueOn && dueOn < page.asOf;
  const opening = bill.origin === 'opening';
  const failure = bill.origin === 'legacy_collection_failure';
  const netAssigned = BigInt(bill.allocatedCents) - BigInt(bill.reopenedCents);
  return (
    <>
      <div className="statement-line">
        <strong>{failure ? 'Failed earlier payment' : opening ? 'Opening balance' : bill.invoiceNumber}</strong>
        <span className="statement-balance" data-late={!!late}>
          {balanceCents === null
            ? 'Not yet effective'
            : due
              ? usd(balanceCents) + (late ? ' overdue' : ' due')
              : bill.originalCents === '0'
                ? 'No charge'
                : 'Settled'}
        </span>
      </div>
      <p>
        {failure ? 'Reopened ' : opening ? 'Brought forward ' : 'Issued '}
        {day(bill.issuedOn)}
        {due && <> · {dueOn ? <>Due {day(dueOn)}</> : 'No due date'}</>}
      </p>
      <dl className="statement-split">
        <div>
          <dt>{opening ? 'Opening' : 'Total'}</dt>
          <dd>{usd(bill.originalCents)}</dd>
        </div>
        {bill.creditedCents !== '0' && (
          <div>
            <dt>Credited</dt>
            <dd>{usd(bill.creditedCents)}</dd>
          </div>
        )}
        {bill.allocatedCents !== '0' && (
          <div>
            <dt>Applied now</dt>
            <dd>{formatMoney(netAssigned)}</dd>
          </div>
        )}
      </dl>
      <div className="handoff-row">
        {inspect && receivableId && balanceCents !== null && (
          <button type="button" className="secondary" onClick={() => inspect(receivableId)}>
            Payments and credits
          </button>
        )}
        {bill.jobId && <a href={'/schedule?job=' + bill.jobId + '#job-money'}>Open invoice tools</a>}
        {page.kind === 'vehicle' && (
          <a href={'/customers?customer=' + bill.customerId + '&view=payments&include=archived'}>
            Billing customer
          </a>
        )}
        {failure && <a href="/settings/accounts/earlier-payments">Review earlier payments</a>}
        {opening && <a href="/settings/accounts">Open accounting</a>}
      </div>
      <Reference label={failure ? 'Failed payment' : opening ? 'Opening' : 'Invoice'} id={bill.id} />
    </>
  );
}
function Transfer({ item }: { item: CustomerMovement | CustomerChargeEvent }) {
  const invoice = 'receivableId' in item;
  const total = BigInt(item.signedCents);
  return (
    <>
      <div className="statement-line">
        <strong>{actionNames[item.action]}</strong>
        <span className="statement-balance">
          {invoice && total > 0n ? '+' : ''}
          {formatMoney(total)}
        </span>
      </div>
      <p>
        {day(item.on)}
        {item.channel && <> · {item.channel}</>}
      </p>
      {invoice && item.grossCents && (
        <p>
          Full receipt {usd(item.grossCents)} · {formatMoney(-total)} applied here
        </p>
      )}
      {!invoice && item.appliedCents && item.tipCents && item.heldCents && (
        <dl className="statement-split">
          <div>
            <dt>Applied</dt>
            <dd>{usd(item.appliedCents)}</dd>
          </div>
          <div>
            <dt>Tip</dt>
            <dd>{usd(item.tipCents)}</dd>
          </div>
          <div>
            <dt>Held</dt>
            <dd>{usd(item.heldCents)}</dd>
          </div>
        </dl>
      )}
      {item.action === 'identified_receipt' && (
        <p>Assigned to this customer after receipt. Amount reflects later corrections.</p>
      )}
      {item.action === 'failure' && <p>A failed receipt or correction can reopen a balance.</p>}
      {invoice && item.paymentId && <Reference label="Payment" id={item.paymentId} />}
      <Reference
        label={invoice ? 'Posting' : item.action === 'payment' ? 'Payment' : 'Source'}
        id={item.id}
      />
    </>
  );
}

function Balances({ page }: { page: CustomerStatement }) {
  const when = new Intl.DateTimeFormat('en-US', {
    timeZone: page.timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return (
    <>
      <dl className="statement-summary">
        <div>
          <dt>Outstanding</dt>
          <dd>{usd(page.outstandingCents)}</dd>
        </div>
        <div>
          <dt>Overdue</dt>
          <dd data-late={page.overdueCents !== '0'}>{usd(page.overdueCents)}</dd>
        </div>
        {page.heldCents !== null && (
          <div>
            <dt>Held separately</dt>
            <dd>{usd(page.heldCents)}</dd>
          </div>
        )}
      </dl>
      <p className="statement-caption">
        {page.kind === 'vehicle'
          ? 'Shared jobs show the whole invoice. Each balance belongs to its billing customer.'
          : 'Open balances include any posted opening debt. Held money only reduces a balance when applied.'}
      </p>
      <p className="statement-caption">
        Recorded in USD through {day(page.asOf)} ·{' '}
        <time dateTime={page.observedAt}>{when.format(new Date(page.observedAt))}</time> · {page.timeZone}
      </p>
    </>
  );
}

type StatementSession = { scope: OwnerScope; finance: Awaited<ReturnType<typeof customerStatements.context>> };
async function read(
  scope: OwnerScope,
  request: StatementRequest,
  signal: AbortSignal,
  session: StatementSession | null,
) {
  const reusable = scope.currentProof?.();
  const { proof } = await ownerSession(
    scope,
    signal,
    reusable && reusable.expiresAt > Date.now() + 60000 ? reusable : undefined,
  );
  // Pagination stays pinned to the original authenticated business.
  // A fresh search or changed scope always obtains a new binding.
  const finance =
    session?.scope === scope && request.snapshot !== null
      ? session.finance
      : await customerStatements.context(signal, proof);
  if (
    !finance.customerStatement ||
    finance.businessId !== scope.businessId ||
    finance.recoveryEpoch !== scope.epoch
  )
    throw new OwnerRecordError('denied');
  const result = await customerStatements.customerStatement(finance, request, signal, proof);
  const checked = await businessSettings.settings(proof, signal);
  signal.throwIfAborted();
  if (
    checked.binding !== scope.binding ||
    checked.context.businessId !== scope.businessId ||
    !checked.financeAccountsAvailable ||
    !checked.ownerRecords ||
    checked.context.recoveryEpoch !== scope.epoch
  )
    throw new OwnerRecordError('denied');
  return { result, physicalMoney: finance.physicalMoney === true, session: { scope, finance } };
}
function empty(section: StatementRequest['section']) {
  switch (section) {
    case 'cash':
      return 'No receipts or returns recorded through this date.';
    case 'outstanding':
      return 'No open balances through this date.';
    case 'invoices':
      return 'No posted invoices or earlier balances linked to this record.';
    case 'activity':
      return 'No payments or credits applied through this date.';
  }
}
export function BillingHistory({ kind, target, scope }: Props) {
  const start: StatementRequest = {
    kind,
    target,
    section: 'invoices',
    receivableId: null,
    snapshot: null,
    offset: 0,
  };
  const [request, setRequest] = useState(start);
  const [result, setResult] = useState<CustomerStatement | string>();
  const [physicalMoney, setPhysicalMoney] = useState(false);
  const session = useRef<StatementSession | null>(null);
  const [back, setBack] = useState(start);
  const panel = useRef<HTMLDivElement>(null);
  const page = typeof result === 'object' ? result : null;
  useEffect(() => {
    const controller = new AbortController(),
      { signal } = controller;
    void read(scope, request, signal, session.current)
      .then((rows) => {
        if (!signal.aborted) {
          session.current = rows.session;
          setPhysicalMoney(rows.physicalMoney);
          setResult(rows.result);
        }
      })
      .catch((error) => {
        if (signal.aborted) return;
        session.current = null;
        setResult(
          error instanceof ActivityChanged
            ? 'A posting changed while you were reading. Refresh to see the latest balances.'
            : error instanceof OwnerRecordError
              ? ownerIssue(error)
              : 'The books could not be verified. Check your connection and refresh before collecting a payment.',
        );
      });
    return () => controller.abort();
  }, [request, scope]);
  function load(next: StatementRequest) {
    panel.current?.focus();
    setResult(undefined);
    setRequest({ ...next });
  }
  const list = (section: Listing) => load({ ...start, section, snapshot: page?.snapshot ?? null });
  const move = (offset: number) => load({ ...request, offset, snapshot: page?.snapshot ?? null });
  function inspect(id: string) {
    if (!page) return;
    setBack({ ...request, snapshot: page.snapshot });
    load({ ...start, section: 'activity', snapshot: page.snapshot, receivableId: id });
  }
  const last = page ? request.offset + page.rows.length : 0;
  return (
    <div className="handoff-content statement-body" ref={panel} tabIndex={-1}>
      {!result && <p role="status">Checking invoices, payments and posted balances…</p>}
      {typeof result === 'string' && (
        <div>
          <p role="alert">{result}</p>
          <button type="button" className="secondary" onClick={() => load(start)}>
            Refresh balances
          </button>
        </div>
      )}
      {page && (
        <>
          <Balances page={page} />
          {physicalMoney && kind === 'customer' && (
            <p className="statement-caption">
              Check receipts are provisional until cleared.{' '}
              <a href={'/settings/accounts/checks?customer=' + target}>Review this customer’s checks</a>
            </p>
          )}
          {page.charge ? (
            <div className="statement-current">
              <button type="button" className="secondary" onClick={() => load(back)}>
                Back to invoices
              </button>
              <Bill page={page} bill={page.charge} />
              <p>Each change below affects this balance. A minus sign reduces the amount due.</p>
            </div>
          ) : (
            <div className="statement-filters" role="group" aria-label="Billing history">
              {(Object.keys(tabNames) as Listing[])
                .filter((key) => key !== 'cash' || kind === 'customer')
                .map((key) => (
                  <button
                    type="button"
                    className="secondary"
                    key={key}
                    onClick={() => list(key)}
                    aria-pressed={page.section === key}
                  >
                    {tabNames[key]}
                  </button>
                ))}
            </div>
          )}
          {page.section === 'cash' && (
            <p>Receipts show the original split. Returns and corrections appear on their own dates.</p>
          )}
          {page.rows.length ? (
            <ol
              className="statement-entries"
              aria-label={
                page.charge
                  ? 'Invoice activity'
                  : page.section === 'cash'
                    ? 'Receipts and returns'
                    : 'Invoices'
              }
            >
              {page.rows.map((row) => (
                <li key={('origin' in row ? row.origin : row.action) + row.id}>
                  {'origin' in row ? (
                    <Bill bill={row} page={page} inspect={inspect} />
                  ) : (
                    <Transfer item={row} />
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p>{empty(page.section)}</p>
          )}
          <div className="handoff-row statement-pages">
            {request.offset > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={() => move(request.offset - statementPageSize)}
              >
                Newer records
              </button>
            )}
            {!!page.rows.length && (
              <span>
                {request.offset + 1}–{last} of {page.totalRows}
              </span>
            )}
            {last < Number(page.totalRows) && (
              <button type="button" className="secondary" onClick={() => move(last)}>
                Older records
              </button>
            )}
            <button type="button" className="secondary" onClick={() => load(start)}>
              Refresh balances
            </button>
          </div>
          <p className="statement-caption">
            Posted history only.{' '}
            {page.openingIncluded ? 'Opening balances included.' : 'No posted opening balance included.'}{' '}
            Reconciliation is separate. Refresh after recording a change.
          </p>
        </>
      )}
    </div>
  );
}
