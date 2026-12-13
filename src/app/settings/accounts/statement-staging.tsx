'use client';
import { useTestWorkspace } from '../../workspace-mode';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  parseStatementDraft,
  parseStatementReference,
  statementDraftRowLimit,
} from '../../../bookkeeping/statement-staging-contract';
import type { StatementDraft, StatementReference } from '../../../bookkeeping/statement-staging-contract';
import { assessStatementRows } from '../../../bookkeeping/statement-reconciliation';
import type { MoneyChannel } from '../../../bookkeeping/finance-money-channel-contract';
import { financeAccounts } from '../../../client/finance-accounts';
import type { FinanceAccountContext } from '../../../client/finance-accounts';
import { csvBookRows, csvActive } from '../../../bookkeeping/statement-csv-contract';
import type { CsvEvidence } from '../../../bookkeeping/statement-csv-contract';
import { statementByteLimit, statementFileDigest } from '../../../client/statement-file';
import type { StatementFileReview } from '../../../client/statement-file';
import {
  statementStorageKey,
  displayStatementReference as displayReference,
  readStatementPointer,
  reserveStatementPointer,
  releaseStatementPointer,
} from '../../../client/statement-reference';
import { StatementFileEditor } from './statement-file-editor';
import { StatementFileRows } from './statement-file-rows';
import fileStyles from './statement-file.module.css';
import { StatementMatchReview } from './statement-match-review';
import { StatementComparison, StatementEvidence } from './statement-comparison';
import styles from './screen.module.css';

type Preview = { reference: StatementReference; draft: StatementDraft; evidence: CsvEvidence | undefined };
type Receipt = Extract<
  Awaited<ReturnType<typeof financeAccounts.lookupStagedStatement>>,
  { state: 'committed' }
>['receipt'];
const field = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const statementRows = (text: string) =>
  text === ''
    ? []
    : text.split(/\r?\n/).map((line) => {
        const items = line.split(',');
        if (items.length !== 2) throw Error('Enter each row as date, signed amount.');
        return {
          id: crypto.randomUUID(),
          statementOn: items[0]!.trim(),
          signedCents: cents(items[1]!.trim()),
        };
      });
function cents(input: string) {
  const parts = /^(-?)(0|[1-9][0-9]{0,16})(?:\.([0-9]{1,2}))?$/.exec(input);
  if (!parts) throw Error('Enter signed dollar amounts with up to two decimal places.');
  const amount = BigInt(parts[2]!) * 100n + BigInt((parts[3] ?? '').padEnd(2, '0'));
  return String(parts[1] ? -amount : amount);
}
function dollars(value: string) {
  const amount = BigInt(value),
    absolute = amount < 0n ? -amount : amount;
  return (
    (amount < 0n ? '−' : '') + '$' + String(absolute / 100n) + '.' + String(absolute % 100n).padStart(2, '0')
  );
}
async function eligibleChannels(context: FinanceAccountContext, signal: AbortSignal) {
  const channels: MoneyChannel[] = [];
  let after: string | null = null;
  for (let pageNumber = 0; pageNumber < 20; pageNumber++) {
    const page = await financeAccounts.moneyChannels(context, after, signal);
    channels.push(
      ...page.rows.filter(
        (row) =>
          row.active &&
          row.ownershipScope === 'dedicated_business' &&
          (row.kind === 'bank' || row.kind === 'wallet') &&
          row.ownershipEvidence !== null,
      ),
    );
    if (!page.hasMore) return channels;
    after = page.rows.at(-1)!.channelId;
  }
  throw Error('STATEMENT_CHANNELS_LIMIT');
}

