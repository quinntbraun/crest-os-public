// One vocabulary for the dashboard, report, drill-throughs and downloads.
// All money is signed USD cents. Distances are 1/10,000 mile, time is µs.
export const breakdowns = {
  customer: 'Customer', service: 'Service', area: 'City', source: 'Lead source',
  category: 'Account', movement: 'Vehicle use', vehicle: 'Driven vehicle',
  purpose: 'Trip purpose', status: 'Mileage status', aging: 'Aging',
  outcome: 'Outcome', classification: 'Classification',
} as const;
export type Breakdown = keyof typeof breakdowns;

const sales = ['service', 'area', 'source', 'customer', 'category'] as const;
const accounts = ['category', 'classification'] as const;
const jobs = ['customer', 'area', 'outcome'] as const;
const leads = ['source', 'outcome'] as const;
const trips = ['purpose', 'vehicle', 'movement', 'status'] as const;
const customer = ['customer'] as const;
const aging = ['aging', 'customer'] as const;

export const bases = {
  posted: 'Effective accounting date, excluding the opening journal',
  ledger: 'Posted journal lines on their effective dates, including opening balances',
  trial: 'Ending account balances through the financial cutoff, including opening balances',
  invoices: 'Original invoices issued in the period including tax, before any later credits',
  statements: 'Statements ending in the period with their latest recorded reconciliation status',
  money: 'Receipt, refund or failure date. Internal transfers are excluded.',
  balance: 'Open balance at the financial cutoff',
  lifetime: 'Observed service revenue and tips since the first recorded posting, through the cutoff',
  cohort: 'Actual completion date. Billing and credits reflect the latest posted state.',
  schedule: 'Current confirmed scheduled end date, including retained cancellations',
  upcoming: 'Future confirmed start in the selected dates. Unfulfilled contracted value includes tax.',
  revision: 'Date the confirmed appointment time changed',
  customers: 'First completed visit for each distinct agreement encounter',
  created: 'Record creation date',
  leads: 'Lead creation date, with the current outcome',
  wins: 'Date marked won',
  time: 'Start date of the active interval, excluding pauses and open intervals',
  mileage: 'Departure date. Each physical leg counts once.',
  live: 'Current queue across all dates',
} as const;

