'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { customerUuid } from '../../../../customer/customer-contract';
import { authentication, AuthenticationError } from '../../../../client/authentication';
import { checkRegisterClient } from '../../../../client/check-register';
import type { FinanceAccountContext } from '../../../../client/finance-context';
import {
  registerQuery,
  registerViews,
  type RegisterQuery,
  type PhysicalRegister,
} from '../../../../bookkeeping/physical-money-register';
import { CheckRecord, money, day } from './record';
import s from '../books/books.module.css';
import r from './register.module.css';

function initial() {
  const params = new URLSearchParams(location.search),
    customer = params.get('customer'),
    transfer = params.get('transfer'),
    choice = params.get('view');
  const customerId = customerUuid(customer) ? customer : null,
    transferId = !customerId && customerUuid(transfer) ? transfer : null;
  return registerQuery({
    customerId,
    transferId,
    offset: 0,
    asOf: null,
    search: '',
    view: choice && Object.hasOwn(registerViews, choice) ? choice : customerId || transferId ? 'all' : 'open',
  });
}
function Totals({ page }: { page: PhysicalRegister }) {
  const { customerId, transferId, search } = page.request;
  return (
    <>
      <div className={r.ledger}>
        <div>
          <p>Cash on the books</p>
          <strong>{money(page.cashCents)}</strong>
        </div>
        <div>
          <p>Checks on the books</p>
          <strong>{money(page.checksCents)}</strong>
        </div>
        <p>
          Business balances through {day(page.asOf)} ·{' '}
          <a href="/settings/accounts?view=reports#period-close-heading">Count cash and checks</a>
        </p>
      </div>
      {page.cashCents.startsWith('-') && (
        <p className={r.warning} role="alert">
          Cash is below zero. Check dated withdrawals, deposits and receipts against a physical count.
        </p>
      )}
      {page.checksCents !== page.inventoryCents && (
        <p className={r.warning} role="alert">
          The check register shows {money(page.inventoryCents)} in hand. Resolve the difference with the
          ledger before closing the month.
        </p>
      )}
      <div className={s.stack}>
        <h2>
          {customerId
            ? 'Customer checks'
            : transferId
              ? 'Transfer checks'
              : search
                ? 'Search results'
                : 'Check register'}
        </h2>
        <dl className={r.summary}>
          <div>
            <dt>In hand</dt>
            <dd>{money(page.heldCents)}</dd>
          </div>
          <div>
            <dt>In transit</dt>
            <dd>{money(page.inTransitCents)}</dd>
          </div>
          <div>
            <dt>Awaiting match</dt>
            <dd>{money(page.unmatchedCents)}</dd>
          </div>
        </dl>
        <small>
          {customerId || transferId || search ? 'Totals follow the selected records. ' : ''}A receipt credits
          the customer provisionally. Confirm the deposit against the bank statement.
        </small>
      </div>
    </>
  );
}