export function StatementStaging({ context }: { context: FinanceAccountContext }) {
  const testWorkspace = useTestWorkspace();
  const [csv, setCsv] = useState(false);
  const [channelId, setChannelId] = useState('');
  const [entry, setEntry] = useState(0),
    [editor, setEditor] = useState(0);
  const [ready, setReady] = useState<StatementFileReview | null>(null);
  const [absent, setAbsent] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [channels, setChannels] = useState<MoneyChannel[] | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saved, setSaved] = useState<{ receipt: Receipt; reference: StatementReference } | null>(null);
  const [pending, setPending] = useState<StatementReference | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [channelError, setChannelError] = useState(false);
  const request = useRef<AbortController | null>(null);
  const savedStatus = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (saved) savedStatus.current?.focus();
  }, [saved]);
  const key = statementStorageKey(context.businessId);
  useEffect(() => {
    const controller = new AbortController();
    void eligibleChannels(context, controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) {
          setChannels(value);
          setChannelError(false);
        }
      },
      () => {
        if (!controller.signal.aborted) setChannelError(true);
      },
    );
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      try {
        setPending(readStatementPointer(key));
      } catch {
        setStorageError(true);
      }
    });
    return () => {
      controller.abort();
      request.current?.abort();
    };
  }, [context, key]);

  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      request.current ||
      pending ||
      storageError ||
      !context.recoveryEpoch ||
      context.writeState !== 'ready'
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setNotice('');
    setSaved(null);
    setPreview(null);
    const form = new FormData(event.currentTarget);
    try {
      const channel = channels?.find((row) => row.channelId === field(form, 'channel'));
      if (!channel) {
        setNotice('Choose a dedicated business account.');
        return;
      }
      const evidence = csv ? ready?.evidence : undefined;
      let fileSha256: string;
      if (csv) {
        if (!ready || !context.statementCsv) {
          setNotice('Review the mapped file and compare it with saved activity.');
          return;
        }
        fileSha256 = ready.fileSha256;
      } else {
        const file = form.get('source');
        if (!(file instanceof File) || !file.size || file.size > statementByteLimit) {
          setNotice(
            testWorkspace
              ? 'Choose a fictional source file up to 10 MB.'
              : 'Choose a source file up to 10 MB.',
          );
          return;
        }
        fileSha256 = await statementFileDigest(await file.arrayBuffer());
      }
      const startsOn = field(form, 'start'),
        endsOn = field(form, 'end');
      const outside =
        evidence?.input.entries.findIndex(
          (row) => csvActive(row) && (row.statementOn < startsOn || row.statementOn > endsOn),
        ) ?? -1;
      if (outside >= 0) {
        setNotice('Check the statement dates. Record ' + (outside + 2) + ' is outside the selected period.');
        return;
      }
      const draft = parseStatementDraft({
        channelId: channel.channelId,
        channelVersion: channel.version,
        startsOn,
        endsOn,
        openingCents: cents(field(form, 'opening')),
        closingCents: cents(field(form, 'closing')),
        fileSha256,
        dateConvention: field(form, 'convention'),
        completenessEvidence: field(form, 'completeness'),
        rows: evidence ? csvBookRows(evidence.input) : statementRows(field(form, 'rows')),
      });
      if (controller.signal.aborted) return;
      setPreview({
        draft,
        evidence,
        reference: {
          operationId: crypto.randomUUID(),
          statementId: crypto.randomUUID(),
          recoveryEpoch: context.recoveryEpoch,
        },
      });
    } catch {
      if (!controller.signal.aborted)
        setNotice('Check the statement dates, amounts, source file and review notes.');
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  function release(reference: StatementReference) {
    setAbsent(false);
    try {
      setPending(releaseStatementPointer(key, reference));
    } catch {
      setStorageError(true);
    }
  }
  function committed(reference: StatementReference, receipt: Receipt, owned: boolean) {
    if (owned) release(reference);
    setSaved({ reference, receipt });
    setPreview(null);
    setReady(null);
    setChannelId('');
    setCsv(false);
    setEntry((n) => n + 1);
  }
  function retired(reference: StatementReference, owned: boolean) {
    if (owned) {
      release(reference);
      setPreview(null);
      setReady(null);
      setEntry((n) => n + 1);
    }
    setNotice('This unused save reference was closed. A late save with it cannot be accepted.');
  }
  async function save() {
    if (
      request.current ||
      !preview ||
      storageError ||
      (pending && !absent) ||
      context.writeState !== 'ready' ||
      context.recoveryEpoch !== preview.reference.recoveryEpoch
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setNotice('');
    setAbsent(false);
    const { reference, draft, evidence } = preview;
    try {
      try {
        reserveStatementPointer(key, reference);
      } catch {
        setStorageError(true);
        setNotice('The save was not sent. Reload to check for an earlier save.');
        return;
      }
      setPending(reference);
      const result = await financeAccounts.stageStatement(
        context,
        reference,
        draft,
        controller.signal,
        evidence,
      );
      if (controller.signal.aborted) return;
      if (result.state === 'committed') committed(reference, result.receipt, true);
      else if (result.state === 'retired') retired(reference, true);
      else if (result.state === 'refused') {
        release(reference);
        setPreview(null);
        if (evidence) {
          setReady(null);
          setEditor((n) => n + 1);
        }
        setNotice(
          result.reason === 'STATEMENT_IMPORT_FILE_ALREADY_RETAINED'
            ? 'This file checksum is already retained for the account.'
            : result.reason === 'STATEMENT_IMPORT_REVIEW_CHANGED'
              ? 'Saved activity changed. Select the file and compare it again before staging.'
              : result.reason === 'RECOVERY_REVIEW_REQUIRED'
                ? 'Writes are paused pending recovery review.'
                : 'The statement could not be staged. Review the account, dates and evidence.',
        );
      } else setNotice('Check the original save before submitting another statement.');
    } catch {
      if (!controller.signal.aborted)
        setNotice('The save could not be confirmed. Check the original save to see whether it was retained.');
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  async function lookup(reference: StatementReference, checkingPending: boolean, reason?: string) {
    if (request.current) return;
    if (
      reason !== undefined &&
      (!absent || !checkingPending || !context.statementCsv || context.writeState !== 'ready')
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setNotice('');
    setSaved(null);
    setAbsent(false);
    try {
      const result =
        reason === undefined
          ? await financeAccounts.lookupStagedStatement(context, reference, controller.signal)
          : await financeAccounts.closeMissingStatement(context, reference, reason, controller.signal);
      if (controller.signal.aborted) return;
      if (result.state === 'committed') committed(reference, result.receipt, checkingPending);
      else if (result.state === 'retired') retired(reference, checkingPending);
      else if (result.state === 'absent') {
        setAbsent(checkingPending);
        setNotice(
          checkingPending && preview && preview.reference.recoveryEpoch === context.recoveryEpoch
            ? 'The original save was not found. You can retry the same reviewed statement.'
            : 'The statement was not found for this reference.',
        );
      } else setNotice('The original reference conflicts with a retained operation.');
    } catch {
      if (!controller.signal.aborted)
        setNotice(
          'The original save could not be checked. Check the original save again before making changes.',
        );
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  function lookupSaved(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parts = field(new FormData(event.currentTarget), 'reference').split('.');
    if (parts.length !== 3) {
      setNotice('Enter the complete statement save reference.');
      return;
    }
    try {
      const [operationId, recoveryEpoch, statementId] = parts;
      const reference = parseStatementReference({ operationId, recoveryEpoch, statementId });
      void lookup(reference, false);
    } catch {
      setNotice('Enter the complete statement save reference.');
    }
  }
  const values = preview ? assessStatementRows(preview.draft, preview.draft.rows) : null;
  return (
    <section aria-labelledby="statement-staging-heading">
      <h3 id="statement-staging-heading">
        {testWorkspace ? 'Fictional bank statement staging' : 'Bank statement staging'}
      </h3>
      <p>
        The app retains the rows you enter, the review notes and the file checksum. Keep the original file
        separately. Staging creates no ledger entries or reconciliation approval.
      </p>
      {channels === null && !channelError && <p aria-live="polite">Loading dedicated money accounts…</p>}
      {channelError && (
        <div>
          <p role="alert">Dedicated accounts could not be loaded.</p>
          <p>
            <a href="/settings/accounts">Check accounting access</a>
          </p>
        </div>
      )}
      {channels?.length === 0 && (
        <div>
          <p>No active dedicated bank or wallet account is available.</p>
          {context.moneyChannels && (
            <p>
              <a href="/settings/accounts/channels">Review money channels</a>
            </p>
          )}
        </div>
      )}
      {context.writeState !== 'ready' && <p>Statement staging is paused.</p>}
      {storageError && (
        <p role="alert">
          Crest could not protect the save reference in this tab. Check browser storage and reload. Keep any
          original save reference until you verify its result.
        </p>
      )}
      {saved && (
        <div className={styles.openingGroup}>
          <p ref={savedStatus} role="status" tabIndex={-1}>
            Statement staged. {saved.receipt.rowCount} rows retained with a statement difference of{' '}
            {dollars(saved.receipt.statementDifferenceCents)}.
          </p>
          <StatementComparison values={saved.receipt} format={dollars} saved />
          <StatementEvidence
            values={saved.receipt}
            rowsSha256={saved.receipt.rowsSha256}
            reference={displayReference(saved.reference)}
          />
        </div>
      )}
      {saved && context.statementMatchReview && (
        <StatementMatchReview
          key={saved.reference.statementId}
          context={context}
          statementId={saved.reference.statementId}
          format={dollars}
          parse={cents}
        />
      )}
      {channels && channels.length > 0 && context.writeState === 'ready' && (
        <details
          key={entry}
          className={'statement-entry ' + fileStyles.entry}
          open={!saved}
          hidden={!!pending || !!preview}
        >
          <summary>{saved ? 'Review another statement' : 'Enter statement details'}</summary>
          <form onSubmit={review} className={styles.openingGroup}>
            <fieldset className={fileStyles.inputs} disabled={busy || storageError}>
              <legend>Statement source and period</legend>
              <label htmlFor="statement-channel">Dedicated money account</label>
              <select
                id="statement-channel"
                name="channel"
                value={channelId}
                onChange={(e) => {
                  setChannelId(e.target.value);
                  setReady(null);
                  setNotice('');
                }}
                required
              >
                <option value="">Choose an account</option>
                {channels.map((channel) => (
                  <option key={channel.channelId} value={channel.channelId}>
                    {channel.label} ({channel.maskedSuffix})
                  </option>
                ))}
              </select>
              {context.statementCsv && (
                <>
                  <label htmlFor="statement-method">Entry method</label>
                  <select
                    id="statement-method"
                    value={csv ? 'csv' : 'manual'}
                    onChange={(e) => {
                      setReady(null);
                      setCsv(e.target.value === 'csv');
                      setNotice('');
                    }}
                  >
                    <option value="manual">Enter rows manually</option>
                    <option value="csv">Map a CSV file</option>
                  </select>
                </>
              )}
              {csv && context.statementCsv ? (
                <StatementFileEditor
                  key={channelId + ':' + editor}
                  context={context}
                  channelId={channelId}
                  format={dollars}
                  disabled={busy}
                  onReady={setReady}
                />
              ) : (
                <>
                  <label htmlFor="statement-source">
                    {testWorkspace ? 'Fictional source file for checksum' : 'Source file for checksum'}
                  </label>
                  <input id="statement-source" name="source" type="file" required />
                </>
              )}
              <label htmlFor="statement-start">Statement start date</label>
              <input id="statement-start" name="start" type="date" required />
              <label htmlFor="statement-end">Statement end date</label>
              <input id="statement-end" name="end" type="date" required />
              <label htmlFor="statement-opening">Opening balance (USD)</label>
              <input id="statement-opening" name="opening" inputMode="decimal" maxLength={21} required />
              <label htmlFor="statement-closing">Closing balance (USD)</label>
              <input id="statement-closing" name="closing" inputMode="decimal" maxLength={21} required />
              <label htmlFor="statement-convention">Provider statement date convention</label>
              <input id="statement-convention" name="convention" maxLength={1000} required />
              <label htmlFor="statement-completeness">Completeness review</label>
              <input id="statement-completeness" name="completeness" maxLength={1000} required />
              {!csv && (
                <>
                  <label htmlFor="statement-rows">Statement rows</label>
                  <p id="statement-rows-help">
                    Enter up to {statementDraftRowLimit} rows, one date and signed dollar amount per line,
                    such as <code>2026-01-30, -12.50</code>. For a statement with no activity, leave the rows
                    empty.
                  </p>
                  <textarea
                    id="statement-rows"
                    name="rows"
                    aria-describedby="statement-rows-help"
                    rows={5}
                    maxLength={10000}
                  />
                </>
              )}
              <button type="submit" disabled={busy || (csv && !ready)}>
                Review statement
              </button>
            </fieldset>
          </form>
        </details>
      )}
      {pending && (
        <div className={styles.openingGroup}>
          {notice && <p role="status">{notice}</p>}
          <button type="button" disabled={busy} onClick={() => void lookup(pending, true)}>
            Check original save
          </button>
          {absent && context.statementCsv && context.writeState === 'ready' && (
            <details>
              <summary>Close this unused save reference</summary>
              <p>
                Only close the reference after checking the original. A late save will be blocked. An existing
                statement will be kept.
              </p>
              <form
                className={styles.openingGroup}
                onSubmit={(e) => {
                  e.preventDefault();
                  const reason = field(new FormData(e.currentTarget), 'reason');
                  if (reason) void lookup(pending, true, reason);
                  else setNotice('Enter the reason for closing this reference.');
                }}
              >
                <label htmlFor="statement-close-reason">Reason for closing the reference</label>
                <input id="statement-close-reason" name="reason" maxLength={1000} disabled={busy} required />
                <button type="submit" disabled={busy}>
                  Confirm and close unused reference
                </button>
              </form>
            </details>
          )}
          <details className="statement-evidence statement-original-reference">
            <summary>Save reference</summary>
            <p>
              <code>{displayReference(pending)}</code>
            </p>
          </details>
        </div>
      )}
      {preview && values && (
        <div className={styles.openingGroup}>
          <StatementComparison
            values={{
              ...preview.draft,
              rowCount: preview.draft.rows.length,
              signedRowsCents: String(values.rowTotal),
              statementDifferenceCents: String(values.difference),
            }}
            format={dollars}
          />
          <StatementEvidence values={preview.draft} />
          {preview.evidence ? (
            <details className="statement-details">
              <summary>Review mapped records</summary>
              <StatementFileRows {...preview.evidence} format={dollars} />
            </details>
          ) : (
            preview.draft.rows.length > 0 && (
              <details className="statement-details">
                <summary>Review entered rows</summary>
                <ul>
                  {preview.draft.rows.map((row) => (
                    <li key={row.id}>
                      {row.statementOn} {dollars(row.signedCents)}
                    </li>
                  ))}
                </ul>
              </details>
            )
          )}
          <button
            type="button"
            className={pending ? 'secondary' : undefined}
            disabled={
              busy ||
              !!(pending && !absent) ||
              storageError ||
              context.writeState !== 'ready' ||
              context.recoveryEpoch !== preview.reference.recoveryEpoch
            }
            onClick={() => void save()}
          >
            {pending ? 'Retry original save' : 'Stage reviewed statement'}
          </button>
          {!pending && (
            <button type="button" className="secondary" disabled={busy} onClick={() => setPreview(null)}>
              Discard review
            </button>
          )}
        </div>
      )}
      {!pending && !preview && (
        <details className="statement-details">
          <summary>Check a saved statement</summary>
          <form className={styles.openingGroup} onSubmit={lookupSaved}>
            <label htmlFor="statement-save-reference">Statement save reference</label>
            <input
              id="statement-save-reference"
              name="reference"
              required
              minLength={110}
              maxLength={110}
              spellCheck={false}
              autoCapitalize="none"
            />
            <button type="submit" className="secondary" disabled={busy}>
              Check saved statement
            </button>
          </form>
        </details>
      )}
      {!pending && notice && <p role="status">{notice}</p>}
    </section>
  );
}
