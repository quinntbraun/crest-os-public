import { useEffect, useRef, useState } from 'react';
import type { CsvMapping, CsvReview } from '../../../bookkeeping/statement-csv-contract';
import { financeAccounts } from '../../../client/finance-accounts';
import type { FinanceAccountContext } from '../../../client/finance-accounts';
import {
  chooseStatementRepeats,
  mapStatementFile,
  readStatementFile,
  reviewedStatement,
  statementByteLimit,
  StatementFileError,
} from '../../../client/statement-file';
import type {
  CsvIssue,
  MappedStatement,
  StatementFile,
  StatementFileReview,
} from '../../../client/statement-file';
import { StatementFileMapping } from './statement-file-mapping';
import { StatementFileRows, StatementIssues } from './statement-file-rows';
import styles from './statement-file.module.css';

type Props = {
  context: FinanceAccountContext;
  channelId: string;
  format: (value: string) => string;
  disabled: boolean;
  onReady: (value: StatementFileReview | null) => void;
};
export function StatementFileEditor({ context, channelId, format, disabled, onReady }: Props) {
  const [file, setFile] = useState<StatementFile | null>(null);
  const [mapped, setMapped] = useState<MappedStatement | null>(null);
  const [repeats, setRepeats] = useState(new Map<number, number | null>());
  const [review, setReview] = useState<CsvReview | null>(null);
  const [decisions, setDecisions] = useState(new Map<number, string>());
  const [approved, setApproved] = useState(false);
  const [notice, setNotice] = useState('');
  const [issues, setIssues] = useState<CsvIssue[]>([]);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function invalidate() {
    onReady(null);
    setApproved(false);
    setNotice('');
    setIssues([]);
  }
  function reset() {
    invalidate();
    setMapped(null);
    setRepeats(new Map());
    setReview(null);
    setDecisions(new Map());
  }
  function showError(error: unknown) {
    setNotice(
      error instanceof StatementFileError
        ? error.message
        : 'Check the file and mapped values, then try again.',
    );
    setIssues(error instanceof StatementFileError ? error.issues : []);
  }
  async function select(source: File | undefined) {
    request.current?.abort();
    reset();
    setFile(null);
    setBusy(false);
    if (!source) return;
    if (!source.size || source.size > statementByteLimit) {
      setNotice('Choose a nonempty UTF-8 CSV up to 10 MB.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const value = await readStatementFile(await source.arrayBuffer());
      if (!controller.signal.aborted) setFile(value);
    } catch (error) {
      if (!controller.signal.aborted) showError(error);
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false);
        request.current = null;
      }
    }
  }
  function preview(provider: string, mapping: CsvMapping) {
    if (!file) return;
    reset();
    try {
      setMapped(mapStatementFile(file, provider, mapping));
    } catch (error) {
      showError(error);
    }
  }
  function repeat(record: number, value: string) {
    if (!mapped) return;
    invalidate();
    const next = new Map(repeats);
    if (value) next.set(record, value === 'distinct' ? null : Number(value));
    else next.delete(record);
    setRepeats(next);
    setMapped(chooseStatementRepeats(mapped.input, next));
  }
  async function compare() {
    if (!file || !mapped || mapped.issues.length || !channelId || request.current) return;
    invalidate();
    setReview(null);
    setDecisions(new Map());
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const result = await financeAccounts.reviewStatementFile(
        context,
        channelId,
        file.fileSha256,
        mapped.input,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setReview(result);
    } catch {
      if (!controller.signal.aborted)
        setNotice('Crest could not compare this file. Verify the account and try again.');
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false);
        request.current = null;
      }
    }
  }
  function approve(checked: boolean) {
    invalidate();
    if (!checked || !mapped || !review || !file) return;
    try {
      const evidence = reviewedStatement(mapped.input, review, decisions);
      onReady({ fileSha256: file.fileSha256, evidence });
      setApproved(true);
    } catch (error) {
      showError(error);
    }
  }
  const blocked = review?.matches.find((m) => m.kind === 'conflict' || m.total > m.options.length);
  const pending = review?.matches.filter((m) => m.kind === 'check' && !decisions.get(m.record));
  return (
    <div className={styles.editor} aria-busy={busy}>
      <label htmlFor="statement-csv">Statement CSV</label>
      <input
        id="statement-csv"
        type="file"
        accept=".csv,text/csv"
        required
        disabled={disabled || !channelId}
        onChange={(e) => void select(e.target.files?.[0])}
      />
      <p className="field-help">
        {!channelId ? 'Choose the account first. ' : ''}UTF-8 with column headings, up to 250 records and 10
        MB. Keep the original file in secure storage.
      </p>
      {file && (
        <StatementFileMapping file={file} disabled={busy || disabled} preview={preview} reset={reset} />
      )}
      {busy && <p role="status">{file ? 'Checking saved activity…' : 'Reading the statement…'}</p>}
      {mapped && file && (
        <fieldset className={styles.mapping} disabled={busy || disabled}>
          <legend>{review ? 'Compare saved activity' : 'Review mapped records'}</legend>
          {review?.retainedStatementId ? (
            <p role="alert">
              This file is already saved for the account. Statement <code>{review.retainedStatementId}</code>
            </p>
          ) : (
            <>
              {review && (
                <p role="status">
                  {review.matches.length === 0
                    ? 'No matching activity was found.'
                    : review.matches.length + ' records match earlier activity by ID or by date and amount.'}
                </p>
              )}
              {blocked && (
                <p role="alert">
                  Record {blocked.record}{' '}
                  {blocked.kind === 'conflict'
                    ? 'conflicts with a saved transaction. Verify the provider and transaction ID.'
                    : 'has too many possible matches. Use an export with transaction IDs.'}
                </p>
              )}
              <StatementFileRows
                key={review?.reviewSha256 ?? 'local'}
                input={mapped.input}
                format={format}
                local={
                  !review
                    ? { repeated: mapped.possibleDuplicates, choices: repeats, onRepeat: repeat }
                    : undefined
                }
                prior={
                  review
                    ? {
                        matches: review.matches,
                        decisions,
                        onDecision: (n, v) => {
                          invalidate();
                          setDecisions(new Map(decisions).set(n, v));
                        },
                      }
                    : undefined
                }
              />
              <StatementIssues issues={mapped.issues} />
              {!review ? (
                <button type="button" disabled={!!mapped.issues.length} onClick={() => void compare()}>
                  Compare with saved activity
                </button>
              ) : (
                <>
                  {!!pending?.length && (
                    <p role="status">
                      Decide whether record {pending[0]!.record} is a separate transaction. {pending.length}{' '}
                      left to check.
                    </p>
                  )}
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      invalidate();
                      setReview(null);
                    }}
                  >
                    Change repeated records
                  </button>
                  {!blocked && (
                    <label className={styles.check}>
                      <input
                        type="checkbox"
                        required
                        disabled={!!pending?.length}
                        checked={approved}
                        onChange={(e) => approve(e.target.checked)}
                      />
                      I verified the signs, included rows, exclusions and links to earlier transactions.
                    </label>
                  )}
                </>
              )}
            </>
          )}
        </fieldset>
      )}
      {notice && <p role="alert">{notice}</p>}
      <StatementIssues issues={issues} />
    </div>
  );
}