export function RegisterWorkspace() {
  const [page, setPage] = useState<PhysicalRegister | null>(null);
  const [busy, setBusy] = useState(true),
    [status, setStatus] = useState('Checking balances…');
  const [signIn, setSignIn] = useState(false);
  const active = useRef<AbortController | null>(null),
    heading = useRef<HTMLHeadingElement>(null);
  // Page, filter and refresh keep the original recovery binding. Each
  // register request still checks session, permissions and epoch in SQL.
  const contextRef = useRef<FinanceAccountContext | null>(null);
  const load = useCallback(async (scope?: RegisterQuery) => {
    if (active.current) return;
    const request = new AbortController(),
      { signal } = request;
    active.current = request;
    setBusy(true);
    setSignIn(false);
    setStatus('Checking balances…');
    try {
      const proof = await authentication.session(signal);
      const context = contextRef.current ?? (await checkRegisterClient.context(signal, proof));
      if (!context.physicalMoney || context.writeState !== 'ready') {
        signal.throwIfAborted();
        setPage(null);
        setStatus(
          context.writeState === 'ready'
            ? 'The check register is unavailable for this accounting setup.'
            : 'Accounting is paused. Check recovery status.',
        );
        return;
      }
      const result = await checkRegisterClient.checkRegister(context, scope ?? initial(), signal, proof);
      signal.throwIfAborted();
      contextRef.current = context;
      setPage(result);
      const { offset, view } = result.request;
      setStatus(
        registerViews[view] +
          ' · ' +
          (result.rows.length
            ? 'Showing ' +
              (1 + offset) +
              '–' +
              (offset + result.rows.length) +
              (result.hasMore ? ' · More available' : '')
            : 'No checks found.'),
      );
      if (scope) requestAnimationFrame(() => heading.current?.focus());
    } catch (error) {
      if (signal.aborted) return;
      setPage(null);
      contextRef.current = null;
      setSignIn(error instanceof AuthenticationError);
      setStatus(
        error instanceof AuthenticationError
          ? 'Couldn’t verify your session. Wait a minute and try again, or sign in.'
          : 'The balances could not be verified. Check the date and your connection, then reload.',
      );
    } finally {
      if (active.current === request) {
        active.current = null;
        setBusy(false);
      }
    }
  }, []);
  useEffect(() => {
    const clear = () => {
      contextRef.current = null;
      active.current?.abort();
      active.current = null;
      setBusy(false);
      setPage(null);
      setStatus('Reload to see private balances.');
    };
    const hide = () => {
      if (document.hidden) clear();
    };
    window.addEventListener('pagehide', clear);
    document.addEventListener('visibilitychange', hide);
    const firstRead = requestAnimationFrame(() => {
      if (document.hidden) clear();
      else void load();
    });
    return () => {
      cancelAnimationFrame(firstRead);
      contextRef.current = null;
      active.current?.abort();
      active.current = null;
      window.removeEventListener('pagehide', clear);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [load]);
  const request = page?.request;
  return (
    <div className={s.wrap}>
      <nav className={s.row} aria-label="Accounting navigation">
        <a href="/settings/accounts">Accounting</a>
        <a href="/settings/accounts?view=transfers">Record a deposit</a>
        <a href="/settings/accounts/channels">Money channels</a>
        <a href="/settings/accounts/books">Book entries</a>
      </nav>
      <div className={s.between}>
        <h1>Cash and checks</h1>
        <button type="button" disabled={busy} className="secondary" onClick={() => void load(request)}>
          {busy ? 'Checking…' : page ? 'Refresh' : 'Reload'}
        </button>
      </div>
      {signIn && <a href="/sign-in">Sign in again</a>}
      {page && <Totals page={page} />}
      <section className={s.sheet} aria-label="Checks" aria-busy={busy}>
        {page && request && (
          <form
            key={JSON.stringify(request)}
            className={s.stack}
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              try {
                void load(
                  registerQuery({
                    ...request,
                    search: String(form.get('search') ?? '').trim(),
                    asOf: form.get('asOf') || null,
                    offset: 0,
                    view: form.get('view'),
                  }),
                );
              } catch {
                setStatus('Check the date and enter up to 180 characters.');
              }
            }}
          >
            <fieldset disabled={busy} className={r.filter}>
              <label>
                Show
                <select name="view" defaultValue={request.view}>
                  {Object.entries(registerViews).map(([key, label]) => (
                    <option value={key} key={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                As of
                <input
                  type="date"
                  name="asOf"
                  defaultValue={request.asOf ?? ''}
                  min="1900-01-01"
                  max={page.businessOn}
                />
              </label>
              <label>
                Find a check
                <input
                  name="search"
                  type="search"
                  placeholder="Payer, bank, number or reference"
                  autoComplete="off"
                  defaultValue={request.search}
                  maxLength={180}
                />
              </label>
              <button>Apply</button>
            </fieldset>
            {(request.asOf ||
              request.search ||
              request.view !== 'open' ||
              request.customerId ||
              request.transferId) && <a href="/settings/accounts/checks">Clear all filters</a>}
          </form>
        )}
        <h2 className={r.status} role="status" aria-live="polite" tabIndex={-1} ref={heading}>
          {status}
        </h2>
        {page && request && (
          <div className={r.list}>
            {page.rows.map((row) => (
              <CheckRecord row={row} key={row.id} />
            ))}
            {(request.offset > 0 || page.hasMore) && (
              <div className={s.between}>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy || !request.offset}
                  onClick={() => void load({ ...request, offset: Math.max(request.offset - 50, 0) })}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={busy || !page.hasMore}
                  onClick={() => void load({ ...request, offset: request.offset + 50 })}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
