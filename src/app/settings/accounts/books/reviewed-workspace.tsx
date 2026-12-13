'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { bookRefusals, isBookRefusal } from '../../../../bookkeeping/reviewed-book-messages';
import type { BookAttempt, BookResult } from '../../../../bookkeeping/reviewed-book-attempt';
import { authentication, AuthenticationError, type Proof } from '../../../../client/authentication';
import { financeAccounts } from '../../../../client/finance-accounts';
import { financePendingInventory } from '../../../../client/finance-pending-inventory';
import type { bookPending, BookPending } from '../../../../client/reviewed-book-pending';
import { BookRefusal } from '../../../../client/reviewed-book-api';
import { Confirm, Field } from './controls';
import s from './books.module.css';

import type { ComponentType } from 'react';
import { EarlierPaymentRefusal } from '../../../../client/earlier-payments-api';
import type { LegacyOutcome } from '../../../../bookkeeping/legacy-read';
import { isLegacyRefusal, legacyMessage } from '../../../../bookkeeping/legacy-messages';
import type { BookSession } from './entry';

type Result = BookResult | LegacyOutcome;
type Recovery = { pending: BookPending; result: Result | null };
type Context = BookSession['context'];
type Initial<Page, Entry> = { page: Page; entry?: Entry | null; focusResults?: boolean };
type PreviewOf<Input> = { input: Input; review: { sha256: string } };

export type EditorProps<Entry, Preview> = {
  entry: Entry;
  session: BookSession;
  preview: Preview | null;
  prepare: (data: FormData) => void;
  save: () => void;
  cancel: () => void;
  edit: () => void;
};
type Records<Page, Entry> = {
  page: Page;
  session: BookSession;
  start: (next: Entry) => void;
  visit: (read: (signal: AbortSignal) => Promise<Page>) => void;
};
// The two workflows share authentication, privacy clearing, one live request,
// and a durable, opaque reference before a save may leave the browser.
export type ReviewedFlow<Page, Entry, Input, Preview> = {
  title: string;
  enabled: (context: Context) => boolean;
  pending: typeof bookPending;
  load: (
    session: BookSession,
    signal: AbortSignal,
    proof: Proof,
    links: boolean,
  ) => Promise<Initial<Page, Entry>>;
  formInput: (entry: Entry, data: FormData) => Input;
  review: (context: Context, input: Input, signal: AbortSignal) => Promise<Preview>;
  save: (
    context: Context,
    ref: BookAttempt,
    input: Input,
    sha: string,
    signal: AbortSignal,
  ) => Promise<Result>;
  recover: (context: Context, ref: BookAttempt, signal: AbortSignal, reason?: string) => Promise<Result>;
  editor: ComponentType<EditorProps<Entry, Preview>>;
  records: ComponentType<Records<Page, Entry>>;
};
const unavailable: Record<string, string> = {
  BOOK_OTHER_PENDING: 'Check Interrupted saves before making another entry.',
  BOOK_PENDING_REVIEW_REQUIRED:
    'This tab’s saved reference could not be verified. Keep the tab open and check Interrupted saves.',
  BOOK_PAUSED: 'Accounting is paused. Check recovery status before making another entry.',
  BOOK_UNAVAILABLE: 'Book entries are unavailable for this accounting setup.',
  BOOK_AMOUNT: 'Enter amounts in dollars with up to two decimal places.',
};
function cleared() {
  const pending = financePendingInventory(window.sessionStorage);
  if (pending.state !== 'checked' || pending.items.length) throw Error('BOOK_OTHER_PENDING');
}
function message(error: unknown, fallback: string) {
  if (error instanceof AuthenticationError)
    return 'Couldn’t verify this session. Wait a minute and try again. Check Interrupted saves before retrying an entry.';
  const code = error instanceof Error ? error.message : '';
  if (error instanceof EarlierPaymentRefusal) return error.message;
  if (isLegacyRefusal(code)) return legacyMessage(code);
  if (isBookRefusal(code)) return bookRefusals[code];
  return Object.hasOwn(unavailable, code) ? unavailable[code]! : fallback;
}
function Outcome({
  recovery,
  resolve,
  finish,
}: {
  recovery: Recovery;
  resolve: (reason?: string) => void;
  finish: () => void;
}) {
  const { pending, result } = recovery;
  const state = result?.state;
  const done = state === 'registered' || state === 'posted' || state === 'retired';
  return (
    <section className={s.sheet}>
      <h2>
        {state === 'registered'
          ? 'Earlier payment recorded'
          : state === 'posted'
            ? 'Entry posted'
            : state === 'retired'
              ? 'Reference retired'
              : 'Check the original save'}
      </h2>
      {state === 'registered' && <p>Payment evidence saved. No money moved and no journal was posted.</p>}
      {state === 'posted' && <p>Posted once. Find the amounts, evidence and journal in History.</p>}
      {state === 'retired' && (
        <p>This reference can no longer post. Check History before preparing a separate entry.</p>
      )}
      {state === 'conflict' && (
        <p role="alert">
          This reference conflicts with an existing operation. Keep this tab open and check the original
          records before continuing.
        </p>
      )}
      {!state && <p>Do not submit this entry again. Check whether the earlier save reached the ledger.</p>}
      <small>Reference {pending.attempt.operationId}</small>
      {result?.eventId && <small>Event {result.eventId}</small>}
      {done ? (
        <button type="button" onClick={finish}>
          View history
        </button>
      ) : (
        <button type="button" onClick={() => resolve()}>
          Check original save
        </button>
      )}
      {(state === 'absent' || state === 'restored') && (
        <form
          className={s.stack}
          onSubmit={(e) => {
            e.preventDefault();
            resolve(String(new FormData(e.currentTarget).get('reason') ?? '').trim());
          }}
        >
          <p>
            {state === 'restored'
              ? 'Records have been restored since the attempt. Check the recovery review and original transaction.'
              : 'The entry was not found. An earlier attempt may still be in progress.'}{' '}
            Retiring this reference prevents future use and checks for a completed entry once more.
          </p>
          <Field name="reason" label="Reason for retiring the reference" limit={1000} />
          <Confirm name="retire">
            I checked the original transaction and the current ledger. Retire this reference if it has not
            posted.
          </Confirm>
          <button type="submit" className="secondary">
            Retire reference
          </button>
        </form>
      )}
    </section>
  );
}

