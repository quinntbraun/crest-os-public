'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {customerUuid} from '../../customer/customer-contract';
import {financeReports} from '../../client/finance-reports';
import type {FinanceAccountContext} from '../../client/finance-reports';
import {ActivityChanged, pageSize} from '../../reports/owner-activity';
import type {ActivityReport, ActivityRequest, ActivitySource} from '../../reports/owner-activity';
import {bases, breakdowns, formatMetric, metrics, reportedValue} from '../../reports/owner-metrics';
import type {Breakdown, Metric} from '../../reports/owner-metrics';
import styles from './reports.module.css';

type Props = {
  metric: Metric;
  summary: ActivityReport;
  context: FinanceAccountContext;
  close: () => void;
  invalidate: () => void;
};
type Position = Pick<ActivityRequest, 'dimension' | 'group' | 'offset'>;
const initial: Position = {dimension: null, group: null, offset: 0};

const phrases: Record<string,string> = {
  line: 'Journal line', job: 'Completed job', trip: 'Travel leg', trip_review: 'Travel leg',
  work: 'Work interval', fund: 'Customer funds', statement: 'Bank statement', outcome: 'Completed scope',
  bill_original: 'Supplier original', ar: 'Receivable', allocation: 'Contracted scope',
  purpose: 'Trip purpose', classification: 'Classification', started: 'Started UTC', ended: 'Ended UTC',
  actual: 'Actual miles', estimate: 'Estimated miles', vehicle: 'Driven vehicle', jobShares: 'Job allocation',
  batch: 'History import', original: 'Original lead', costReview: 'Cost review ID',
  costReviewedAt: 'Cost review date', assignedCents: 'Assigned expense', travelCents: 'Travel estimate',
  serviceCents: 'Billed service value', activeMicros: 'Active time', contributionCents: 'Job contribution',
};
function phrase(value: string) {
  const spaced = value.replaceAll('_', ' ').replace(/[A-Z]/g, c => ' ' + c.toLowerCase());
  return phrases[value] ?? spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
function SourceRecord({row, metric}: {row: ActivitySource; metric: Metric}) {
  const job = row.kind === 'job' ? row.id : row.details.job;
  const customer = row.details.customer;
  const lead = row.kind === 'lead' || row.kind === 'win';
  return <details className={styles.record}>
    <summary>
      <span><strong>{row.label}</strong><small>{phrase(row.kind)}{row.day && ' · ' + row.day}</small></span>
      <strong>{formatMetric(metric, BigInt(row.amount))}</strong>
    </summary>
    <dl>
      <div><dt>Source ID</dt><dd>{row.id}</dd></div>
      {Object.entries(row.details).map(([name, detail]) =>
        <div key={name}><dt>{phrase(name)}</dt><dd>{presentation(name,detail)}</dd></div>)}
    </dl>
    <div className={styles.inline}>
      {row.kind === 'job' && <a href={'/reports/review?section=cost&id=' + row.id}>Review job costs</a>}
      {row.kind === 'lead' && row.details.outcome !== 'won' &&
        <a href={'/reports/review?section=duplicate&id=' + row.id}>Review duplicate</a>}
      {row.kind === 'batch' && <a href={'/reports/review?section=batch&id=' + row.id}>Review import</a>}
      {row.kind === 'suspense' && (row.label === 'inflow' || row.label === 'outflow') &&
        (row.details.classification==='cash_count'?
          <a href={'/settings/accounts/books?list='+(row.label==='inflow'?'overages':'shortages')+'&item='+row.id}>Review cash count</a>:
          <a href={'/settings/accounts/clearing?kind=' + row.label + '&item=' + row.id}>Review unclassified amount</a>)}
      {customerUuid(job) && <a href={'/schedule?job=' + job}>Open job</a>}
      {customerUuid(customer) && <a href={'/customers?customer=' + customer + '&include=archived'}>Open customer</a>}
      {customerUuid(customer) && ['receivable','fund','invoice','invoice_draft','payment','failure','identified_receipt','settlement','recredit','tip_return','service_return','fund_return','refund_retry','refund_recredit'].includes(row.kind) &&
        <a href={'/customers?customer='+customer+'&view=payments&include=archived'}>Invoices and payments</a>}
      {row.kind==='contact_batch'&&<a href="/customers/import-review">Review contact imports</a>}
      {row.kind==='service_photo'&&<a href="/">Review photo uploads</a>}
      {(row.kind==='trip'||row.kind==='trip_review')&&!customerUuid(job)&&<a href="/schedule/travel">Open business travel</a>}
      {['bill_draft','bill_original','opening_original'].includes(row.kind)&&<a href="/settings/accounts">Open accounting</a>}
      {lead && <a href={'/leads?lead=' + row.id}>Open lead</a>}
      {['line', 'receivable', 'fund', 'suspense', 'statement'].includes(row.kind) &&
        <a href="/settings/accounts">Accounting</a>}
      {(row.kind === 'expense'||row.kind==='receipt') && <a href="/expenses">Expenses</a>}
    </div>
  </details>;
}

function presentation(name:string, value:string) {
  if (!/^-?\d+$/.test(value)) return value;
  if (name.endsWith('Cents')) return formatMetric('ticketCents',BigInt(value));
  if (name==='activeMicros') return formatMetric('activeMicros',BigInt(value));
  return value;
}

export function SourceSheet({metric, summary, context, close, invalidate}: Props) {
  const groupOffset = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [page, setPage] = useState<ActivityReport | null>(null);
  const [position, setPosition] = useState<Position>(initial);
  const [problem, setProblem] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const [label, basis, dimensions] = metrics[metric];
  const load = useCallback(async (next: Position) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setPage(null);
    setProblem(false);
    setPosition(next);
    try {
      const result = await financeReports.readOwnerActivity(context, {
        ...next, metric, fromOn: summary.fromOn, throughOn: summary.throughOn, snapshot: summary.snapshot,
      }, controller.signal);
      if (!controller.signal.aborted) setPage(result);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ActivityChanged) invalidate();
      else setProblem(true);
    }
  }, [metric, summary, context, invalidate]);

  useEffect(() => {
    const target = dialog.current;
    if (!target) return;
    target.showModal();
    void load(initial);
    return () => {
      pending.current?.abort();
      target.close();
    };
  }, [load]);
  const change = (next: Position) => {
    if(next.group && !position.group) groupOffset.current=position.offset;
    void load(next);
    dialog.current?.scrollTo(0, 0);
    heading.current?.focus({preventScroll: true});
  };
  const {dimension, group, offset} = position;
  const size = Number(page?.totalRows ?? 0);
  return <dialog ref={dialog} className={styles.sheet} aria-labelledby="source-title" onCancel={close}>
    <div className={styles.sheetHeader}>
      <h2 tabIndex={-1} ref={heading} id="source-title">{label}</h2>
      <button type="button" className="secondary" onClick={close}>Close</button>
    </div>
    <div className={styles.sheetBody}>
      <p className={styles.large}>{reportedValue(summary.totals,metric)}</p>
      <p className={styles.muted}>{bases[basis]} · {summary.timeZone}</p>
      {dimensions.length > 0 && <label className={styles.groupBy}>Show
        <select value={dimension ?? ''} onChange={event => change({
          ...initial, dimension: event.target.value ? event.target.value as Breakdown : null,
        })}>
          <option value="">Source records</option>
          {dimensions.map(item => <option key={item} value={item}>By {breakdowns[item].toLowerCase()}</option>)}
        </select>
      </label>}
      {group && <div className={styles.inline}>
        <button type="button" className="secondary" onClick={() => change({...initial, dimension, offset:groupOffset.current})}>All groups</button>
        <strong>{group}</strong>
      </div>}
      {problem ? <div role="alert" className={styles.caution}>
        <p>Couldn’t verify these sources. Check your connection or sign in again.</p>
        <button className="secondary" type="button" onClick={() => change(position)}>Try again</button>
      </div> : !page ? <p role="status">Checking the source records…</p> : <>
        <p className={styles.muted} role="status">{size === 0 ? 'No records for this measure.' :
          (offset + 1) + '–' + (offset + page.rows.length) + ' of ' + size.toLocaleString('en-US')}</p>
        {page.rows.map(row => 'key' in row ?
          <button className={styles.metric} type="button" key={row.key}
            onClick={() => change({dimension, group: row.key, offset: 0})}>
            <span>{row.label}<small>{row.count} {row.count === '1' ? 'source' : 'sources'}</small></span>
            <strong>{formatMetric(metric, BigInt(row.amount))}</strong><span aria-hidden="true">›</span>
          </button> :
          <SourceRecord key={row.kind + row.id} row={row} metric={metric}/>)}
        {size > pageSize && <nav className={styles.paging} aria-label="Source pages">
          <button type="button" className="secondary" disabled={!offset}
            onClick={() => change({...position, offset: offset - pageSize})}>Previous</button>
          <button type="button" className="secondary" disabled={offset + pageSize >= size}
            onClick={() => change({...position, offset: offset + pageSize})}>Next</button>
        </nav>}
      </>}
    </div>
  </dialog>;
}