export const metrics = {
  netServiceCents: ['Net service revenue', 'posted', sales],
  grossServiceCents: ['Service revenue before reductions', 'posted', sales],
  discountCents: ['Discounts after credits', 'posted', sales],
  returnCents: ['Service returns', 'posted', sales],
  tipCents: ['Net tips', 'posted', customer],
  otherRevenueCents: ['Other revenue, net', 'posted', accounts],
  revenueCents: ['Total book revenue', 'posted', accounts],
  expenseCents: ['Posted expenses', 'posted', accounts],
  incomeCents: ['Recorded-book net income', 'posted', accounts],
  journalLines: ['Journal lines', 'ledger', accounts],
  debitCents: ['Total debits', 'ledger', accounts],
  creditCents: ['Total credits', 'ledger', accounts],
  trialAccounts: ['Accounts with postings', 'trial', ['category']],
  balanceDebitsCents: ['Trial balance debits', 'trial', ['category']],
  balanceCreditsCents: ['Trial balance credits', 'trial', ['category']],
  invoicedCents: ['Invoiced including tax', 'invoices', customer],
  statementCount: ['Statements in period', 'statements', ['status']],
  lifetimeCents: ['Customer lifetime revenue', 'lifetime', customer],
  receivedCents: ['Customer receipts', 'money', customer],
  appliedCents: ['Applied to receivables', 'money', customer],
  receivedTipsCents: ['Direct tips including tax', 'money', customer],
  excessCents: ['Held from new receipts', 'money', customer],
  refundedCents: ['Customer refunds', 'money', customer],
  refundServiceCents: ['Service refunds', 'money', customer],
  refundTipCents: ['Tip refunds', 'money', customer],
  refundFundsCents: ['Excess returned', 'money', customer],
  failedCents: ['Failed receipts', 'money', customer],
  recoveredCents: ['Receipt recoveries', 'money', customer],
  retryCents: ['Refund retries', 'money', customer],
  refundRecreditCents: ['Refunds credited back', 'money', customer],
  netCashCents: ['Net customer collections before fees', 'money', ['customer', 'classification']],
  receivableCents: ['Outstanding receivables', 'balance', aging],
  overdueCents: ['Past due', 'balance', aging],
  overdueItems: ['Overdue items', 'balance', aging],
  unknownDueCents: ['Due date unknown', 'balance', aging],
  heldCents: ['Customer funds held', 'balance', customer],
  heldLots: ['Customer fund balances', 'balance', customer],
  unknownOutCents: ['Unclassified outflows', 'balance', []],
  unknownInCents: ['Unclassified inflows', 'balance', []],
  unclassifiedItems: ['Money to classify', 'balance', []],
  contractedCents: ['Upcoming contracted value', 'upcoming', ['area', 'customer']],
  scheduledJobs: ['Scheduled jobs', 'schedule', jobs],
  finishedScheduled: ['Completed in scheduled cohort', 'schedule', jobs],
  partialScheduled: ['Partial in scheduled cohort', 'schedule', jobs],
  cancelledJobs: ['Cancellations', 'schedule', jobs],
  unresolvedJobs: ['Scheduled and unresolved', 'schedule', jobs],
  reschedules: ['Reschedules', 'revision', customer],
  completedJobs: ['Completed jobs', 'cohort', jobs],
  partialJobs: ['Completed with partial scope', 'cohort', jobs],
  billedJobs: ['Jobs with finalized billing', 'cohort', jobs],
  pendingBilling: ['Jobs awaiting billing', 'cohort', jobs],
  ticketCents: ['Billed service value after credits', 'cohort', jobs],
  cohortMicros: ['Completed-job active time', 'cohort', jobs],
  missingTiming: ['Jobs without complete timing', 'cohort', jobs],
  reviewedJobs: ['Jobs with reviewed costs', 'cohort', jobs],
  missingCosts: ['Jobs needing cost review', 'cohort', jobs],
  assignedCostCents: ['Assigned costs to date', 'cohort', jobs],
  travelEstimateCents: ['Estimated travel costs to date', 'cohort', jobs],
  contributionJobs: ['Billed jobs with reviewed costs', 'cohort', jobs],
  reviewedContributionCents: ['Contribution for reviewed, billed jobs only', 'cohort', jobs],
  activeMicros: ['Active work', 'time', customer],
  openIntervals: ['Incomplete work intervals', 'time', customer],
  servedCustomers: ['Customers served', 'customers', []],
  newCustomers: ['First-time customers', 'customers', []],
  repeatCustomers: ['Repeat customers', 'customers', []],
  createdCustomers: ['CRM records created', 'created', []],
  leads: ['Leads excluding duplicates', 'leads', leads],
  duplicateLeads: ['Excluded duplicate leads', 'leads', leads],
  wonLeads: ['Won in this cohort', 'leads', leads],
  openLeads: ['Still open in this cohort', 'leads', leads],
  periodWins: ['Wins in this period', 'wins', ['source']],
  trips: ['Trips', 'mileage', trips],
  travelMicros: ['Travel time', 'mileage', trips],
  openLegs: ['Open trips', 'mileage', trips],
  actualDistance: ['Confirmed miles', 'mileage', trips],
  estimatedDistance: ['Estimated miles', 'mileage', trips],
  unclassifiedDistance: ['Miles with unclassified use', 'mileage', trips],
  missingMileage: ['Trips needing review', 'mileage', trips],
  awaitingHandoff: ['Vehicles awaiting handoff', 'live', []],
  activeWork: ['Jobs underway or paused', 'live', customer],
  pendingContacts: ['Contact imports to finish', 'live', []],
  unpostedBills: ['Unposted supplier bills', 'live', []],
  invoiceDrafts: ['Unissued invoice drafts', 'live', customer],
  inCustody: ['Vehicles in custody', 'live', []],
  travelling: ['Travel in progress', 'live', trips],
  needsMileage: ['Mileage to review', 'live', trips],
  unverifiedUploads: ['Uploads awaiting verification', 'live', []],
  pendingStatements: ['Statements to reconcile', 'live', []],
  pendingHistory: ['History batches to review', 'live', []],
  unpostedExpenses: ['Unposted expenses', 'live', []],
  unbilledParts: ['Unbilled scope items', 'live', customer],
  unbilledCents: ['Unbilled completed value including tax', 'live', customer],
} as const satisfies Record<string, readonly [string, keyof typeof bases, readonly Breakdown[]]>;

