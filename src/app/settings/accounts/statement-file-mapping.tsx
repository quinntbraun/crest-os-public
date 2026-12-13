import { useState } from 'react';
import type { MouseEvent } from 'react';
import { csvEntryStates } from '../../../bookkeeping/statement-csv-contract';
import type { CsvMapping } from '../../../bookkeeping/statement-csv-contract';
import type { StatementFile } from '../../../client/statement-file';
import { statusText } from './statement-file-rows';
import styles from './statement-file.module.css';

type Props = {
  file: StatementFile;
  disabled: boolean;
  reset: () => void;
  preview: (provider: string, mapping: CsvMapping) => void;
};
export function StatementFileMapping({ file, disabled, reset, preview }: Props) {
  const [mode, setMode] = useState<CsvMapping['mode']>('signed');
  const [status, setStatus] = useState('');
  const separate = mode === 'separate';
  function read(event: MouseEvent<HTMLButtonElement>) {
    const form = new FormData(event.currentTarget.form!);
    const value = (key: string) => String(form.get('csv-' + key) ?? '').trim();
    const label = (key: string) => (status ? value(key) || null : null);
    preview(value('provider'), {
      version: 1,
      columns: file.headers.length,
      date: Number(value('date')),
      order: value('order') as CsvMapping['order'],
      mode,
      amount: Number(value('amount')),
      credit: separate ? Number(value('credit')) : null,
      external: Number(value('external')) || null,
      status: Number(status) || null,
      booked: label('booked'),
      pending: label('pending'),
      reversed: label('reversed'),
      metadata: label('metadata'),
    });
  }
  const column = (key: string, name: string, empty = 'Choose a column') => (
    <label>
      {name}
      <select
        name={'csv-' + key}
        required={empty === 'Choose a column'}
        onChange={
          key === 'status'
            ? (e) => {
                setConfirmed(false);
                setStatus(e.target.value);
              }
            : undefined
        }
      >
        <option value="">{empty}</option>
        {file.headers.map((header, i) => (
          <option key={i} value={i + 1}>
            {i + 1}. {header}
          </option>
        ))}
      </select>
    </label>
  );
  const [confirmed, setConfirmed] = useState(false);
  return (
    <fieldset disabled={disabled} className={styles.mapping} onChange={reset}>
      <legend>Map the statement columns</legend>
      <p>
        {file.records.length} records · {file.headers.length} columns. Only the mapped values and file
        checksum go to Crest.
      </p>
      <label>
        Provider name
        <input
          name="csv-provider"
          required
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          maxLength={48}
          placeholder="e.g. main-bank"
        />
      </label>
      <p className="field-help">
        Use the same lowercase name for each export from this provider. Leave account and card numbers out.
      </p>
      <div className={styles.columns}>
        {column('date', 'Posting date')}
        <label>
          Date order
          <select name="csv-order" required>
            <option value="">Choose a date order</option>
            <option value="iso">Year-month-day</option>
            <option value="mdy">Month/day/year</option>
            <option value="dmy">Day/month/year</option>
          </select>
        </label>
        <label>
          Amount format
          <select value={mode} onChange={(e) => setMode(e.target.value as CsvMapping['mode'])}>
            <option value="signed">Positive means money in</option>
            <option value="inverted">Positive means money out</option>
            <option value="separate">Separate debits and credits</option>
          </select>
        </label>
        {column('amount', separate ? 'Debit (money out)' : 'Amount in USD')}
        {separate && column('credit', 'Credit (money in)')}
        {column('external', 'Provider transaction ID', 'No transaction ID')}
        {column('status', 'Transaction status', 'No status column')}
      </div>
      {status ? (
        <>
          <p>
            Copy the exact status labels from the file. Leave unused types blank. Reversals must have their
            own balance change. Use information only for notices with zero movement.
          </p>
          <div className={styles.columns}>
            {csvEntryStates.map((state) => (
              <label key={state}>
                {statusText[state]} label
                <input
                  name={'csv-' + state}
                  maxLength={40}
                  required={state === 'booked'}
                  autoComplete="off"
                  autoCapitalize="none"
                />
              </label>
            ))}
          </div>
        </>
      ) : (
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={confirmed}
            required
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          I checked the file and every row is booked activity.
        </label>
      )}
      <button type="button" className="secondary" disabled={!status && !confirmed} onClick={read}>
        Preview mapped records
      </button>
    </fieldset>
  );
}
