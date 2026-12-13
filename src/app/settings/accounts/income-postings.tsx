'use client';

import {useEffect, useRef, useState} from 'react';
import {AuthenticationError} from '../../../client/authentication';
import {financeAccounts, OpeningReportChanged} from '../../../client/finance-accounts';
import {incomePostingPages, IncomePostingsChanged} from '../../../client/income-postings';
import type {IncomePostingPage} from '../../../client/income-postings';
import {incomeDollars} from '../../../client/income-statement';
import type {IncomeReport} from '../../../client/income-statement';
import {journalSourceLabel} from '../../../client/opening-ledger-export';
import styles from './income.module.css';

type Props = {
  report: IncomeReport;
  account: IncomeReport['rows'][number];
  onDenied: () => void;
};

type Review = {
  controller: AbortController;
  pages: ReturnType<typeof incomePostingPages>;
};

export function IncomePostings({report, account, onDenied}: Props) {
  const active = useRef<Review | null>(null);
  const [page, setPage] = useState<IncomePostingPage | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => () => active.current?.controller.abort(), []);

  function close() {
    active.current?.controller.abort();
    active.current = null;
    setMessage('');
    setPage(null);
    setBusy(false);
  }

  function startReview(): Review {
    const controller = new AbortController();
    const {signal} = controller;
    const pages = incomePostingPages(report, account, async (after, hash) => {
      const context = await financeAccounts.context(signal);
      signal.throwIfAborted();
      if (context.businessId !== report.businessId || !context.openingPostedReports || !context.recordedIncomeStatement) {
        throw new AuthenticationError('denied');
      }
      return financeAccounts.readOpeningJournal(context, report.throughOn, account.accountId, after, hash, signal);
    }, signal);
    return {controller, pages};
  }

  async function next() {
    if (busy) return;
    const review = active.current ??= startReview();
    setBusy(true);
    setMessage('Checking journal entries…');
    setPage(null);
    try {
      const result = await review.pages.next();
      if (review.controller.signal.aborted || result.done) return;
      setPage(result.value);
      setMessage(result.value.more
        ? 'More journal pages remain. Check the last page to compare totals.'
        : 'Debits and credits match this account for the selected dates.');
    } catch (error) {
      if (review.controller.signal.aborted) return;
      active.current = null;
      if (error instanceof AuthenticationError && error.kind === 'denied') return onDenied();
      setMessage(error instanceof OpeningReportChanged || error instanceof IncomePostingsChanged
        ? 'The journal and statement could not be matched. Reload the income statement.'
        : 'Journal entries could not be checked. Try again.');
    } finally {
      if (!review.controller.signal.aborted) setBusy(false);
    }
  }

  return <div className={styles.postings}>
    <div className="actions">
      {!page && !busy && <button type="button" className="secondary" aria-label={'Check postings for ' + account.code}
        onClick={() => void next()}>Check postings</button>}
      {page?.more && <button type="button" className="secondary" onClick={() => void next()}>Next journal page</button>}
      {(page || busy) && <button type="button" className="secondary" onClick={close}>Close postings</button>}
    </div>
    <p role="status">{message}</p>
    {page && <section aria-label={'Journal entries for ' + account.code}>
      {page.lines.length === 0 && <p>No entries for these dates on this page.</p>}
      {page.lines.map(line => <article key={line.lineId}>
        <strong>{journalSourceLabel(line.source)}</strong>
        <time dateTime={line.effectiveOn}>{line.effectiveOn}</time>
        {line.debitCents !== '0' ? 'Debit ' + incomeDollars(BigInt(line.debitCents))
          : 'Credit ' + incomeDollars(BigInt(line.creditCents))}
        <small>Source {line.source.id}</small>
      </article>)}
      <small>Journal checked <time dateTime={page.observedAt}>
        {new Date(page.observedAt).toLocaleString('en-US', {
          dateStyle: 'medium', timeStyle: 'short', timeZone: report.timeZone,
        })}
      </time> · {report.timeZone}</small>
    </section>}
  </div>;
}