export type Metric = keyof typeof metrics;
export type Amounts = Readonly<Partial<Record<Metric, string>>>;
export const amount = (totals: Amounts, key: Metric) => BigInt(totals[key] ?? '0');
export const isMetric = (key: unknown): key is Metric => typeof key === 'string' && Object.hasOwn(metrics, key);
export function allowsBreakdown(metric: Metric, key: unknown): key is Breakdown {
  return metrics[metric][2].some(value => value === key);
}

// Round only at the presentation boundary, with ties away from zero.
function divide(n: bigint, d: bigint) {
  if (d <= 0n) return null;
  return n < 0n ? -((-n + d / 2n) / d) : (n + d / 2n) / d;
}
export function indicators(totals: Amounts) {
  const get = (key: Metric) => amount(totals, key);
  const percent = (part: Metric, all: Metric) => divide(get(part) * 1000n, get(all));
  const timed = get('completedJobs') > 0n && !get('pendingBilling') && !get('missingTiming');
  const contribution = get('completedJobs') > 0n && get('contributionJobs') === get('completedJobs') &&
    !get('pendingBilling') && !get('missingCosts') ? get('reviewedContributionCents') : null;
  return {
    margin: percent('incomeCents', 'revenueCents'),
    averageTicket: divide(get('ticketCents'), get('billedJobs')),
    revenuePerHour: timed ? divide(get('ticketCents') * 3_600_000_000n, get('cohortMicros')) : null,
    contribution,
    contributionPerHour: timed && contribution !== null ? divide(contribution * 3_600_000_000n, get('cohortMicros')) : null,
    completion: percent('finishedScheduled', 'scheduledJobs'),
    cancellation: percent('cancelledJobs', 'scheduledJobs'),
    close: percent('wonLeads', 'leads'),
    repeat: percent('repeatCustomers', 'servedCustomers'),
  };
}

export function formatMoney(cents: bigint) {
  const absolute = cents < 0n ? -cents : cents;
  return (cents < 0n ? '−$' : '$') + (absolute / 100n).toLocaleString('en-US') + '.' +
    String(absolute % 100n).padStart(2, '0');
}

export function reportedAmount(totals: Amounts, key: Metric) {
  if (key === 'reviewedContributionCents' && !amount(totals,'contributionJobs')) return null;
  if ((key === 'assignedCostCents' || key === 'travelEstimateCents') && !Object.hasOwn(totals,key)) return null;
  return amount(totals,key);
}
export function reportedValue(totals: Amounts, key: Metric) {
  const value = reportedAmount(totals,key);
  if (value !== null) return formatMetric(key,value);
  return key === 'travelEstimateCents' ? 'No estimate' : 'Unavailable';
}
export function formatPercent(tenths: bigint | null) {
  if (tenths === null) return 'Unavailable';
  const n = tenths < 0n ? -tenths : tenths;
  return (tenths < 0n ? '−' : '') + n / 10n + '.' + n % 10n + '%';
}
export function formatMetric(key: Metric, value: bigint) {
  if (key.endsWith('Cents')) return formatMoney(value);
  if (key.endsWith('Distance')) {
    const remainder = String(value % 10000n).padStart(4, '0').replace(/0+$/, '');
    return (value / 10000n).toLocaleString('en-US') + (remainder ? '.' + remainder : '') + ' mi';
  }
  if (key.endsWith('Micros')) {
    if (value > 0n && value < 60_000_000n) return '<1 min';
    const minutes = value / 60_000_000n;
    return (minutes / 60n).toLocaleString('en-US') + 'h ' + String(minutes % 60n).padStart(2, '0') + 'm';
  }
  return value.toLocaleString('en-US');
}
