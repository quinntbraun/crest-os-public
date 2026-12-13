'use client';
import { useState } from 'react';
import { customerDate } from '../../customer/customer-contract';

export function handoffCommand(
  pin: string,
  from: string,
  through: string,
  asOf: string,
  recordsOnly: boolean,
) {
  if (
    !/^[a-f0-9]{64}$/.test(pin) ||
    ![from, through, asOf].every(customerDate) ||
    from < '1900-01-01' ||
    through < from ||
    asOf < through
  )
    return null;
  const folders = '../crest-private/';
  return [
    'npm run reports:handoff -- build',
    folders + 'records',
    pin,
    folders + 'accountant-' + asOf,
    from,
    through,
    asOf,
    recordsOnly ? '--records-only' : '--originals ' + folders + 'originals',
  ].join(' ');
}

export function AccountantHandoff({ pin }: { pin: string }) {
  const [from, setFrom] = useState(''),
    [through, setThrough] = useState(''),
    [date, setDate] = useState('');
  const [split, setSplit] = useState(false),
    [recordsOnly, setRecordsOnly] = useState(false);
  const [feedback, setFeedback] = useState<{ command: string; ok: boolean } | null>(null);
  const asOf = split ? date : through;
  const command = handoffCommand(pin, from, through, asOf, recordsOnly);
  if (!/^[a-f0-9]{64}$/.test(pin)) return null;
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback({ command: value, ok: true });
    } catch {
      setFeedback({ command: value, ok: false });
    }
  }
  return (
    <details className="export-inventory">
      <summary>Prepare an accountant package</summary>
      <p>
        Choose a period for the ledger and income statement. The balance sheet, open invoices, customer funds
        and payables use the cutoff date.
      </p>
      <div className="handoff-dates">
        <label>
          Period start
          <input
            type="date"
            required
            min="1900-01-01"
            max={through || '9999-12-31'}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Period end
          <input
            type="date"
            required
            min={from || '1900-01-01'}
            max="9999-12-31"
            value={through}
            onChange={(e) => setThrough(e.target.value)}
          />
        </label>
      </div>
      <label className="handoff-pick">
        <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} />
        Use a later cutoff for balances
      </label>
      {split && (
        <label>
          Balances as of
          <input
            type="date"
            required
            min={through || '1900-01-01'}
            max="9999-12-31"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      )}
      <label className="handoff-pick">
        <input type="checkbox" checked={recordsOnly} onChange={(e) => setRecordsOnly(e.target.checked)} />
        Exclude original documents
      </label>
      <p className="field-help">
        {!command && from && through && asOf
          ? 'Check the date order. The cutoff must fall on or after the period end.'
          : 'Use dates through the business day of this snapshot. Later dates will be refused.'}
      </p>
      <h4>Finish on a private computer</h4>
      <ol>
        <li>
          Save the manifest and every numbered ZIP together in the <code>../crest-private/records</code> folder.
        </li>
        {!recordsOnly && (
          <li>
            Save all original batches in <code>../crest-private/originals</code>. Only finance documents enter
            the package.
          </li>
        )}
        <li>
          Run the command from the Crest OS tools directory. Keep the folders encrypted and outside shared
          storage.
        </li>
        <li>
          Open <strong>statements.pdf</strong> and check Coverage in the workbook. The evidence includes
          financial history outside your period. Review private details before sharing.
        </li>
      </ol>
      {command && (
        <>
          <code className="handoff-command">{command}</code>
          <div className="export-actions">
            <button className="secondary" type="button" onClick={() => void copy(command)}>
              Copy build command
            </button>
          </div>
        </>
      )}
      <p role="status" className="field-help">
        {feedback && feedback.command === command
          ? feedback.ok
            ? 'Command copied. No files were sent.'
            : 'Copy the command from the text above.'
          : 'The package includes Excel, PDF and exact CSV files. Nothing is sent automatically.'}
      </p>
    </details>
  );
}
