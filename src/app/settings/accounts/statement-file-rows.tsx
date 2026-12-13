import { useState } from 'react';
import type { ReactNode } from 'react';
import { csvActive, csvEntryStates } from '../../../bookkeeping/statement-csv-contract';
import type { CsvInput, CsvLink, CsvMatch, CsvTarget } from '../../../bookkeeping/statement-csv-contract';
import type { CsvIssue } from '../../../client/statement-file';
import { downloadFinanceHistory } from '../../../client/finance-accounts';
import styles from './statement-file.module.css';

export const statusText = {
  booked: 'Booked',
  pending: 'Pending',
  reversed: 'Reversal',
  metadata: 'Information only',
};
const amountText = {
  signed: 'Signed balance change',
  inverted: 'Inverted sign',
  separate: 'Debit and credit',
};
const dateText = { iso: 'YYYY-MM-DD', mdy: 'MM/DD/YYYY', dmy: 'DD/MM/YYYY' };
const pageSize = 10;
type RowControls = {
  repeated: ReadonlyMap<number, number[]>;
  choices: ReadonlyMap<number, number | null>;
  onRepeat: (record: number, value: string) => void;
};
type PriorControls = {
  matches: CsvMatch[];
  decisions: ReadonlyMap<number, string>;
  onDecision: (record: number, value: string) => void;
};
type Props = {
  input: CsvInput;
  format: (value: string) => string;
  links?: CsvLink[];
  reviewSha256?: string;
  local?: RowControls | undefined;
  prior?: PriorControls | undefined;
};
export function StatementIssues({ issues }: { issues: CsvIssue[] }) {
  if (!issues.length) return null;
  return (
    <div className={styles.issues}>
      <p role="alert">
        {issues.length === 1 ? 'One record needs review.' : issues.length + ' records need review.'}
      </p>
      <ul>
        {issues.slice(0, 5).map(({ record, reason }, i) => (
          <li key={i}>
            Record {record} · {reason}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="secondary"
        onClick={() =>
          downloadFinanceHistory('crest-statement-issues.csv', [
            ['Record', 'Reason'],
            ...issues.map(({ record, reason }) => [String(record), reason]),
          ])
        }
      >
        Download all issues (CSV)
      </button>
    </div>
  );
}

function SavedMatch({ match, prior }: { match: CsvMatch; prior: PriorControls }) {
  const { record, kind, total, options } = match;
  if (kind === 'conflict')
    return <strong>Transaction ID conflicts with an earlier entry. Check the provider file.</strong>;
  if (total > options.length)
    return <strong>{total} possible matches. Use an export with transaction IDs.</strong>;
  const label = ({ statementId, id, sourceRow }: CsvTarget) =>
    'Statement ' +
    statementId.slice(0, 8) +
    ' · ' +
    (sourceRow ? 'record ' + sourceRow : 'manual row') +
    ' · ' +
    id.slice(0, 8);
  return (
    <>
      {kind === 'same' ? (
        <strong>Same provider transaction · {label(options[0]!)}</strong>
      ) : (
        <label>
          Earlier activity for record {record}
          <select
            value={prior.decisions.get(record) ?? ''}
            onChange={(e) => prior.onDecision(record, e.target.value)}
          >
            <option value="">Check equal amounts on this date</option>
            <option value="distinct">Separate transaction</option>
            {options.map((option) => (
              <option value={option.id} key={option.id}>
                {label(option)}
              </option>
            ))}
          </select>
        </label>
      )}
      <details>
        <summary>Earlier references</summary>
        {options.map((option) => (
          <p key={option.id}>
            {label(option)}
            <br />
            Statement <code>{option.statementId}</code>
            <br />
            Row <code>{option.id}</code>
          </p>
        ))}
      </details>
    </>
  );
}
export function StatementFileRows({ input, format, links = [], local, prior, reviewSha256 }: Props) {
  const { provider, mapping, entries } = input;
  const [page, setPage] = useState(0);
  const first = page * pageSize;
  const matched = new Map(prior?.matches.map((match) => [match.record, match]));
  const linked = new Map(links.map((link) => [link.record, link]));
  const active = entries.filter(csvActive);
  const total = active.reduce((sum, row) => sum + BigInt(row.signedCents), 0n);
  const go = (next: number) => setPage(next);
  function download() {
    downloadFinanceHistory('crest-statement-records.csv', [
      [
        'Provider',
        'Record',
        'Date',
        'USD cents',
        'State',
        'Provider ID',
        'Included',
        'Repeat of',
        'Prior statement',
        'Prior row',
        'Decision',
      ],
      ...entries.map((entry, i) => {
        const link = linked.get(i + 2);
        return [
          provider,
          String(i + 2),
          entry.statementOn,
          BigInt(entry.signedCents),
          entry.state,
          entry.externalId ?? '',
          csvActive(entry) ? 'yes' : 'no',
          String(entry.repeatOf ?? ''),
          link?.statementId ?? '',
          link?.id ?? '',
          link ? (link.id ? 'Same' : 'Separate') : csvActive(entry) ? '' : 'Excluded',
        ];
      }),
    ]);
  }
  return (
    <div className={styles.rows}>
      <div className={styles.summary}>
        <div>
          <strong>{format(String(total))}</strong> balance change
        </div>
        <span>
          {active.length} included · {entries.length - active.length} excluded · {entries.length} total
        </span>
      </div>
      <details>
        <summary>Mapped columns and status values</summary>
        <p>
          {provider} · {mapping.columns} source columns
        </p>
        <p>
          Date {mapping.date} ({dateText[mapping.order]}) · {amountText[mapping.mode]} {mapping.amount}
          {mapping.credit ? ' and ' + mapping.credit : ''}
        </p>
        <p>
          Transaction ID {mapping.external ?? 'omitted'} · Status {mapping.status ?? 'confirmed booked'}
        </p>
        {mapping.status !== null && (
          <ul>
            {csvEntryStates.map(
              (state) =>
                mapping[state] && (
                  <li key={state}>
                    {statusText[state]} · {mapping[state]}
                  </li>
                ),
            )}
          </ul>
        )}
        {reviewSha256 && (
          <p>
            Review SHA-256 <code>{reviewSha256}</code>
          </p>
        )}
      </details>
      <p className="field-help">
        The heading is record 1. Only booked activity and confirmed reversals change the balance.
      </p>
      {entries.length > pageSize && (
        <div className={styles.pager}>
          <button type="button" className="secondary" disabled={!page} onClick={() => go(page - 1)}>
            Previous records
          </button>
          <span role="status">
            {first + 2}–{Math.min(first + pageSize, entries.length) + 1}
          </span>
          <button
            type="button"
            className="secondary"
            disabled={first + pageSize >= entries.length}
            onClick={() => go(page + 1)}
          >
            Next records
          </button>
        </div>
      )}
      <ol className={styles.list} start={first + 2}>
        {entries.slice(first, first + pageSize).map((row, i) => {
          const record = first + i + 2;
          const similar = local?.repeated.get(record);
          const previous = matched.get(record);
          const saved = linked.get(record);
          let decision: ReactNode = null;
          if (local && similar) {
            const choice = local.choices.get(record);
            decision = (
              <label>
                Repeated values in record {record}
                <select
                  value={choice === null ? 'distinct' : String(row.repeatOf ?? '')}
                  onChange={(e) => local.onRepeat(record, e.target.value)}
                >
                  <option value="">Review identical records</option>
                  {(!row.externalId || !['booked', 'reversed'].includes(row.state)) && (
                    <option value="distinct">Separate entry</option>
                  )}
                  {similar.map((n) => (
                    <option key={n} value={n}>
                      Repeat of record {n}
                    </option>
                  ))}
                </select>
              </label>
            );
          } else if (prior && previous) decision = <SavedMatch match={previous} prior={prior} />;
          return (
            <li key={row.id}>
              <div className={styles.top}>
                <span>
                  Record {record} · <time dateTime={row.statementOn}>{row.statementOn}</time>
                </span>
                <strong>{format(row.signedCents)}</strong>
              </div>
              <div>
                {statusText[row.state]}
                {row.externalId && (
                  <>
                    {' '}
                    · <code>{row.externalId}</code>
                  </>
                )}
                {row.repeatOf ? ' · Repeat of record ' + row.repeatOf : !csvActive(row) ? ' · Excluded' : ''}
              </div>
              {saved &&
                (saved.id ? (
                  <small>
                    Linked to statement {saved.statementId} · row {saved.id}
                  </small>
                ) : (
                  <small>Reviewed as separate</small>
                ))}
              {decision}
            </li>
          );
        })}
      </ol>
      <button type="button" className="secondary" onClick={download}>
        Download mapped records (CSV)
      </button>
    </div>
  );
}
