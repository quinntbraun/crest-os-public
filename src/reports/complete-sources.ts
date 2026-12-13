import {exportPageSize, parseActivityReport, worksheetKeys} from './owner-activity.ts';
import type {ActivityReport, ActivityRequest, ActivitySource, WorksheetKey} from './owner-activity.ts';
import {amount, metrics} from './owner-metrics.ts';
import type {Metric} from './owner-metrics.ts';

export type PageReader = (page: ActivityRequest, signal: AbortSignal) => Promise<ActivityReport>;
type Progress = (message: string) => void;
const maxCount = 99_900;
function check(value: unknown): asserts value {
  if (!value) throw Error('REPORT_SOURCE_RECONCILIATION_REQUIRED');
}

export async function completeSources(summary: ActivityReport, metric: Metric | 'workbookRows', read: PageReader,
  signal: AbortSignal, progress: Progress): Promise<readonly ActivitySource[]> {
  const rows: ActivitySource[] = [];
  const seen = new Set<string>();
  let expected: number | undefined;
  let sum = 0n;
  let size = 0;
  check(summary.metric === null);
  const {businessId, snapshot, fromOn, throughOn} = summary;
  do {
    signal.throwIfAborted();
    const request = {fromOn, throughOn, metric, dimension: null, group: null, offset: rows.length, snapshot};
    const data = await read(request, signal);
    signal.throwIfAborted();
    const page = parseActivityReport(data, businessId, request, true);
    check(page.timeZone === summary.timeZone && page.asOf === summary.asOf &&
      page.coverageStart === summary.coverageStart && page.postedEvents === summary.postedEvents &&
      page.openingIncluded === summary.openingIncluded);
    for (const key of Object.keys(metrics) as Metric[]) check(page.totals[key] === summary.totals[key]);
    if (expected === undefined) expected = Number(page.totalRows);
    if (expected > maxCount) throw Error('REPORT_SIZE_LIMIT');
    check(expected === Number(page.totalRows) && page.rows.length === Math.min(exportPageSize, expected - rows.length));
    for (const row of page.rows) {
      check('id' in row);
      const identity = (row.details.sheet ?? metric) + '/' + row.kind + '/' + row.id;
      check(!seen.has(identity));
      seen.add(identity);
      sum += BigInt(row.amount);
      size += JSON.stringify(row).length;
      if (size > 48 * 1024 * 1024) throw Error('REPORT_SIZE_LIMIT');
      rows.push(row);
    }
    const label = metric==='workbookRows'?'Workbook sources':metrics[metric][0];
    progress(label + ' · ' + rows.length.toLocaleString('en-US') + ' of ' + expected.toLocaleString('en-US'));
  } while (rows.length < expected);
  if (metric!=='workbookRows') check(sum === amount(summary.totals, metric));
  if (metric === 'journalLines') verifyLedger(summary, rows);
  if (metric === 'trips') verifyDistance(summary, rows);
  return Object.freeze(rows);
}

export async function workbookSources(summary:ActivityReport, read:PageReader, signal:AbortSignal, progress:Progress) {
  const pages=await completeSources(summary,'workbookRows',read,signal,progress);
  const groups=new Map<WorksheetKey,ActivitySource[]>(worksheetKeys.map(key=>[key,[]]));
  for (const row of pages) {
    const {sheet,...details}=row.details;
    const group=groups.get(sheet as WorksheetKey);
    check(group);
    group.push({...row,details});
  }
  for(const [key,rows] of groups) {
    check(rows.reduce((sum,row)=>sum+BigInt(row.amount),0n)===amount(summary.totals,key));
  }
  const get=(key:WorksheetKey)=>groups.get(key)!;
  verifyLedger(summary,get('journalLines'));
  verifyDistance(summary,get('trips'));
  verifyTrial(summary,get('trialAccounts'),get('journalLines'));
  for(const row of get('invoicedCents')) {
    check(row.kind==='invoice' && row.details.net && row.details.tax &&
      BigInt(row.details.net)+BigInt(row.details.tax)===BigInt(row.amount));
  }
  return get;
}

