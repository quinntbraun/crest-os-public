'use client';

import {useEffect, useRef, useState} from 'react';
import {AuthenticationError} from '../../../client/authentication';
import {downloadFinanceHistory, financeAccounts} from '../../../client/finance-accounts';
import {incomeDollars, incomePdf, summarizeIncome} from '../../../client/income-statement';
import type {IncomeSummary} from '../../../client/income-statement';
import {incomeDetailCsv} from '../../../client/income-detail-csv';
import {incomePeriod, incomePeriods} from '../../../client/income-period';
import type {IncomePeriod} from '../../../client/income-period';
import incomeStyles from './income.module.css';
import {ReportPdfDownload} from '../../report-pdf-download';
import {ReportCsvDownload} from '../../report-csv-download';
import {FinancialReportHeader} from './financial-report-header';
import {IncomeAccounts} from './income-accounts';
import {ReportReadingSummary} from './report-reading-summary';
import styles from './screen.module.css';

const dateFormat = new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeZone: 'UTC'});
const displayDate = (date: string) => dateFormat.format(new Date(date + 'T12:00:00Z'));

type Props = {
  businessId: string;
  pdfAvailable?: boolean;
  initialFrom?: string;
  initialThrough?: string;
  onDatesChange?: (from: string, through: string) => void;
  onAccessDenied?: () => void;
};

function IncomeDownloads({summary, protectedDownloads}: {summary: IncomeSummary; protectedDownloads: boolean}) {
  function downloadLegacyStatement() {
    const {schemaVersion, fromOn, throughOn} = summary.report;
    const prefix = schemaVersion >= 3 ? 'crest-income-' : 'crest-fictional-income-';
    downloadFinanceHistory(prefix + fromOn + '-to-' + throughOn + '.csv', incomeDetailCsv(summary, 'income').rows);
  }

  if (!protectedDownloads) {
    return <button type="button" className="secondary" onClick={downloadLegacyStatement}>
      Download income statement CSV
    </button>;
  }
  return <>
    <ReportCsvDownload reportName="income statement" label="Download income statement CSV"
      createReport={() => incomeDetailCsv(summary, 'income')}/>
    <ReportPdfDownload reportName="income statement" available label="Income PDF"
      createReport={() => incomePdf(summary, 'income')}/>
    <ReportCsvDownload reportName="revenue and other income" label="Revenue CSV"
      createReport={() => incomeDetailCsv(summary, 'revenue')}/>
    <ReportPdfDownload reportName="revenue and other income" available label="Revenue PDF"
      createReport={() => incomePdf(summary, 'revenue')}/>
    <ReportCsvDownload reportName="recorded expenses" label="Expenses CSV"
      createReport={() => incomeDetailCsv(summary, 'expenses')}/>
    <ReportPdfDownload reportName="recorded expenses" available label="Expenses PDF"
      createReport={() => incomePdf(summary, 'expenses')}/>
  </>;
}

function IncomeHeader({summary, protectedDownloads}: {summary: IncomeSummary; protectedDownloads: boolean}) {
  const {report, coverage, basis, netIncome} = summary;
  return <FinancialReportHeader
    period={<>Income statement · <time dateTime={report.fromOn}>{displayDate(report.fromOn)}</time>
      {report.fromOn !== report.throughOn && <> to <time dateTime={report.throughOn}>{displayDate(report.throughOn)}</time></>}
    </>}
    timeZone={report.timeZone} observedAt={report.observedAt} scopeLabel="Coverage incomplete"
    coverage={coverage} basis={basis}
    details={<>
      {report.coverageStart && <p className="field-help">First recorded posting {report.coverageStart}.</p>}
      <p className={styles.reportAmount}>
        <span>Recorded-book net income</span> <strong>{incomeDollars(netIncome)}</strong>
      </p>
    </>}
    action={<IncomeDownloads summary={summary} protectedDownloads={protectedDownloads}/>}
  />;
}

function IncomeTotals({summary, onDenied}: {summary: IncomeSummary; onDenied: () => void}) {
  return <>
    <div className={styles.balanceScroll} tabIndex={0} role="region" aria-label="Income and expense totals">
      <table className={styles.balanceTable}>
        <thead><tr><th scope="col">Category</th><th scope="col">Amount</th></tr></thead>
        <tbody>
          {summary.sections.map(({key, label, total}) =>
            <tr key={key}><th scope="row">{label}</th><td>{incomeDollars(total)}</td></tr>)}
        </tbody>
        <tfoot>
          <tr><th scope="row">Recorded-book net income</th><td>{incomeDollars(summary.netIncome)}</td></tr>
        </tfoot>
      </table>
    </div>
    <p className="field-help">
      Net service revenue <strong>{incomeDollars(summary.netService)}</strong> after discounts and returns.
      {' '}Revenue and other income <strong>{incomeDollars(summary.revenue)}</strong> less recorded expenses
      {' '}<strong>{incomeDollars(summary.expenses)}</strong> gives recorded-book net income.
    </p>
    <IncomeAccounts summary={summary} onDenied={onDenied}/>
    {summary.report.schemaVersion < 3 &&
      <p className="field-help">To review individual postings, open Journal entries in the trial balance.</p>}
  </>;
}

