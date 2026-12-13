import {customerDate, customerInstant, customerUuid, exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {allowsBreakdown, amount, isMetric} from './owner-metrics.ts';
import type {Amounts, Breakdown, Metric} from './owner-metrics.ts';

export const pageSize = 50;
export const exportPageSize = 500;
export const worksheetKeys = ['journalLines','trips','netServiceCents','netCashCents','receivableCents',
  'heldCents','expenseCents','trialAccounts','invoicedCents','receivedCents','statementCount','completedJobs'] as const;
export type WorksheetKey = typeof worksheetKeys[number];
export const activityFields = ['fromOn', 'throughOn', 'metric', 'dimension', 'group', 'offset', 'snapshot'] as const;

export type ActivityRequest = Readonly<{
  fromOn: string;
  throughOn: string;
  metric: Metric | 'workbookRows' | null;
  dimension: Breakdown | null;
  group: string | null;
  offset: number;
  snapshot: string | null;
}>;

export function summaryRequest(fromOn: string, throughOn: string): ActivityRequest {
  return {fromOn, throughOn, metric: null, dimension: null, group: null, offset: 0, snapshot: null};
}

export type ActivityGroup = Readonly<{key: string; label: string; amount: string; count: string}>;
export type ActivitySource = Readonly<{
  kind: string; id: string; day: string | null; label: string; amount: string; details: Readonly<Record<string, string>>;
}>;
export type ActivityReport = ActivityRequest & Readonly<{
  version: 1;
  businessId: string;
  currency: 'USD';
  timeZone: string;
  asOf: string;
  observedAt: string;
  coverageStart: string | null;
  openingIncluded: boolean;
  postedEvents: string;
  snapshot: string;
  totals: Amounts;
  totalRows: string;
  rows: readonly (ActivityGroup | ActivitySource)[];
}>;

export class ActivityChanged extends Error {
  constructor() {
    super('OWNER_ACTIVITY_CHANGED');
  }
}

function requireValue(value: unknown): asserts value {
  if (!value) throw new Error('OWNER_ACTIVITY_INVALID');
}
const digest = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
const integer = (s: unknown): s is string => typeof s === 'string' && /^(?:0|-?[1-9][0-9]{0,38})$/.test(s);
const count = (s: unknown): s is string => integer(s) && BigInt(s) >= 0n && BigInt(s) <= 2147483647n;
const text = (s: unknown, max: number): s is string =>
  typeof s === 'string' && s.length <= max && !/(?![\t\r\n])\p{Cc}/u.test(s);
const object = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

export function parseActivityRequest(value: unknown): ActivityRequest {
  requireValue(exact(value, activityFields));
  const {fromOn, throughOn, metric, dimension, group, offset, snapshot} = value;
  requireValue(customerDate(fromOn) && customerDate(throughOn) && fromOn >= '1900-01-01' && fromOn <= throughOn);
  requireValue(typeof offset === 'number' && Number.isSafeInteger(offset) && offset >= 0 &&
    offset <= 2147483647 && offset % pageSize === 0);
  if (metric === null) {
    requireValue(offset === 0 && dimension === null && group === null && snapshot === null);
  } else if (metric === 'workbookRows') {
    requireValue(offset % exportPageSize === 0 && dimension === null && group === null && digest(snapshot));
  } else {
    requireValue(isMetric(metric) && digest(snapshot));
    requireValue(dimension === null || allowsBreakdown(metric, dimension));
    requireValue(group === null || (dimension !== null && text(group, 1024) && group.length > 0));
  }
  return value as ActivityRequest;
}

function parseTotals(value: unknown): Amounts {
  requireValue(object(value));
  for (const [name, entry] of Object.entries(value)) {
    requireValue(isMetric(name) && integer(entry) && (name.endsWith('Cents') || BigInt(entry) >= 0n));
  }
  const totals = value as Amounts;
  const get = (key: Metric) => amount(totals, key);
  requireValue(
    get('debitCents') === get('creditCents') && get('debitCents') >= 0n &&
    get('balanceDebitsCents') === get('balanceCreditsCents') && get('balanceDebitsCents') >= 0n &&
    get('grossServiceCents') - get('discountCents') - get('returnCents') === get('netServiceCents') &&
    get('netServiceCents') + get('tipCents') + get('otherRevenueCents') === get('revenueCents') &&
    get('revenueCents') - get('expenseCents') === get('incomeCents') &&
    get('appliedCents') + get('receivedTipsCents') + get('excessCents') === get('receivedCents') &&
    get('refundServiceCents') + get('refundTipCents') + get('refundFundsCents') === get('refundedCents') &&
    get('receivedCents') - get('refundedCents') - get('failedCents') + get('recoveredCents') -
      get('retryCents') + get('refundRecreditCents') === get('netCashCents') &&
    get('overdueCents') + get('unknownDueCents') <= get('receivableCents') &&
    get('scheduledJobs') === get('finishedScheduled') + get('cancelledJobs') + get('unresolvedJobs') &&
    get('partialScheduled') <= get('finishedScheduled') && get('partialJobs') <= get('completedJobs') &&
    get('billedJobs') + get('pendingBilling') === get('completedJobs') &&
    get('reviewedJobs') + get('missingCosts') === get('completedJobs') &&
    get('contributionJobs') <= get('reviewedJobs') && get('contributionJobs') <= get('billedJobs') &&
    get('contributionJobs') >= get('reviewedJobs') - get('pendingBilling') &&
    get('travelEstimateCents') >= 0n &&
    (get('contributionJobs') !== get('completedJobs') ||
      get('reviewedContributionCents') === get('ticketCents') - get('assignedCostCents') - get('travelEstimateCents')) &&
    get('missingTiming') <= get('completedJobs') && get('wonLeads') + get('openLeads') <= get('leads') &&
    get('newCustomers') <= get('servedCustomers') && get('repeatCustomers') <= get('servedCustomers') &&
    get('openLegs') + get('missingMileage') <= get('trips') && get('awaitingHandoff') <= get('inCustody')
  );
  return totals;
}

const detailKeys = new Set([
  'customer', 'customerName', 'area', 'outcome', 'appointment', 'job', 'agreement', 'previous',
  'started', 'ended', 'firstEncounter', 'encounters', 'source', 'leg', 'purpose', 'vehicle',
  'movement', 'status', 'from', 'to', 'evidence', 'method', 'actual', 'estimate', 'estimateSource',
  'odometerStart', 'odometerEnd', 'confirmed', 'assignment', 'jobShares', 'invoice', 'invoiceNumber',
  'item', 'event', 'template', 'category', 'account', 'classification', 'expense', 'payable', 'service',
  'due', 'opening', 'aging', 'originId', 'revision', 'partition', 'bill',
  'accountType', 'groupId', 'entry', 'period', 'posted', 'templateVersion', 'debit', 'credit', 'movementId',
  'taxMovement', 'allocation', 'receivable', 'fund', 'creditId', 'tip', 'payment',
  'original', 'costStatus', 'costReview', 'costReviewedAt', 'assignedCents', 'travelCents', 'serviceCents',
  'activeMicros', 'contributionCents',
  'periodDebit', 'periodCredit', 'net', 'tax', 'discount', 'openingCents','closingCents','signedRowsCents',
  'differenceCents', 'fileSha256', 'count', 'approval','approvedAt','generation','sheet',
]);
const sourceKinds = new Set([
  'job', 'appointment', 'allocation', 'reschedule', 'work', 'encounter', 'customer', 'lead', 'win',
  'trip', 'trip_review', 'line', 'receivable', 'fund', 'suspense', 'payment', 'identified_receipt', 'service_return', 'fund_return',
  'tip_return', 'failure', 'recredit', 'settlement', 'refund_recredit', 'refund_retry', 'custody',
  'statement', 'expense', 'outcome', 'photo', 'receipt', 'bill_original', 'opening_original', 'journal', 'batch',
  'reconciliation', 'invoice', 'trial', 'active_work', 'contact_batch', 'service_photo', 'bill_draft', 'invoice_draft',
]);
function validateRows(rows: unknown[], request: ActivityRequest, totals: Amounts, size: number, limit: number) {
  requireValue(rows.length === Math.min(limit, size - request.offset) && (size === 0 || request.offset < size));
  const seen = new Set<string>();
  let sum = 0n;
  for (const row of rows) {
    requireValue(object(row) && integer(row.amount) && text(row.label, 1024));
    sum += BigInt(row.amount);
    let key: string;
    if (request.dimension && request.group === null) {
      requireValue(exact(row, ['key', 'label', 'amount', 'count']) && text(row.key, 1024) && row.key.length > 0 &&
        count(row.count) && row.count !== '0');
      key = row.key;
    } else {
      requireValue(exact(row, ['kind', 'id', 'day', 'label', 'amount', 'details']) && customerUuid(row.id) &&
        typeof row.kind === 'string' && sourceKinds.has(row.kind) && (customerDate(row.day) || row.day === null) &&
        object(row.details));
      for (const [name, detail] of Object.entries(row.details)) {
        requireValue(detailKeys.has(name) && text(detail, name === 'jobShares' ? 65536 : 4096));
      }
      const metric=request.metric==='workbookRows'?row.details.sheet:request.metric;
      if(request.metric==='workbookRows') requireValue(worksheetKeys.some(key=>key===metric));
      else requireValue(!Object.hasOwn(row.details,'sheet'));
      if (metric === 'journalLines') {
        const d = row.details;
        requireValue(row.kind === 'journal' && row.amount === '1' && customerDate(row.day) &&
          customerUuid(d.account) && customerUuid(d.event) && customerUuid(d.entry) && customerUuid(d.groupId) &&
          integer(d.debit) && integer(d.credit) && BigInt(d.debit) >= 0n && BigInt(d.credit) >= 0n &&
          ((d.debit === '0') !== (d.credit === '0')));
      }
      if (metric === 'activeWork' || metric === 'inCustody' || metric === 'awaitingHandoff' || metric === 'invoiceDrafts') {
        requireValue(row.amount === '1' && customerUuid(row.details.job) &&
          row.kind === (metric === 'activeWork' ? 'active_work' : metric === 'invoiceDrafts' ? 'invoice_draft' : 'custody'));
      }
      if (metric === 'pendingContacts' || metric === 'unpostedBills')
        requireValue(row.amount === '1' && row.kind === (metric === 'pendingContacts' ? 'contact_batch' : 'bill_draft'));
      if (metric === 'trips') {
        requireValue(row.kind === 'trip' && row.amount === '1' && customerDate(row.day) && customerUuid(row.details.leg));
      }
      if (request.group && request.dimension) {
        requireValue((row.details[request.dimension] ?? 'Unallocated') === request.group);
      }
      key = metric + '/' + row.kind + '/' + row.id;
    }
    requireValue(!seen.has(key));
    seen.add(key);
  }
  if (request.metric && request.metric !== 'workbookRows' && request.group === null && rows.length === size) {
    requireValue(sum === amount(totals, request.metric));
  }
}

export function parseActivityReport(value: unknown, businessId: string, requested: ActivityRequest | 'today', bulk = false): ActivityReport {
  if (exact(value, ['changed']) && value.changed === true && requested !== 'today' && requested.snapshot) throw new ActivityChanged();
  requireValue(object(value) && customerDate(value.fromOn));
  const request = requested === 'today' ? summaryRequest(value.fromOn, value.fromOn) : requested;
  parseActivityRequest(request);
  if (request.metric==='workbookRows') requireValue(bulk);
  if (bulk) requireValue(request.metric && !request.dimension && request.offset % exportPageSize === 0);
  requireValue(exact(value, [...activityFields, 'version', 'businessId', 'currency', 'timeZone', 'asOf',
    'observedAt', 'coverageStart', 'openingIncluded', 'postedEvents', 'totals', 'totalRows', 'rows']));
  requireValue(customerUuid(businessId) && value.businessId === businessId && value.version === 1 &&
    value.currency === 'USD' && text(value.timeZone, 128) && value.timeZone.length > 0 &&
    customerInstant(value.observedAt) && customerDate(value.asOf) &&
    (value.coverageStart === null || customerDate(value.coverageStart) && value.coverageStart <= value.asOf) &&
    typeof value.openingIncluded === 'boolean' && count(value.postedEvents) &&
    (value.coverageStart === null) === (value.postedEvents === '0') &&
    digest(value.snapshot) && (!request.snapshot || request.snapshot === value.snapshot));
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: value.timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(value.observedAt));
  requireValue(value.asOf === (today < request.throughOn ? today : request.throughOn));
  if (requested === 'today') requireValue(value.fromOn === today);
  for (const key of activityFields) if (key !== 'snapshot') requireValue(value[key] === request[key]);
  requireValue(count(value.totalRows) && Array.isArray(value.rows) && (request.metric !== null || value.totalRows === '0'));
  const totals = parseTotals(value.totals);
  validateRows(value.rows, request, totals, Number(value.totalRows), bulk ? exportPageSize : pageSize);
  return value as ActivityReport;
}