function verifyTrial(summary:ActivityReport, trial:readonly ActivitySource[], ledger:readonly ActivitySource[]) {
  const activity=new Map<string,{debit:bigint;credit:bigint}>();
  for(const {details:line} of ledger) {
    check(line.account&&line.debit&&line.credit);
    const totals=activity.get(line.account)??{debit:0n,credit:0n};
    totals.debit+=BigInt(line.debit);
    totals.credit+=BigInt(line.credit);
    activity.set(line.account,totals);
  }
  let debit=0n, credit=0n;
  for(const {details:d,id,kind,amount:value} of trial){
    const current=activity.get(id);
    check(kind==='trial'&&d.account===id&&value==='1'&&d.debit&&d.credit&&d.periodDebit&&d.periodCredit&&
      BigInt(d.debit)>=0n&&BigInt(d.credit)>=0n&&(d.debit==='0'||d.credit==='0')&&
      BigInt(d.periodDebit)===(current?.debit??0n)&&BigInt(d.periodCredit)===(current?.credit??0n));
    debit+=BigInt(d.debit);
    credit+=BigInt(d.credit);
    activity.delete(id);
  }
  check(!activity.size&&debit===credit&&debit===amount(summary.totals,'balanceDebitsCents'));
}

export function verifyLedger(summary: ActivityReport, rows: readonly ActivitySource[]) {
  let debits = 0n;
  let credits = 0n;
  let expense = 0n;
  let revenue = 0n;
  const entries = new Map<string, bigint>();
  for (const row of rows) {
    const line = row.details;
    check(row.kind === 'journal' && line.entry && line.debit && line.credit && line.accountType && line.template &&
      row.day && row.day >= summary.fromOn && row.day <= summary.asOf);
    const debit = BigInt(line.debit);
    const credit = BigInt(line.credit);
    debits += debit;
    credits += credit;
    entries.set(line.entry, (entries.get(line.entry) ?? 0n) + debit - credit);
    if (line.template === 'P27') continue;
    if (line.accountType === 'expense') expense += debit - credit;
    if (line.accountType === 'revenue' || line.accountType === 'contra_revenue') revenue += credit - debit;
  }
  for (const balance of entries.values()) check(balance === 0n);
  const get = (key: Metric) => amount(summary.totals, key);
  check(BigInt(rows.length) === get('journalLines') && debits === credits &&
    debits === get('debitCents') && credits === get('creditCents') &&
    expense === get('expenseCents') && revenue === get('revenueCents') && revenue - expense === get('incomeCents'));
}

export function distanceUnits(value: string | undefined) {
  check(value && /^\d{1,10}\.\d{4}$/.test(value));
  return BigInt(value.replace('.', ''));
}

export function verifyDistance(summary: ActivityReport, rows: readonly ActivitySource[]) {
  let actual = 0n;
  let estimated = 0n;
  let unclassified = 0n;
  const legs = new Set<string>();
  for (const row of rows) {
    const {leg, status, movement, actual: miles, estimate} = row.details;
    check(row.kind === 'trip' && row.day && row.day >= summary.fromOn && row.day <= summary.throughOn && leg &&
      !legs.has(leg) && movement && status);
    legs.add(leg);
    if (status === 'confirmed_actual') {
      actual += distanceUnits(miles);
      if (movement === 'unclassified') unclassified += distanceUnits(miles);
    } else if (status === 'estimated') {
      estimated += distanceUnits(estimate);
      if (movement === 'unclassified') unclassified += distanceUnits(estimate);
    } else check(['needs_review', 'missing', 'open'].includes(status));
  }
  const get = (key: Metric) => amount(summary.totals, key);
  check(BigInt(legs.size) === get('trips') && actual === get('actualDistance') &&
    estimated === get('estimatedDistance') && unclassified === get('unclassifiedDistance'));
}