export function RecordedIncomeStatement({
  businessId, initialFrom = '', initialThrough = '', onDatesChange, onAccessDenied, pdfAvailable = false,
}: Props) {
  const [from, setFrom] = useState(initialFrom);
  const [through, setThrough] = useState(initialThrough);
  const [summary, setSummary] = useState<IncomeSummary | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);

  function clear() {
    active.current?.abort();
    active.current = null;
    setSummary(null);
    setMessage('');
    setBusy(false);
  }

  useEffect(() => {
    const hidden = () => { if (document.visibilityState === 'hidden') clear(); };
    window.addEventListener('pagehide', clear);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      active.current?.abort();
      window.removeEventListener('pagehide', clear);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);

  function setDates(first: string, last: string) {
    setFrom(first);
    setThrough(last);
    onDatesChange?.(first, last);
  }

  async function load(preset?: IncomePeriod) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const {signal} = controller;
    setSummary(null);
    setBusy(true);
    setMessage('Checking the posted ledger…');
    try {
      const context = await financeAccounts.context(signal);
      if (signal.aborted) return;
      if (context.businessId !== businessId || !context.recordedIncomeStatement) throw Error();
      let first = from, last = through;
      if (preset) {
        // Finance context has no time zone. For a first shortcut use the
        // authorized ledger's business clock. Never fall back to the device zone.
        const clock = summary?.report ?? (context.openingPostedReports
          ? await financeAccounts.readOpeningTrialBalance(context, null, signal)
          : await financeAccounts.readTrialBalance(context, null, signal));
        if (signal.aborted) return;
        const now = summary ? new Date() : new Date(clock.observedAt);
        const range = incomePeriod(preset, clock.timeZone, now);
        first = range.fromDate;
        last = range.throughDate;
        setDates(first, last);
      }
      const result = await financeAccounts.readRecordedIncomeStatement(context, first, last, signal);
      if (signal.aborted) return;
      if (preset) {
        const verified = incomePeriod(preset, result.timeZone, new Date(result.observedAt));
        if (verified.fromDate !== first || verified.throughDate !== last) {
          setDates(verified.fromDate, verified.throughDate);
          setMessage('The business date changed. Review the updated dates and load the statement again.');
          return;
        }
      }
      setSummary(summarizeIncome(result));
      setMessage(result.rows.length ? 'Recorded income loaded.' : 'No income or expense was posted for these dates.');
    } catch (error) {
      if (signal.aborted) return;
      const denied = error instanceof AuthenticationError && error.kind === 'denied';
      if (denied) onAccessDenied?.();
      setMessage(denied ? 'Sign in again to review the income statement.'
        : 'Crest could not verify the income statement. Check the dates and try again.');
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  return <details className="review-card" open onToggle={event => {
    if (event.target === event.currentTarget && !event.currentTarget.open) clear();
  }}>
    <summary>Income statement</summary>
    <section aria-label="Recorded income statement" aria-busy={busy} className="trial-balance">
      {!summary && <p>Load recorded income and expenses for the selected dates. The report shows its source coverage.</p>}
      <ReportReadingSummary snapshot={summary} loading={busy && !summary}>
        {summary && <IncomeHeader summary={summary} protectedDownloads={pdfAvailable}/>}
      </ReportReadingSummary>
      <div role="group" aria-label="Load an accounting period" className={incomeStyles.periods}>
        {(Object.keys(incomePeriods) as IncomePeriod[]).map(period =>
          <button key={period} type="button" className="secondary" disabled={busy}
            onClick={() => void load(period)}>{incomePeriods[period]}</button>)}
      </div>
      <form className={styles.incomeForm} onSubmit={event => { event.preventDefault(); void load(); }}>
        <label>From date<input type="date" required value={from} disabled={busy}
          onChange={event => {
            clear();
            setDates(event.target.value, through);
          }}/></label>
        <label>Through date<input type="date" required value={through} min={from || undefined} disabled={busy}
          onChange={event => {
            clear();
            setDates(from, event.target.value);
          }}/></label>
        <button type="submit" className="secondary" disabled={busy}>Load income statement</button>
      </form>
      <p role="status">{message}</p>
      {summary && <IncomeTotals summary={summary} onDenied={() => {
        clear();
        setMessage('Sign in again to review the income statement.');
        onAccessDenied?.();
      }}/>}
    </section>
  </details>;
}