export function ReviewedWorkspace<
  Page extends { businessOn: string },
  Entry,
  Input,
  Preview extends PreviewOf<Input>,
>({ flow }: { flow: ReviewedFlow<Page, Entry, Input, Preview> }) {
  const { editor: Editor, records: Directory } = flow;
  const [session, setSession] = useState<BookSession | null>(null);
  const [page, setPage] = useState<Page | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState('Checking accounting access…');
  const active = useRef<AbortController | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const notice = useRef<HTMLParagraphElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement | null>(null);
  const focus = useRef<'top' | 'records' | null>(null);
  const run = useCallback(async (work: (signal: AbortSignal) => Promise<void>, fallback: string) => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setStatus('');
    try {
      await work(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) setStatus(message(error, fallback));
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }, []);
  const reset = useCallback(() => {
    active.current?.abort();
    active.current = null;
    picker.current = null;
    setPage(null);
    setEntry(null);
    setSession(null);
    setPreview(null);
    setRecovery(null);
    setBusy(false);
    setStatus('Your private records are hidden. Reload to review them.');
  }, []);
  const load = useCallback(
    (links = false) =>
      run(async (signal) => {
        const proof = await authentication.session(signal);
        const context = await financeAccounts.context(signal, proof);
        if (!flow.enabled(context)) throw Error('BOOK_UNAVAILABLE');
        if (context.writeState !== 'ready' || !context.recoveryEpoch) throw Error('BOOK_PAUSED');
        const pending = flow.pending(window.sessionStorage).read();
        if (pending && pending.attempt.businessId !== context.businessId)
          throw Error('BOOK_PENDING_REVIEW_REQUIRED');

        const initial = pending
          ? null
          : await flow.load({ context, today: '1900-01-01' }, signal, proof, links);
        const result = initial?.page ?? null;
        if (signal.aborted) return;
        const current = { context, today: result?.businessOn ?? '1900-01-01' };
        setSession(current);
        setPage(result);
        setEntry(null);
        setPreview(null);
        setRecovery(pending ? { pending, result: null } : null);

        if (!pending && initial?.entry) {
          cleared();
          setEntry(initial.entry);
          focus.current = 'top';
        } else if (initial?.focusResults) focus.current = 'records';
      }, 'Could not load the books. Check your connection, sign-in and interrupted saves.'),
    [run, flow],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (document.visibilityState === 'hidden') reset();
      else void load(true);
    }, 0);
    const hide = () => {
      if (document.visibilityState !== 'hidden') return;
      if (picker.current?.isConnected && !active.current) return;
      reset();
    };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) reset();
    };
    const clearPicker = () => {
      picker.current = null;
    };
    document.addEventListener('visibilitychange', hide);
    document.addEventListener('cancel', clearPicker, true);
    document.addEventListener('change', clearPicker, true);
    window.addEventListener('pagehide', reset);
    window.addEventListener('pageshow', restored);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
      document.removeEventListener('cancel', clearPicker, true);
      document.removeEventListener('change', clearPicker, true);
      window.removeEventListener('pagehide', reset);
      window.removeEventListener('pageshow', restored);
      active.current?.abort();
      active.current = null;
    };
  }, [load, reset]);
  useEffect(() => {
    if (!entry) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [entry]);
  useEffect(() => {
    if (busy) return;
    const destination = status
      ? notice.current
      : focus.current === 'records'
        ? results.current
        : focus.current
          ? title.current
          : null;
    focus.current = null;
    destination?.focus({ preventScroll: true });
    destination?.scrollIntoView({ block: 'start' });
  }, [busy, status, page, entry, preview, recovery]);

  function visit(read: (signal: AbortSignal) => Promise<Page>) {
    if (!session || recovery || entry) return;
    void run(async (signal) => {
      const next = await read(signal);
      if (!signal.aborted) {
        setPage(next);
        setSession({ ...session, today: next.businessOn });
        focus.current = 'records';
      }
    }, 'Could not check these records. Try again after checking access.');
  }
  function start(next: Entry) {
    if (busy || entry || recovery || !session) return;
    try {
      cleared();
      focus.current = 'top';
      setStatus('');
      setEntry(next);
    } catch (error) {
      setStatus(message(error, 'Could not check earlier saves.'));
    }
  }
  function prepare(data: FormData) {
    if (!session || !entry || preview || recovery) return;
    void run(async (signal) => {
      cleared();
      const draft = flow.formInput(entry, data);
      const checked = await flow.review(session.context, draft, signal);
      if (!signal.aborted) {
        focus.current = 'top';
        setPreview(checked);
      }
    }, 'Nothing was posted. Check the date, evidence, amounts and approved accounts.');
  }
  function conclude(pending: BookPending, result: Result) {
    if (result.state === 'registered' || result.state === 'posted' || result.state === 'retired')
      flow.pending(window.sessionStorage).clear(pending);
    setEntry(null);
    setPreview(null);
    setPage(null);
    setRecovery({ pending, result });
    focus.current = 'top';
  }
  function save() {
    if (!session || !entry || !preview || recovery) return;
    const { context } = session;
    void run(async (signal) => {
      cleared();
      if (!context.recoveryEpoch) throw Error('BOOK_PAUSED');
      const pending = flow.pending(window.sessionStorage).write({
        binding: context.binding,
        attempt: {
          id: crypto.randomUUID(),
          businessId: context.businessId,
          operationId: crypto.randomUUID(),
          recoveryEpoch: context.recoveryEpoch,
        },
      });
      try {
        const result = await flow.save(
          context,
          pending.attempt,
          preview.input,
          preview.review.sha256,
          signal,
        );
        if (!signal.aborted) conclude(pending, result);
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof BookRefusal || error instanceof EarlierPaymentRefusal) {
          flow.pending(window.sessionStorage).clear(pending);
          setPreview(null);
          setStatus(message(error, 'The entry was declined. Check the original records.'));
          return;
        }
        setPreview(null);
        setEntry(null);
        setPage(null);
        setRecovery({ pending, result: null });
        setStatus('The outcome is unknown. Check this reference before making another entry.');
      }
    }, 'Could not verify the saved reference. Reload and check Interrupted saves before continuing.');
  }
  function resolve(reason?: string) {
    if (!session || !recovery) return;
    const { pending, result } = recovery;
    if (reason !== undefined && result?.state !== 'absent' && result?.state !== 'restored') return;
    void run(async (signal) => {
      flow.pending(window.sessionStorage).requireSame(pending);
      const checked = await flow.recover(session.context, pending.attempt, signal, reason);
      if (!signal.aborted) conclude(pending, checked);
    }, 'The outcome is still unknown. Keep this tab open and check again after verifying access.');
  }
  return (
    <div
      className={s.wrap}
      onClickCapture={(e) => {
        const input = e.target;
        picker.current = input instanceof HTMLInputElement && input.type === 'file' ? input : null;
      }}
    >
      <nav className={s.row} aria-label="Accounting navigation">
        <a href="/settings/accounts">Accounting</a>
        <a href="/expenses">Expenses</a>
        {session?.context.physicalMoney && <a href="/settings/accounts/checks">Cash and checks</a>}
        <a href="/settings/accounts/clearing">Deposits and settlements</a>
        <a href="/save-review">Interrupted saves</a>
      </nav>
      <div className={s.between}>
        <h1 tabIndex={-1} ref={title}>
          {flow.title}
        </h1>
        {!entry && !recovery && (
          <button className="secondary" type="button" disabled={busy} onClick={() => void load()}>
            {busy ? 'Checking…' : session ? 'Refresh' : 'Reload'}
          </button>
        )}
      </div>
      <p role="status" tabIndex={-1} ref={notice} className={status ? s.notice : 'visually-hidden'}>
        {status}
      </p>
      {!busy && !session && <a href="/sign-in">Check sign-in</a>}
      {session && (
        <fieldset aria-label={flow.title} className={s.panel} disabled={busy} aria-busy={busy}>
          {recovery ? (
            <Outcome recovery={recovery} resolve={resolve} finish={() => void load()} />
          ) : entry ? (
            <Editor
              entry={entry}
              session={session}
              preview={preview}
              prepare={prepare}
              save={save}
              edit={() => {
                setStatus('');
                setPreview(null);
                focus.current = 'top';
              }}
              cancel={() => {
                setEntry(null);
                setStatus('');
                setPreview(null);
                focus.current = 'top';
              }}
            />
          ) : (
            page && (
              <div tabIndex={-1} ref={results}>
                <Directory session={session} page={page} start={start} visit={visit} />
              </div>
            )
          )}
        </fieldset>
      )}
    </div>
  );
}
