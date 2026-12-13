'use client';

import {useState} from 'react';
import {incomeDollars} from '../../../client/income-statement';
import type {IncomeSummary} from '../../../client/income-statement';
import {IncomePostings} from './income-postings';
import styles from './income.module.css';

const pageSize = 25;

export function IncomeAccounts({summary, onDenied}: {summary: IncomeSummary; onDenied: () => void}) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(0);
  const section = summary.sections.find(item => item.key === category);
  const accounts = section?.rows ?? summary.report.rows;
  const start = page * pageSize;
  const end = Math.min(start + pageSize, accounts.length);
  if (summary.report.rows.length === 0) return null;

  // Render one page only while the native disclosure is open. The source is
  // the checked snapshot in memory, so paging cannot mix observations.
  return <details className={styles.accounts} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Account details ({summary.report.rows.length})</summary>
    {open && <>
      <label>Income statement category
        <select value={category} onChange={event => {
          setCategory(event.currentTarget.value);
          setPage(0);
        }}>
          <option value="">All accounts</option>
          {summary.sections.filter(item => item.rows.length > 0).map(item =>
            <option key={item.key} value={item.key}>{item.label} ({item.rows.length})</option>)}
        </select>
      </label>
      <p role="status">
        Accounts {start + 1}–{end} of {accounts.length} · {section?.label ?? 'All accounts'} ·
        {' '}{incomeDollars(section?.total ?? summary.netIncome)} across all pages
      </p>
      <section aria-label="Contributing accounts">
        <ul className={styles.entries} key={category}>
          {accounts.slice(start, end).map(row => <li key={row.accountId}>
            <strong>{row.code} · {row.name}{!row.active && ' (Archived)'}</strong>
            <dl>
              <div><dt>Contribution</dt><dd>{incomeDollars(BigInt(row.incomeCents))}</dd></div>
              <div><dt>Debits</dt><dd>{incomeDollars(BigInt(row.debitCents))}</dd></div>
              <div><dt>Credits</dt><dd>{incomeDollars(BigInt(row.creditCents))}</dd></div>
            </dl>
            {summary.report.schemaVersion >= 3 &&
              <IncomePostings report={summary.report} account={row} onDenied={onDenied}/>}
          </li>)}
        </ul>
      </section>
      {accounts.length > pageSize && <div className="actions">
        <button type="button" className="secondary" disabled={page === 0}
          onClick={() => setPage(page - 1)}>Previous accounts</button>
        <button type="button" className="secondary" disabled={end === accounts.length}
          onClick={() => setPage(page + 1)}>Next accounts</button>
      </div>}
    </>}
  </details>;
}
