'use client';

import {authentication} from '../../client/authentication';
import {useCallback, useEffect, useRef, useState} from 'react';
import type {FormEvent} from 'react';
import {financeReports} from '../../client/finance-reports';
import type {FinanceAccountContext} from '../../client/finance-reports';
import {ownerPeriod, ownerPeriods} from '../../client/owner-period';
import type {OwnerPeriod} from '../../client/owner-period';
import {calendarRangeLabel, calendarToday} from '../../client/schedule-calendar';
import {summaryRequest} from '../../reports/owner-activity';
import type {ActivityReport, ActivityRequest} from '../../reports/owner-activity';
import {formatMoney, formatPercent, indicators, isMetric, metrics, reportedValue} from '../../reports/owner-metrics';
import type {Metric} from '../../reports/owner-metrics';
import {SourceSheet} from './source-sheet';
import {ExportTools} from './export-tools';
import styles from './reports.module.css';

const subjects = ['Books', 'Collections', 'Jobs', 'Customers', 'Mileage', 'Review'] as const;
type Subject = typeof subjects[number];
type Period = OwnerPeriod | 'custom';
type Loaded = {context: FinanceAccountContext; report: ActivityReport; today: string};
type MeasureList = readonly Metric[];
type Group = {name: string; note: string; keys: MeasureList};
const groups = {
  Books: [
    {name: 'Service revenue', note: 'Select net service revenue to compare services, cities, lead sources or customers.',
      keys: ['grossServiceCents', 'discountCents', 'returnCents', 'netServiceCents']},
    {name: 'Recorded income', note: 'Effective accounting dates. Tax, customer funds and transfers do not increase revenue.',
      keys: ['tipCents', 'otherRevenueCents', 'revenueCents', 'expenseCents', 'incomeCents']},
    {name: 'General ledger', note: 'All posted lines in the period, including any opening journal. Account labels reflect current names.',
      keys: ['journalLines', 'debitCents', 'creditCents', 'invoicedCents']},
    {name: 'Trial balance', note: 'Balances through the financial cutoff including posted openings. Statement status reflects the latest review.',
      keys: ['trialAccounts', 'balanceDebitsCents', 'balanceCreditsCents', 'statementCount']},
  ],
  Collections: [
    {name: 'Customer money in', note: 'Gross receipts on the date money arrived. Payment affects the balance once.',
      keys: ['appliedCents', 'receivedTipsCents', 'excessCents', 'receivedCents']},
    {name: 'Customer money out', note: 'Amounts returned on the refund date.',
      keys: ['refundServiceCents', 'refundTipCents', 'refundFundsCents', 'refundedCents']},
    {name: 'Adjustments', note: 'Includes subsequent collections and retries on their own dates.',
      keys: ['failedCents', 'recoveredCents', 'retryCents', 'refundRecreditCents', 'netCashCents']},
    {name: 'Open balances', note: 'As of the financial cutoff, including posted opening items.',
      keys: ['receivableCents', 'overdueCents', 'unknownDueCents', 'heldCents', 'unknownOutCents', 'unknownInCents']},
  ],
  Jobs: [
    {name: 'Schedule', note: 'Current confirmed end in the period, including cancellations. Changes count on the day of rescheduling.',
      keys: ['scheduledJobs', 'finishedScheduled', 'partialScheduled', 'cancelledJobs', 'unresolvedJobs', 'reschedules']},
    {name: 'Work completed', note: 'Actual completion date. Latest billing and credits exclude tax and tips. Partial visits count once.',
      keys: ['completedJobs', 'partialJobs', 'billedJobs', 'pendingBilling', 'ticketCents']},
    {name: 'Time and value', note: 'Active work uses the starting date of each closed interval. Completed-job hours use the same cohort as billed service value.',
      keys: ['activeMicros', 'openIntervals', 'cohortMicros', 'missingTiming']},
    {name: 'Job costs', note: 'Select a completed job to assign posted costs or update travel estimates. Partial totals include only amounts already assigned.',
      keys: ['missingCosts', 'reviewedJobs', 'assignedCostCents', 'travelEstimateCents', 'contributionJobs', 'reviewedContributionCents']},
    {name: 'Upcoming work', note: 'Confirmed future starts in this period. Includes tax. Recognized revenue follows invoicing.',
      keys: ['contractedCents']},
  ],
  Customers: [
    {name: 'Leads', note: 'Current outcomes for leads created in the period. Period wins use the win date, regardless of creation date.',
      keys: ['leads', 'wonLeads', 'openLeads', 'periodWins', 'duplicateLeads']},
    {name: 'Service encounters', note: 'Linked visits for one agreement count once. A first-time customer can return in the same period.',
      keys: ['servedCustomers', 'newCustomers', 'repeatCustomers', 'createdCustomers']},
    {name: 'Observed customer revenue', note: 'Lifetime includes net services and tips since the start of posting through the cutoff. Earlier history may be missing.',
      keys: ['netServiceCents', 'lifetimeCents']},
  ],
  Mileage: [
    {name: 'Travel log', note: 'Each trip is counted once by departure date. Open trips are excluded from elapsed time.',
      keys: ['trips', 'travelMicros', 'openLegs']},
    {name: 'Distance', note: 'Use a distance to compare vehicles, purpose or use. Unclassified miles are a subset of the other totals.',
      keys: ['actualDistance', 'estimatedDistance', 'unclassifiedDistance', 'missingMileage']},
  ],
  Review: [
    {name: 'Field work', note: 'Live queues across all dates. Finish a trip before reviewing its mileage.',
      keys: ['inCustody', 'awaitingHandoff', 'activeWork', 'travelling', 'needsMileage', 'unverifiedUploads']},
    {name: 'Ready for the books', note: 'Live work and documents across all dates. Unbilled amounts include tax.',
      keys: ['unbilledParts', 'unbilledCents', 'invoiceDrafts', 'unpostedExpenses', 'unpostedBills', 'pendingStatements', 'pendingContacts', 'pendingHistory']},
    {name: 'Account follow-up', note: 'As of the financial cutoff. Open a row to find the affected records.',
      keys: ['overdueItems', 'heldLots', 'unclassifiedItems']},
  ],
} as const satisfies Record<Subject, readonly Group[]>;

