'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { financeAccounts } from '../../../client/finance-accounts';
import type { FinanceAccountContext } from '../../../client/finance-accounts';
import {
  createPendingBusinessTransferStore,
  pendingBusinessTransfer,
} from '../../../client/pending-business-transfer';
import type { PendingBusinessTransfer } from '../../../client/pending-business-transfer';
import { parseBusinessTransferSaveRequest } from '../../../bookkeeping/business-transfer-command-contract';
import { authentication, AuthenticationError } from '../../../client/authentication';
import { physicalEvidence } from '../../../bookkeeping/physical-money-input';
import type { CheckItem } from '../../../bookkeeping/physical-money-register';
import { CheckPicker, selectedTotal } from './checks/picker';
import { SignInLink } from '../../sign-in-link';
import { amount, dollars, value } from './opening-worksheet-fields';
import styles from './business-transfers.module.css';
import { TransferFeeFields, prepareTransferFeeIdentity } from './transfer-fee-fields';
import { OpeningTransfers } from './opening-transfers';
import { MoneyAccountFees } from './money-account-fees';
import { FeeReferenceReview } from './fee-reference-review';
import { createPendingOpeningTransferStore } from '../../../client/pending-opening-transfer';
type TransitControl = Awaited<ReturnType<typeof financeAccounts.businessTransferTransitControl>>;
type Options = Awaited<ReturnType<typeof financeAccounts.businessTransferOptions>>;
type Directory = Awaited<ReturnType<typeof financeAccounts.businessTransferDirectory>>;
type Transfer = Directory['rows'][number];
type History = Awaited<ReturnType<typeof financeAccounts.businessTransferHistory>>;
type Kind = 'dispatch' | 'same_day' | 'arrival' | 'return';
const store = () => createPendingBusinessTransferStore(window.sessionStorage);
const money = (cents: string) => '$' + dollars(cents).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const kindLabel = {
  dispatch: 'Sent',
  same_day: 'Completed',
  arrival: 'Arrived',
  return: 'Returned',
} as const;
type Props = { context: FinanceAccountContext; onAccessDenied: () => void };
export function BusinessTransfers(props: Props) {
  const c = props.context;
  return (
    <BusinessTransfersContent
      key={c.businessId + ':' + c.binding + ':' + c.recoveryEpoch + ':' + c.writeState}
      {...props}
    />
  );
}
function BusinessTransfersContent({ context, onAccessDenied }: Props) {
  const [from, setFrom] = useState(''),
    [into, setInto] = useState('');
  const [chosen, setChosen] = useState<readonly CheckItem[]>([]);
  const [openingBlocked, setOpeningBlocked] = useState(false),
    [transitControl, setTransitControl] = useState<TransitControl | null>(null);
  const [date, setDate] = useState(today),
    [options, setOptions] = useState<Options | null>(null),
    [directory, setDirectory] = useState<Directory | null>(null),
    [filter, setFilter] = useState<'all' | 'in_transit' | 'settled'>('all');
  const [editing, setEditing] = useState<{ kind: Kind; transfer: Transfer | null } | null>(null),
    [history, setHistory] = useState<History | null>(null),
    [pending, setPending] = useState<PendingBusinessTransfer | null>(null),
    [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false),
    [blocked, setBlocked] = useState(true),
    [signedOut, setSignedOut] = useState(false),
    [message, setMessage] = useState('Load your business transfers to get started.');
  const [feeConfirmed, setFeeConfirmed] = useState(false),
    [proof, setProof] = useState<{ reference: string; sha256: string } | null>(null);
  const request = useRef<AbortController | null>(null),
    generation = useRef(0),
    status = useRef<HTMLParagraphElement>(null),
    formHeading = useRef<HTMLHeadingElement>(null);
  const invalidateFile = useCallback(() => {
    generation.current++;
  }, []);
  const clearPrivate = useCallback(() => {
    request.current?.abort();
    request.current = null;
    generation.current++;
    setChosen([]);
    setFrom('');
    setInto('');
    setOptions(null);
    setDirectory(null);
    setHistory(null);
    setTransitControl(null);
    setEditing(null);
    setPending(null);
    setProof(null);
    setBusy(false);
    setBlocked(true);
    setReviewed(false);
    setMessage('Reload transfers to review your private records.');
    try {
      setOpeningBlocked(createPendingOpeningTransferStore(window.sessionStorage).read() !== null);
    } catch {
      setOpeningBlocked(true);
    }
  }, []);
  useEffect(() => {
    const hide = () => {
        if (document.visibilityState === 'hidden') clearPrivate();
      },
      restore = (e: PageTransitionEvent) => {
        if (e.persisted) clearPrivate();
      };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', clearPrivate);
    window.addEventListener('pageshow', restore);
    return () => {
      request.current?.abort();
      invalidateFile();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', clearPrivate);
      window.removeEventListener('pageshow', restore);
    };
  }, [clearPrivate, invalidateFile]);
  function begin() {
    if (request.current) return null;
    const c = new AbortController();
    request.current = c;
    setBusy(true);
    return c;
  }
  function finish(c: AbortController) {
    if (request.current === c) {
      request.current = null;
      setBusy(false);
    }
  }
  function failed(error: unknown, fallback: string) {
    if (error instanceof AuthenticationError) {
      clearPrivate();
      setSignedOut(true);
      setMessage('Sign in again to continue with your transfers.');
      onAccessDenied();
    } else setMessage(fallback);
    status.current?.focus();
  }
  async function load(nextFilter = filter, more = false) {
    const c = begin();
    if (!c) return;
    setTransitControl(null);
    try {
      const retained = store().read();
      setOpeningBlocked(createPendingOpeningTransferStore(window.sessionStorage).read() !== null);
      setPending(retained);
      setReviewed(false);
      setBlocked(retained !== null);
      const session = await authentication.session(c.signal);
      const opts = await financeAccounts.businessTransferOptions(context, date, c.signal, session);
      const page = await financeAccounts.businessTransferDirectory(
        context,
        nextFilter,
        more ? (directory?.nextCursor ?? null) : null,
        c.signal,
        session,
      );
      const control = context.transferTransitControl
        ? await financeAccounts.businessTransferTransitControl(context, date, c.signal, session)
        : null;
      c.signal.throwIfAborted();
      setTransitControl(control);
      setOptions(opts);
      setDirectory((previous) => {
        if (!more || !previous) return page;
        if (previous.schemaVersion === 1 && page.schemaVersion === 1)
          return { ...page, rows: [...previous.rows, ...page.rows] };
        if (previous.schemaVersion === 2 && page.schemaVersion === 2)
          return { ...page, rows: [...previous.rows, ...page.rows] };
        return page;
      });
      setFilter(nextFilter);
      setSignedOut(false);
      setMessage(
        page.rows.length
          ? 'Your transfers are up to date.'
          : 'Your first transfer starts here. Move money between your business accounts without recording another sale.',
      );
    } catch (error) {
      if (!c.signal.aborted) {
        setBlocked(true);
        failed(error, 'Transfers could not be loaded. Check your connection and try loading again.');
      }
    } finally {
      finish(c);
    }
  }
  function edit(kind: Kind, transfer: Transfer | null) {
    generation.current++;
    setChosen([]);
    setFrom(transfer?.originChannelId ?? '');
    setInto(transfer?.destinationChannelId ?? '');
    setEditing({ kind, transfer });
    setHistory(null);
    setProof(null);
    setFeeConfirmed(false);
    setMessage(
      kind === 'dispatch'
        ? 'Record the confirmed withdrawal. Add an arrival when the destination receives it.'
        : kind === 'same_day'
          ? 'Record both confirmed movements on the same date.'
          : kind === 'return'
            ? 'Record money actually returned to the original account.'
            : 'Record the amount actually received. Unexplained differences stay in transit.',
    );
    requestAnimationFrame(() => formHeading.current?.focus());
  }
  async function showHistory(transfer: Transfer) {
    const c = begin();
    if (!c) return;
    try {
      const result = await financeAccounts.businessTransferHistory(context, transfer.transferId, c.signal);
      c.signal.throwIfAborted();
      setHistory(result);
      setEditing(null);
      setMessage('Original transfer history loaded.');
    } catch (error) {
      if (!c.signal.aborted)
        failed(error, 'History could not be loaded. Your saved records have not changed.');
    } finally {
      finish(c);
    }
  }
  async function identify(file: File | undefined) {
    const current = ++generation.current;
    setProof(null);
    if (!file) return;
    if (file.size < 1 || file.size > 12 * 1024 * 1024) {
      setMessage('Choose a settlement file up to 12 MB.');
      return;
    }
    let bytes: Uint8Array | undefined;
    try {
      const buffer = await file.arrayBuffer();
      bytes = new Uint8Array(buffer);
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      if (current === generation.current && document.visibilityState !== 'hidden')
        setProof({
          reference: file.name.slice(0, 200),
          sha256: Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join(''),
        });
    } catch {
      if (current === generation.current)
        setMessage('The settlement file could not be identified. Choose it again.');
    } finally {
      bytes?.fill(0);
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || !options || blocked || busy) return;
    const form = new FormData(event.currentTarget);
    let submitted = false;
    const c = begin();
    if (!c) return;
    try {
      if (createPendingOpeningTransferStore(window.sessionStorage).read() !== null) {
        setOpeningBlocked(true);
        setMessage('Resolve the interrupted opening settlement before recording another transfer.');
        return;
      }
      if (!proof || !context.recoveryEpoch || options.actualOn !== date || options.period?.state !== 'open')
        throw Error('TRANSFER_INPUT');
      const selected = editing.transfer,
        kind = editing.kind,
        origin = options.channels.find((row) => row.channelId === value(form, 'origin')),
        destination = options.channels.find((row) => row.channelId === value(form, 'destination'));
      const gross =
        kind === 'dispatch' || kind === 'same_day'
          ? amount(value(form, 'gross'))
          : (
              BigInt(amount(value(form, 'net'))) + BigInt(feeConfirmed ? amount(value(form, 'fee')) : '0')
            ).toString();
      const net = kind === 'dispatch' ? null : amount(value(form, 'net')),
        fee = kind === 'dispatch' ? null : feeConfirmed ? amount(value(form, 'fee')) : '0';
      if (net !== null && net !== '0' && !value(form, 'inflow-id'))
        throw Error('TRANSFER_REFERENCE_REQUIRED');
      if (
        checkOrigin &&
        (!chosen.length ||
          selectedTotal(chosen) !== gross ||
          (kind === 'return' && fee !== '0') ||
          chosen.some((row) => row.accountId !== initialAccountId))
      )
        throw Error('CHECK_TOTAL');
      const identity = (name: 'outflow' | 'inflow') => {
        const out = name === 'outflow',
          reference = value(form, name + '-id');
        if (out ? physicalOut : physicalIn)
          return physicalEvidence(
            operation.legId,
            out ? 'out' : 'in',
            reference,
            out ? 'Owner confirmed physical handoff' : 'Owner confirmed physical receipt',
          );
        return {
          namespace: 'statement_reference',
          id: reference,
          rawReference: reference,
          confirmation: out
            ? 'Owner confirmed this settled withdrawal'
            : 'Owner confirmed this settled deposit',
        };
      };
      if (
        ((kind === 'dispatch' || kind === 'same_day') && form.get('outflow-confirmed') !== 'on') ||
        (net !== null && net !== '0' && form.get('inflow-confirmed') !== 'on')
      )
        throw Error('TRANSFER_INPUT');
      const operation = {
        operationId: crypto.randomUUID(),
        recoveryEpoch: context.recoveryEpoch,
        transferId: selected?.transferId ?? crypto.randomUUID(),
        legId: crypto.randomUUID(),
      };
      const input = parseBusinessTransferSaveRequest({
        operation,
        body: {
          ...(checkOrigin ? { checkItems: chosen.map(({ id, source }) => ({ id, source })) } : {}),
          transferId: operation.transferId,
          legId: operation.legId,
          kind,
          actualOn: date,
          originChannelId: selected?.originChannelId ?? origin?.channelId,
          destinationChannelId: selected?.destinationChannelId ?? destination?.channelId,
          originVersion: kind === 'arrival' ? selected!.originVersion : origin?.version,
          destinationVersion: kind === 'return' ? selected!.destinationVersion : destination?.version,
          grossCents: gross,
          netCents: net,
          feeState: kind === 'dispatch' ? null : feeConfirmed ? 'confirmed' : 'unconfirmed',
          feeCents: fee,
          feeConfirmation: kind === 'dispatch' || !feeConfirmed ? null : value(form, 'fee-confirmation'),
          feeExpectationCents:
            kind === 'dispatch' && value(form, 'fee-expectation')
              ? amount(value(form, 'fee-expectation'))
              : null,
          expectedRemainingCents: selected?.remainingTransitCents ?? null,
          outflowEvidence: kind === 'dispatch' || kind === 'same_day' ? identity('outflow') : null,
          inflowEvidence: net !== null && net !== '0' ? identity('inflow') : null,
          settlementEvidence: proof,
          reason: value(form, 'reason'),
        },
      });
      const feeInput = context.embeddedTransferFees
        ? {
            transfer: input,
            feeIdentity: prepareTransferFeeIdentity(
              form,
              options.feeAccounts,
              context.businessId,
              operation.operationId,
              input.body.feeCents,
              proof,
              [
                selected?.originAccountId ?? origin?.accountId,
                selected?.destinationAccountId ?? destination?.accountId,
              ],
            ),
          }
        : null;
      const entry = pendingBusinessTransfer({
        schemaVersion: 1,
        businessId: context.businessId,
        binding: context.binding,
        operation,
      });
      store().write(entry);
      setPending(entry);
      setBlocked(true);
      submitted = true;
      const result = feeInput
        ? await financeAccounts.saveBusinessTransferWithFee(context, feeInput, c.signal)
        : await financeAccounts.saveBusinessTransfer(context, input, c.signal);
      c.signal.throwIfAborted();
      if (result.state === 'committed') {
        store().clear(entry);
        setPending(null);
        setBlocked(false);
        setEditing(null);
        setProof(null);
        setDirectory(null);
        setHistory(null);
        setMessage('Transfer recorded. Reload the list to see its saved history.');
      } else
        setMessage('This save needs review. Check the original attempt below before recording it again.');
    } catch (error) {
      if (!c.signal.aborted)
        failed(
          error,
          !submitted && error instanceof Error && error.message === 'CHECK_TOTAL'
            ? 'Select the exact checks moved. Their total must equal the net receipt plus any confirmed fee. Returned checks must be whole.'
            : !submitted && error instanceof Error && error.message === 'TRANSFER_REFERENCE_REQUIRED'
              ? 'Enter the settled deposit or return transaction ID.'
              : submitted
                ? 'The save response was interrupted. Review the original attempt below before trying another save.'
                : 'Check the account choices, amounts, provider fee references, confirmation and settlement file. A same-day transfer must explain the full withdrawal; otherwise record it as in transit.',
        );
    } finally {
      finish(c);
    }
  }
  async function recover(reason: string | null) {
    if (!pending || pending.businessId !== context.businessId) return;
    const c = begin();
    if (!c) return;
    try {
      const result = await financeAccounts.recoverBusinessTransfer(
        context,
        pending.operation,
        reason,
        c.signal,
      );
      c.signal.throwIfAborted();
      if (result.state === 'committed' || result.state === 'retired') {
        store().clear(pending);
        setPending(null);
        setBlocked(false);
        setReviewed(false);
        setEditing(null);
        setProof(null);
        setDirectory(null);
        setMessage(
          result.state === 'committed'
            ? 'The original transfer was saved. Reload the list to see its history.'
            : 'The unsaved attempt is closed. No posted transfer was removed. Reload before entering a new transfer.',
        );
      } else if (result.state === 'absent' || result.state === 'review_required') {
        setReviewed(true);
        setMessage(
          'No saved transfer is confirmed for this attempt. Review your bank records, then close this unsaved attempt before starting another.',
        );
      } else
        setMessage(
          'The original reference conflicts with a different save. Keep this reference and review the saved history.',
        );
    } catch (error) {
      if (!c.signal.aborted)
        failed(
          error,
          'The original attempt could not be confirmed. Keep it pending and try reviewing it again.',
        );
    } finally {
      finish(c);
    }
  }
  const ready =
    !!options &&
    options.actualOn === date &&
    options.period?.state === 'open' &&
    context.writeState === 'ready' &&
    !blocked &&
    !openingBlocked &&
    !busy;
  const transfer = editing?.transfer,
    kind = editing?.kind;
  const out = options?.channels.find((c) => c.channelId === from),
    dest = options?.channels.find((c) => c.channelId === into);
  const initialAccountId = transfer?.originAccountId ?? out?.accountId;
  const checkOrigin = out?.kind === 'checks';
  const physicalOut = checkOrigin || out?.kind === 'cash';
  const physicalIn = kind === 'return' ? physicalOut : dest?.kind === 'cash';
  const receiving =
    options?.channels.filter(
      (c) =>
        c.kind !== 'checks' &&
        c.channelId !== from &&
        c.accountId !== initialAccountId &&
        (!checkOrigin || c.kind === 'bank') &&
        (!transfer || c.channelId === transfer.destinationChannelId),
    ) ?? [];
  return (
    <section className={styles.workspace} aria-busy={busy} aria-labelledby="finance-transfers-heading">
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>BUSINESS MONEY</span>
          <h2 id="finance-transfers-heading" tabIndex={-1}>
            Money transfers
          </h2>
          <p>Track withdrawals, arrivals, and money still in transit.</p>
          {context.physicalMoney && <a href="/settings/accounts/checks">Cash and check register</a>}
        </div>
        <button type="button" disabled={busy} onClick={() => void load()}>
          ↻ Load transfers
        </button>
      </header>
      <p ref={status} tabIndex={-1} role="status" className={styles.status}>
        {message}
      </p>
      {signedOut && (
        <SignInLink returnTo="accounting" context={{ view: 'transfers' }}>
          Sign in to continue
        </SignInLink>
      )}
      {pending && (
        <aside className={styles.pending}>
          <h3>Resolve an interrupted save</h3>
          <p>
            Keep this attempt until its original result is confirmed. Starting another could record the same
            movement twice.
          </p>
          <button
            type="button"
            disabled={busy || pending.businessId !== context.businessId}
            onClick={() => void recover(null)}
          >
            Check original save
          </button>
          {reviewed && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void recover(value(new FormData(e.currentTarget), 'retirement-reason'));
              }}
            >
              <label>
                Why are you closing this unsaved attempt?
                <textarea name="retirement-reason" required maxLength={1000} />
              </label>
              <label className={styles.check}>
                <input type="checkbox" required />I reviewed my bank records and understand this closes only
                the unsaved attempt.
              </label>
              <button disabled={busy}>Close unsaved attempt</button>
            </form>
          )}
        </aside>
      )}
      <label className={styles.date}>
        Movement date
        <input
          type="date"
          value={date}
          max={options?.businessOn}
          disabled={busy || !!pending}
          onChange={(e) => {
            setDate(e.target.value);
            setChosen([]);
            setProof(null);
            setEditing(null);
            setOptions(null);
            setMessage('Load transfers for the changed date before saving.');
          }}
          required
        />
      </label>
      <div className={styles.toolbar}>
        <div className={styles.filters} aria-label="Transfer status">
          {(['all', 'in_transit', 'settled'] as const).map((item) => (
            <button
              key={item}
              type="button"
              disabled={busy}
              aria-pressed={filter === item}
              onClick={() => void load(item)}
            >
              {item === 'all' ? 'All transfers' : item === 'in_transit' ? 'In transit' : 'Completed'}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={styles.primary}
          disabled={!ready || options!.channels.length < 2}
          onClick={() => edit('same_day', null)}
        >
          ＋ Record transfer
        </button>
      </div>
      {!options && !busy && !signedOut && (
        <p className={styles.empty}>Load transfers to see your accounts and saved movements.</p>
      )}
      {options && options.period?.state !== 'open' && (
        <p className={styles.pending}>
          Choose a date in an open accounting period before recording a transfer.
        </p>
      )}
      {options && options.channels.length < 2 && (
        <p className={styles.empty}>
          Review at least two business accounts in <a href="/settings/accounts/channels">Money channels</a>.
        </p>
      )}
      {transitControl && (
        <section className={styles.transitControl} aria-label="Recorded money in transit">
          <div>
            <span>RECORDED MONEY IN TRANSIT</span>
            <strong>{money(transitControl.totalTransitCents)}</strong>
          </div>
          <p>
            As of {transitControl.throughOn}
            <small>
              {transitControl.rows.reduce((sum, row) => sum + BigInt(row.componentCount), 0n).toString()}{' '}
              transfer entries checked against the ledger
            </small>
          </p>
        </section>
      )}
      {directory && (
        <div className={styles.list}>
          {directory.rows.length === 0 ? (
            <div className={styles.empty}>
              <span aria-hidden="true">↗</span>
              <h3>{filter === 'in_transit' ? 'Nothing waiting to arrive' : 'No transfers here yet'}</h3>
              <p>Your records will show the amount sent, what arrived, and anything still in transit.</p>
            </div>
          ) : (
            directory.rows.map((row) => (
              <article className={styles.row} key={row.transferId}>
                <div className={styles.route}>
                  <strong>{row.originLabel}</strong>
                  <span aria-hidden="true">→</span>
                  <strong>{row.destinationLabel}</strong>
                  <small>
                    {'originKind' in row && row.originKind === 'existing_withdrawal'
                      ? 'Withdrawn ' + row.withdrawnOn + ' · Identified ' + row.dispatchedOn
                      : row.dispatchedOn}{' '}
                    · {transferEntryCount(row)} {transferEntryCount(row) === '1' ? 'entry' : 'entries'}
                  </small>
                </div>
                <div className={styles.rowAmount}>
                  <strong>
                    {money('currentPrincipalCents' in row ? row.currentPrincipalCents : row.grossCents)}
                  </strong>
                  {'reversedDispatchCents' in row && row.reversedDispatchCents !== '0' && (
                    <small>
                      {money(row.grossCents)} original · {money(row.reversedDispatchCents)} corrected
                    </small>
                  )}
                  <span data-transit={row.state === 'in_transit'}>
                    {row.state === 'in_transit'
                      ? money(row.remainingTransitCents) + ' in transit'
                      : 'currentPrincipalCents' in row && row.currentPrincipalCents === '0'
                        ? 'Dispatch corrected'
                        : 'Completed'}
                  </span>
                </div>
                <div className={styles.rowActions}>
                  <button type="button" disabled={busy} onClick={() => void showHistory(row)}>
                    View history
                  </button>
                  {row.state === 'in_transit' && (
                    <>
                      <button type="button" disabled={!ready} onClick={() => edit('arrival', row)}>
                        Record arrival
                      </button>
                      <button type="button" disabled={!ready} onClick={() => edit('return', row)}>
                        Record return
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      )}
      {directory?.nextCursor && (
        <button type="button" disabled={busy} onClick={() => void load(filter, true)}>
          Load earlier transfers
        </button>
      )}
      {editing && options && (
        <form
          className={styles.editor}
          key={(transfer?.transferId ?? 'new') + kind}
          onSubmit={(e) => void save(e)}
        >
          <header>
            <div>
              <span className={styles.eyebrow}>{transfer ? 'TRANSFER UPDATE' : 'NEW TRANSFER'}</span>
              <h3 ref={formHeading} tabIndex={-1}>
                {kind === 'arrival'
                  ? 'Record arrival'
                  : kind === 'return'
                    ? 'Record returned money'
                    : 'Move business money'}
              </h3>
            </div>
            <button
              type="button"
              disabled={busy || !!pending}
              onClick={() => {
                generation.current++;
                setEditing(null);
                setProof(null);
              }}
            >
              Cancel
            </button>
          </header>
          <fieldset disabled={!ready}>
            {!transfer && (
              <label>
                What happened?
                <select
                  value={kind}
                  onChange={(e) => {
                    edit(e.target.value as 'dispatch' | 'same_day', null);
                  }}
                >
                  <option value="same_day">Withdrawn and received on the same date</option>
                  <option value="dispatch">Withdrawn; arrival is still pending</option>
                </select>
              </label>
            )}
            <p className={styles.hint}>Actual movement date: {date}</p>
            {transfer && (
              <p className={styles.routeNote}>
                {transfer.originLabel} → {transfer.destinationLabel}
                <strong>{money(transfer.remainingTransitCents)} remaining in transit</strong>
              </p>
            )}
            <div className={styles.pair}>
              <label>
                {kind === 'return' ? 'Returned to' : 'From account'}
                <select
                  name="origin"
                  value={from}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    setChosen([]);
                    if (!transfer) setInto('');
                  }}
                  required={kind !== 'arrival'}
                  disabled={kind === 'arrival'}
                >
                  <option value="">Choose business account</option>
                  {kind === 'arrival' && transfer ? (
                    <option value={transfer.originChannelId}>
                      {transfer.originLabel} · original account
                    </option>
                  ) : (
                    options.channels
                      .filter(
                        (c) =>
                          (!transfer || c.channelId === transfer.originChannelId) &&
                          (context.physicalMoney || (c.kind !== 'cash' && c.kind !== 'checks')),
                      )
                      .map((c) => (
                        <option key={c.channelId} value={c.channelId}>
                          {c.label}
                          {c.maskedSuffix ? ' · ' + c.maskedSuffix : ''}
                        </option>
                      ))
                  )}
                </select>
              </label>
              <label>
                {kind === 'return' ? 'Original destination' : 'To account'}
                <select
                  name="destination"
                  value={into}
                  onChange={(e) => setInto(e.target.value)}
                  required={kind !== 'return'}
                  disabled={kind === 'return'}
                >
                  <option value="">Choose business account</option>
                  {kind === 'return' && transfer ? (
                    <option value={transfer.destinationChannelId}>
                      {transfer.destinationLabel} · original destination
                    </option>
                  ) : (
                    receiving
                      .filter((c) => context.physicalMoney || c.kind !== 'cash')
                      .map((c) => (
                        <option key={c.channelId} value={c.channelId}>
                          {c.label}
                          {c.maskedSuffix ? ' · ' + c.maskedSuffix : ''}
                        </option>
                      ))
                  )}
                </select>
              </label>
            </div>
            {checkOrigin && initialAccountId && (
              <CheckPicker
                key={initialAccountId}
                context={context}
                on={date}
                transferId={transfer?.transferId ?? null}
                accountId={initialAccountId}
                chosen={chosen}
                change={setChosen}
              />
            )}
            {(kind === 'dispatch' || kind === 'same_day') &&
              (checkOrigin ? (
                <label>
                  Checks handed over ($)
                  <input name="gross" readOnly value={dollars(selectedTotal(chosen))} />
                </label>
              ) : (
                <label>
                  Amount withdrawn ($)
                  <input name="gross" inputMode="decimal" required placeholder="500.00" />
                </label>
              ))}
            {kind !== 'dispatch' && (
              <>
                <label>
                  {kind === 'return' ? 'Amount returned ($)' : 'Amount received ($)'}
                  <input name="net" inputMode="decimal" required placeholder="490.00" />
                </label>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={feeConfirmed}
                    onChange={(e) => setFeeConfirmed(e.target.checked)}
                  />
                  The provider has confirmed the fee, including a confirmed $0 fee.
                </label>
                {feeConfirmed ? (
                  <div className={styles.pair}>
                    <label>
                      Confirmed fee ($)
                      <input name="fee" inputMode="decimal" required placeholder="0.00" />
                    </label>
                    <label>
                      Fee confirmation
                      <input
                        name="fee-confirmation"
                        maxLength={1000}
                        required
                        placeholder="Where is this fee shown?"
                      />
                    </label>
                  </div>
                ) : (
                  <p className={styles.hint}>
                    No fee will be guessed. Any unexplained amount stays in transit.
                  </p>
                )}
              </>
            )}
            {kind === 'dispatch' && (
              <label>
                Expected fee ($, optional)
                <input name="fee-expectation" inputMode="decimal" placeholder="Unknown" />
                <small>This expectation does not record an expense.</small>
              </label>
            )}
            {context.embeddedTransferFees && feeConfirmed && kind !== 'dispatch' && (
              <TransferFeeFields accounts={options.feeAccounts} idPrefix="business-transfer-fee" />
            )}
            {(kind === 'dispatch' || kind === 'same_day') && (
              <div className={styles.evidence} key={from}>
                <label>
                  {physicalOut ? 'Handoff reference' : 'Withdrawal transaction ID'}
                  <input
                    name="outflow-id"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    maxLength={physicalOut ? 1000 : 200}
                  />
                </label>
                <label className={styles.check}>
                  <input type="checkbox" name="outflow-confirmed" required />
                  {physicalOut
                    ? 'I handed over the selected business funds.'
                    : 'This withdrawal is settled, not pending.'}
                </label>
              </div>
            )}
            {kind !== 'dispatch' && (
              <div className={styles.evidence} key={'in-' + into}>
                <label>
                  {physicalIn ? 'Physical receipt reference' : 'Deposit or return transaction ID'}
                  <input
                    name="inflow-id"
                    autoCapitalize="none"
                    required={physicalIn}
                    spellCheck={false}
                    maxLength={physicalIn ? 1000 : 200}
                  />
                </label>
                <label className={styles.check}>
                  <input type="checkbox" name="inflow-confirmed" required={physicalIn} />
                  {physicalIn
                    ? 'I counted the business funds received.'
                    : 'This amount has actually arrived. Leave blank for a fee-only settlement with $0 received.'}
                </label>
              </div>
            )}
            <label>
              Settlement document
              <input type="file" onChange={(e) => void identify(e.target.files?.[0])} />
              <small>The file stays on your device. Keep the original with your bank records.</small>
            </label>
            {proof && (
              <label>
                Document reference
                <input
                  value={proof.reference}
                  maxLength={200}
                  required
                  onChange={(e) => setProof({ ...proof, reference: e.target.value })}
                />
              </label>
            )}
            <label>
              Note
              <textarea name="reason" required maxLength={1000} placeholder="What is this transfer for?" />
            </label>
            <button className={styles.primary} disabled={!proof}>
              Record {kind === 'arrival' ? 'arrival' : kind === 'return' ? 'return' : 'transfer'}
            </button>
          </fieldset>
        </form>
      )}
      {history && (
        <section className={styles.history}>
          <header>
            <div>
              <span className={styles.eyebrow}>ORIGINAL RECORDS</span>
              <h3>Transfer history</h3>
            </div>
            <button type="button" onClick={() => setHistory(null)}>
              Close history
            </button>
          </header>
          <p>
            {money(history.grossCents)}{' '}
            {'originKind' in history ? 'identified as a transfer' : 'originally sent'} ·{' '}
            {history.state === 'settled'
              ? 'No money remains in transit'
              : money(history.remainingTransitCents) + ' still in transit'}
          </p>
          {'withdrawnOn' in history && (
            <p>
              Uses the withdrawal recorded on {history.withdrawnOn}. No additional withdrawal was recorded.
            </p>
          )}
          {'reversedDispatchCents' in history && history.reversedDispatchCents !== '0' && (
            <p>
              {money(history.reversedDispatchCents)} corrected · {money(history.currentPrincipalCents)}{' '}
              transfer principal
            </p>
          )}
          {context.physicalMoney && (
            <a href={'/settings/accounts/checks?transfer=' + history.transferId}>
              View checks on this transfer
            </a>
          )}
          <ol>
            {transferHistoryItems(history).map((item) => (
              <li key={item.key}>
                <div>
                  <strong>{item.title}</strong>
                  <time>{item.on}</time>
                </div>
                <p>{item.summary}</p>
                <p>{item.reason}</p>
                <small>Source: {item.reference}</small>
              </li>
            ))}
          </ol>
        </section>
      )}
      {context.openingTransferSettlements && (
        <OpeningTransfers
          context={context}
          onAccessDenied={onAccessDenied}
          onPendingChange={setOpeningBlocked}
        />
      )}
      {context.feeAttribution && <FeeReferenceReview context={context} onAccessDenied={onAccessDenied} />}
      {context.moneyAccountFees && <MoneyAccountFees context={context} onAccessDenied={onAccessDenied} />}
    </section>
  );
}

function transferEntryCount(row: Transfer) {
  return (
    BigInt(row.legCount) + ('dispatchCorrectionCount' in row ? BigInt(row.dispatchCorrectionCount) : 0n)
  ).toString();
}
function transferHistoryItems(history: History) {
  const rows = history.legs.map((leg, index) => ({
    key: 'leg-' + leg.legId,
    sequence: leg.commitSequence,
    title: ('originKind' in history && index === 0 ? 'Transfer identified' : kindLabel[leg.kind]) as string,
    on: leg.actualOn,
    summary:
      ('originKind' in history && index === 0
        ? money(leg.grossCents) + ' from an existing withdrawal · No money moved'
        : money(leg.grossCents)) +
      (leg.netCents !== null ? ' · ' + money(leg.netCents) + ' received' : '') +
      (leg.feeCents !== null && leg.feeCents !== '0' ? ' · ' + money(leg.feeCents) + ' confirmed fee' : ''),
    reason: leg.reason,
    reference: leg.settlementEvidence.reference,
  }));
  if ('dispatchCorrections' in history)
    rows.push(
      ...history.dispatchCorrections.map((correction) => ({
        key: 'correction-' + correction.resolutionId,
        sequence: correction.commitSequence,
        title: 'Dispatch correction',
        on: correction.effectiveOn,
        summary: money(correction.cents) + ' removed from this transfer · No money moved',
        reason: correction.reason,
        reference: correction.evidence.reference,
      })),
    );
  for (const item of history.identifiedArrivals ?? [])
    rows.push({
      key: 'deposit-' + item.id,
      sequence: item.groupSequence,
      title: item.kind === 'inflow_arrival' ? 'Deposit matched' : 'Deposit match corrected',
      on: item.effectiveOn,
      summary: money(item.grossCents),
      reason: 'The bank deposit was recorded separately.',
      reference: item.id,
    });
  return rows.sort((a, b) =>
    BigInt(a.sequence) < BigInt(b.sequence) ? -1 : BigInt(a.sequence) > BigInt(b.sequence) ? 1 : 0,
  );
}