const highlights: Record<Subject, MeasureList> = {
  Books: ['incomeCents', 'revenueCents', 'expenseCents'],
  Collections: ['netCashCents', 'receivedCents', 'receivableCents'],
  Jobs: ['completedJobs', 'contractedCents', 'activeMicros'],
  Customers: ['servedCustomers', 'newCustomers', 'wonLeads'],
  Mileage: ['actualDistance', 'trips', 'travelMicros'],
  Review: ['overdueItems', 'unbilledParts', 'pendingStatements'],
};

const price = (value: bigint | null) => value === null ? 'Unavailable' : formatMoney(value);
function Rates({report, subject}: {report: ActivityReport; subject: Subject}) {
  const values = indicators(report.totals);
  const rates = {
    Books: [['Recorded margin', formatPercent(values.margin)]],
    Collections: [],
    Jobs: [
      ['Completion rate', formatPercent(values.completion)], ['Cancellation rate', formatPercent(values.cancellation)],
      ['Average ticket', price(values.averageTicket)], ['Service revenue per active hour', price(values.revenuePerHour)],
      ['Job contribution', price(values.contribution)], ['Contribution per active hour', price(values.contributionPerHour)],
    ],
    Customers: [['Lead close rate', formatPercent(values.close)], ['Repeat-customer rate', formatPercent(values.repeat)]],
    Mileage: [],
    Review: [],
  }[subject];
  if (!rates.length) return null;
  return <div className={styles.rates}>
    <dl>{rates.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    {subject === 'Jobs' && <p>
      Average ticket excludes jobs awaiting billing. Hourly revenue requires a fully billed and timed cohort.
      Contribution uses billed service value less reviewed direct costs and travel estimates. Unassigned overhead and owner labor are excluded.
    </p>}
    {subject === 'Books' && <p>Recorded margin uses positive book revenue. Owner labor and missing costs can affect the result.</p>}
    {subject === 'Customers' && <p>Lead close rate includes open leads and excludes reviewed duplicates. Repeat rate uses distinct customers served.</p>}
  </div>;
}

function dateLabel(report: ActivityReport) {
  return calendarRangeLabel({fromDate: report.fromOn, throughDate: report.throughOn}, 'custom');
}

function initialSelection() {
  const params = new URLSearchParams(window.location.search);
  const subject = params.get('view');
  const metric = params.get('measure');
  return {
    subject: subjects.find(name => name.toLowerCase() === subject) ?? 'Books',
    metric: isMetric(metric) ? metric : null,
  };
}

export function OwnerReports() {
  const [state, setState] = useState<Loaded | null>(null);
  const [message, setMessage] = useState('Checking access and recorded totals…');
  const [busy, setBusy] = useState(true);
  const [period, setPeriod] = useState<Period>('day');
  const [subject, setSubject] = useState<Subject>('Books');
  const [metric, setMetric] = useState<Metric | null>(null);
  const current = useRef<AbortController | null>(null);

  const invalidate = useCallback((reason: string) => {
    current.current?.abort();
    setMetric(null);
    setState(null);
    setBusy(false);
    setMessage(reason);
  }, []);
  const changed = useCallback(() => invalidate('The source records have changed. Refresh to review them together.'), [invalidate]);
  const load = useCallback((selection: Period, custom?: ActivityRequest, initial = false, pinned?: Loaded | null) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const {signal} = controller;
    return readReport(selection, signal, custom, pinned).then(result => {
      if (signal.aborted) return;
      if (!result) {
        invalidate('This workspace does not have the verified reporting release. Accounting still shows the reports it supports.');
        return;
      }
      setState(result);
      setPeriod(selection);
      setBusy(false);
      setMessage('');
      if (initial) {
        const chosen = initialSelection();
        setSubject(chosen.subject);
        setMetric(chosen.metric);
      }
    }).catch(() => {
      if (!signal.aborted) invalidate('Couldn’t verify the report. Check your connection and sign-in, then try again.');
    });
  }, [invalidate]);

  useEffect(() => {
    void load('day', undefined, true);
    const leave = () => invalidate('Reports paused while you were away. Refresh to check access again.');
    const hide = () => { if (document.hidden) leave(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    return () => {
      current.current?.abort();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
    };
  }, [load, invalidate]);

  function selectPeriod(selection: Period, custom?: ActivityRequest) {
    setBusy(true);
    setMessage('Checking the source records…');
    setMetric(null);
    void load(selection, custom, false, state);
  }

  function applyDates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const fromOn = String(values.get('start'));
    const throughOn = String(values.get('end'));
    if (fromOn > throughOn) {
      setMessage('Choose an end date on or after the start date.');
      return;
    }
    selectPeriod('custom', summaryRequest(fromOn, throughOn));
  }
  function refresh() {
    const request = period === 'custom' && state ? summaryRequest(state.report.fromOn, state.report.throughOn) : undefined;
    setBusy(true);
    setMessage('Refreshing access and recorded totals…');
    void load(state ? period : 'day', request);
  }
  const report = state?.report;
  const date = report ? dateLabel(report) : null;
  return <div className={styles.wrapper}>
    <header className={styles.header}>
      <div>
        <a href="/">Today</a>
        <h1>Reports</h1>
      </div>
      <button type="button" className="secondary" disabled={busy} onClick={refresh}>{busy ? 'Checking…' : 'Refresh'}</button>
    </header>
    <p role="status" className={message ? styles.status : 'visually-hidden'}>{message}</p>
    {!busy && !state && <div className={styles.inline}><a href="/sign-in">Check sign-in</a>
      <a href="/settings/accounts">Open accounting</a></div>}
    {report && state && <>
      <div className={styles.toolbar} aria-label="Report period" role="group">
        {(Object.keys(ownerPeriods) as OwnerPeriod[]).map(key =>
          <button className={styles.chip} type="button" key={key} disabled={busy} aria-pressed={period === key}
            onClick={() => selectPeriod(key)}>{ownerPeriods[key]}</button>)}
      </div>
      <details className={styles.filter} key={report.observedAt}>
        <summary>{date} <span>{period === 'custom' ? 'Edit dates' : 'Custom dates'}</span></summary>
        <form onSubmit={applyDates}>
          <label>Start<input type="date" name="start" defaultValue={report.fromOn} min="1900-01-01" max="9999-12-31" required/></label>
          <label>End<input type="date" name="end" defaultValue={report.throughOn} min="1900-01-01" max="9999-12-31" required/></label>
          <button type="submit" disabled={busy}>Apply dates</button>
        </form>
      </details>
      <div className={styles.subjects} role="group" aria-label="Report topic">
        {subjects.map(item => <button className={styles.chip} type="button" key={item} aria-pressed={item === subject} disabled={busy}
          onClick={() => setSubject(item)}>{item}</button>)}
      </div>
      {!busy && <div key={subject} className={styles.results}>
        <div className={styles.highlights}>
          {highlights[subject].map(key => <button type="button" key={key} className={styles.highlight}
            onClick={() => setMetric(key)}>
            <span>{metrics[key][0]}</span>
            <strong>{reportedValue(report.totals,key)}</strong>
          </button>)}
        </div>
        <Rates subject={subject} report={report}/>
        <p className={styles.coverage}>
          <strong>Financial cutoff {report.asOf}</strong> · {report.timeZone} · USD
          <span>{report.openingIncluded ? 'Posted opening balances included.' : 'No posted opening balances.'}
            {' '}Coverage and reconciliation are unverified.</span>
        </p>
        <div className={styles.groups}>
          {groups[subject].map(group => <section key={group.name} className={styles.panel}>
            <h2>{group.name}</h2>
            <p className={styles.muted}>{group.note}</p>
            {group.keys.map(key =>
              <button className={styles.metric} key={key} type="button" onClick={() => setMetric(key)}>
                <span>{metrics[key][0]}</span>
                <strong>{reportedValue(report.totals,key)}</strong>
                <span aria-hidden="true">›</span>
              </button>)}
          </section>)}
        </div>
        <ExportTools key={report.snapshot} report={report} context={state.context}/>
        <footer className={styles.foot}>
          <strong>Recorded activity · Version {report.version}</strong>
          <p>{report.postedEvents} financial events through the cutoff. {report.coverageStart ?
            'First posting ' + report.coverageStart + '.' : 'No financial postings by this date.'}
            {' '}Generated {new Date(report.observedAt).toLocaleString('en-US', {timeZone: report.timeZone})}.</p>
          <div className={styles.inline}><a href="/settings/accounts">Open accounting</a>
            <a href="/reports/review">Import history</a>
            <a href="/reports/review?section=history">Reference history</a>
            <a href="/export-files">Data exports</a></div>
        </footer>
      </div>}
      {metric && <SourceSheet metric={metric} context={state.context} summary={report}
        close={() => setMetric(null)} invalidate={changed}/>}
    </>}
  </div>;
}

async function readReport(selection: Period, signal: AbortSignal, custom?: ActivityRequest, pinned?: Loaded | null): Promise<Loaded | null> {
  // Read-only filters retain the browser session binding. The endpoint still
  // verifies current MFA, tenant and membership on every read.
  if (pinned && pinned.today === calendarToday(pinned.report.timeZone, new Date())) {
    const query = custom ?? (selection === 'day' || selection === 'custom' ? 'today' : ownerPeriod(selection, pinned.today));
    const report = await financeReports.readOwnerActivity(pinned.context, query, signal);
    if (report.timeZone !== pinned.report.timeZone) throw Error('REPORT_ZONE_CHANGED');
    return {...pinned, report, today: query === 'today' ? report.asOf : pinned.today};
  }
  const proof = await authentication.session(signal);
  const context = await financeReports.context(signal, proof);
  if (!context.ownerActivity) return null;
  const today = await financeReports.readOwnerActivity(context, 'today', signal, false, proof);
  const filter = custom ?? ownerPeriod(selection === 'custom' ? 'day' : selection, today.asOf);
  const report = filter.fromOn === today.fromOn && filter.throughOn === today.throughOn ? today :
    await financeReports.readOwnerActivity(context, filter, signal, false, proof);
  if (today.timeZone !== report.timeZone) throw Error('REPORT_ZONE_CHANGED');
  return {context, report, today: today.asOf};
}
