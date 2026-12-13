import {amount, bases, formatMoney, formatPercent, indicators, metrics, reportedAmount, reportedValue} from '../reports/owner-metrics.ts';
import type {Metric} from '../reports/owner-metrics.ts';
import type {ActivityReport, ActivitySource} from '../reports/owner-activity.ts';
import {workbookSources, distanceUnits} from '../reports/complete-sources.ts';
import type {PageReader} from '../reports/complete-sources.ts';
import {reportWorkbook} from '../reports/report-workbook.ts';
import type {ReportSheet, WorkbookCell, WorkbookColumn} from '../reports/report-workbook.ts';
import type {ReportCsv} from './report-csv';
import type {ReportPdf} from './report-pdf';
import {sealReportBytes} from './report-handoff';
import type {Progress} from './report-handoff';

export type ActivityFile = 'journalLines' | 'trips' | 'summary';
type Data = {report: ActivityReport; rows: readonly ActivitySource[]; file: ActivityFile};
const profiles = {
  journalLines: {kind: 'general_ledger', title: 'General ledger', stem: 'general-ledger', units: 'USD', basis: bases.ledger},
  trips: {kind: 'mileage_history', title: 'Mileage log', stem: 'mileage-log', units: 'Miles', basis: bases.mileage},
  summary: {kind: 'operating_summary', title: 'Operating review', stem: 'operating-review', units: 'USD',
    basis: 'Posted financial activity, customer receipts, confirmed schedules and actual completion cohorts. Live queues are independent of the dates.'},
} as const;
const period = (r: ActivityReport) => r.fromOn + ' to ' + r.throughOn;
const coverage = (r: ActivityReport) => 'Financial cutoff ' + r.asOf + '. ' +
  (r.openingIncluded ? 'Posted openings included.' : 'No posted openings.') +
  ' Coverage and reconciliation unverified. Report v' + r.version + '.';
const common = (r: ActivityReport) => ({
  businessId: r.businessId, period: period(r), observedAt: r.observedAt, timeZone: r.timeZone,
});
const ledgerColumns = [
  'category', 'account', 'accountType', 'classification', 'entry', 'event', 'groupId', 'period', 'posted',
  'template', 'templateVersion', 'movementId', 'allocation', 'item', 'receivable', 'fund', 'payment',
  'creditId', 'expense', 'payable', 'tip', 'taxMovement',
];
const mileageColumns = [
  'leg', 'vehicle', 'purpose', 'movement', 'status', 'from', 'to', 'started', 'ended', 'job', 'evidence',
  'method', 'actual', 'estimate', 'estimateSource', 'odometerStart', 'odometerEnd', 'confirmed', 'assignment', 'jobShares',
];
const columnLabels: Record<string, string> = {
  leg: 'Physical leg ID', vehicle: 'Driven vehicle ID', purpose: 'Purpose', movement: 'Vehicle use',
  status: 'Evidence status', from: 'Origin', to: 'Destination', started: 'Departed UTC', ended: 'Arrived UTC',
  job: 'Job ID', evidence: 'Evidence ID', method: 'Distance source', actual: 'Raw actual miles',
  estimate: 'Raw estimate miles', estimateSource: 'Estimate source', odometerStart: 'Odometer start',
  odometerEnd: 'Odometer end', confirmed: 'Confirmed UTC', assignment: 'Assignment', jobShares: 'Job shares (JSON)',
  category: 'Account code', account: 'Account ID', accountType: 'Account type', classification: 'Purpose',
  entry: 'Entry ID', event: 'Event ID', groupId: 'Group ID', period: 'Period ID', posted: 'Posted UTC',
  template: 'Template', templateVersion: 'Template version', movementId: 'Movement ID', allocation: 'Allocation ID',
  item: 'Invoice item ID', receivable: 'Receivable ID', fund: 'Fund lot ID', payment: 'Payment ID',
  creditId: 'Credit ID', expense: 'Posted expense ID', payable: 'Payable ID', tip: 'Tip realization ID',
  taxMovement: 'Tax movement ID',
};
const money = (value: string | undefined) => formatMoney(BigInt(value!)).replace('−', '-');
const unit = (key: Metric) => key.endsWith('Cents') ? 'USD cents' :
  key.endsWith('Micros') ? 'Microseconds' : key.endsWith('Distance') ? '1/10000 mile' : 'Count';
const summaryKeys = Object.keys(metrics) as Metric[];
function operatingRates(report:ActivityReport) {
  const result=indicators(report.totals);
  const ratio=(label:string,value:bigint|null,basis:string) =>
    [label,formatPercent(value),value,'Tenths of 1%',basis] as const;
  const cash=(label:string,value:bigint|null,basis:string) =>
    [label,value===null?'Unavailable':formatMoney(value),value,'USD cents',basis] as const;
  return [
    ratio('Recorded margin',result.margin,'Net book income over positive book revenue'),
    ratio('Lead conversion',result.close,'Won leads from the creation cohort, excluding duplicates'),
    ratio('Repeat customers',result.repeat,'Customers with earlier encounters as a share of customers served'),
    ratio('Completion rate',result.completion,bases.schedule),
    ratio('Cancellation rate',result.cancellation,bases.schedule),
    cash('Average ticket',result.averageTicket,'Billed service value for completed jobs with finalized billing'),
    cash('Service revenue per active hour',result.revenuePerHour,'Requires complete timing and billing'),
    cash('Job contribution',result.contribution,'Billed service less assigned costs and travel estimates. Excludes overhead and owner labor.'),
    cash('Contribution per active hour',result.contributionPerHour,'Requires complete timing, billing and reviewed job costs'),
  ];
}

function sourceSheet({report, rows, file}: Data): ReportSheet {
  if (file === 'summary') {
    return {
      name: 'Operating review',
      columns: [
        {label: 'Metric', width: 41}, {label: 'Display', width: 24}, {label: 'Exact units', width: 22},
        {label: 'Unit', width: 19}, {label: 'Basis', width: 85},
      ],
      rows: [
        ...summaryKeys.map(key => [metrics[key][0], reportedValue(report.totals,key),
          reportedAmount(report.totals,key), unit(key), bases[metrics[key][1]]]),
        ...operatingRates(report),
      ],
    };
  }
  const journal = file === 'journalLines';
  const details = journal ? ledgerColumns : mileageColumns;
  const columns: WorkbookColumn[] = [
    {label: journal ? 'Effective date' : 'Departure date', width: 17},
    {label: journal ? 'Line ID' : 'Leg version ID', width: 40},
    {label: journal ? 'Account name' : 'Trip', width: 32},
    {label: journal ? 'Debit' : 'Confirmed miles', width: 18, unit: journal ? 'cents' : 'distance'},
    {label: journal ? 'Credit' : 'Estimated miles', width: 18, unit: journal ? 'cents' : 'distance'},
    ...details.map(key => ({label: columnLabels[key]!, width: 36})),
  ];
  const records = rows.map(row => {
    const d = row.details;
    const values: WorkbookCell[] = [row.day, row.id, row.label];
    if (journal) values.push(BigInt(d.debit!), BigInt(d.credit!));
    else values.push(d.status === 'confirmed_actual' ? distanceUnits(d.actual) : null,
      d.status === 'estimated' ? distanceUnits(d.estimate) : null);
    return [...values, ...details.map(key => d[key] ?? null)];
  });
  return {name: profiles[file].title, columns, rows: records};
}

export function operatingCsv(data: Data): ReportCsv {
  const {file, report} = data;
  const {kind, stem, units, basis} = profiles[file];
  const sheet = sourceSheet(data);
  const totals: readonly Metric[] = file === 'journalLines' ? ['journalLines','debitCents','creditCents'] :
    file === 'trips' ? ['trips','actualDistance','estimatedDistance','missingMileage'] : [];
  return {
    scope: {...common(report), kind, units, filename: 'crest-' + stem + '-' + report.fromOn + '-' + report.throughOn + '.csv'},
    rows: [
      ['Basis', basis], ['Coverage', coverage(report)], ['Snapshot SHA-256', report.snapshot],
      ...totals.map(key => [metrics[key][0], amount(report.totals, key), unit(key)]),
      [],
      sheet.columns.map(col => col.label + (col.unit === 'cents' ? ' (cents)' : col.unit === 'distance' ? ' (1/10000 mile)' : '')),
      ...sheet.rows.map(row => row.map(value => value ?? '')),
    ],
  };
}

export function operatingPdf({file, report, rows}: Data): ReportPdf {
  const {kind, stem, title, units, basis} = profiles[file];
  if (rows.length > 9999) throw Error('REPORT_SIZE_LIMIT');
  const info = {...common(report), kind, title, basis, units, coverage:coverage(report),
    filename:'crest-' + stem + '-' + report.fromOn + '-' + report.throughOn + '.pdf'};
  const formatted = (key: Metric) => reportedValue(report.totals,key).replace('−', '-');
  if (file === 'summary') {
    return {...info, columns:[{label:'Metric',weight:3},{label:'Basis',weight:4},{label:'Recorded',weight:2,numeric:true}],
      rows:[
        ...summaryKeys.map(key=>({cells:[metrics[key][0],bases[metrics[key][1]],formatted(key)],
          emphasis:['incomeCents','netCashCents','completedJobs','actualDistance'].includes(key)})),
        ...operatingRates(report).map(([label,display,,,basis])=>({cells:[label,basis,display.replace('−','-')]})),
      ]};
  }
  if (file === 'journalLines') {
    return {...info, columns:[
      {label:'Effective',weight:2}, {label:'Account',weight:3}, {label:'Entry and line IDs',weight:7},
      {label:'Source',weight:4}, {label:'Debit',weight:2.5,numeric:true}, {label:'Credit',weight:2.5,numeric:true},
    ], rows:[
      ...rows.map(row => {
        const d = row.details;
        return {cells:[row.day!, d.category + ' · ' + row.label, d.entry + '\n' + row.id,
          d.template + ' · ' + d.classification + '\n' + d.event, money(d.debit), money(d.credit)]};
      }),
      {cells:['Total',rows.length + ' lines','','',formatted('debitCents'),formatted('creditCents')], emphasis:true},
    ]};
  }
  return {...info, columns:[
    {label:'Departure',weight:2.1}, {label:'Purpose and leg ID',weight:5}, {label:'Use and vehicle ID',weight:5},
    {label:'Evidence',weight:3.5}, {label:'Actual mi',weight:2.7,numeric:true}, {label:'Est. mi',weight:2.7,numeric:true},
  ], rows:[
    ...rows.map(row => {
      const d = row.details;
      return {cells:[row.day!,row.label + '\n' + d.leg,d.movement + '\n' + (d.vehicle ?? 'Unknown'),
        d.status + (d.method ? '\n' + d.method : ''),d.status==='confirmed_actual'?d.actual!:'',
        d.status==='estimated'?d.estimate!:'']};
    }),
    {cells:['Total',rows.length + ' trips','','',formatted('actualDistance'),formatted('estimatedDistance')],emphasis:true},
  ]};
}

function amountsByAccount(rows: readonly ActivitySource[], name: string, types: readonly string[]): ReportSheet {
  const accounts = new Map<string, {label: string; id: string; type: string; debit: bigint; credit: bigint}>();
  for (const {details:d, label} of rows) {
    if (!types.includes(d.accountType!) || d.template === 'P27') continue;
    const line = accounts.get(d.category!) ?? {label, id:d.account!, type:d.accountType!, debit:0n, credit:0n};
    if (line.id !== d.account) throw Error('ACCOUNT_IDENTITY_CHANGED');
    line.debit += BigInt(d.debit!);
    line.credit += BigInt(d.credit!);
    accounts.set(d.category!, line);
  }
  return {
    name,
    columns: [{label:'Account',width:15},{label:'Name',width:37},{label:'Class',width:23},
      {label:'Debit',width:18,unit:'cents'},{label:'Credit',width:18,unit:'cents'},
      {label:'Income effect',width:18,unit:'cents'},{label:'Account ID',width:40}],
    rows:[...accounts].sort(([a],[b])=>a.localeCompare(b)).map(([code, row])=>
      [code,row.label,row.type,row.debit,row.credit,row.credit-row.debit,row.id]),
  };
}

export async function operatingWorkbook(report: ActivityReport, read: PageReader, signal: AbortSignal, progress: Progress) {
  const sheets: ReportSheet[] = [{
    name:'Report details',
    columns:[{label:'Crest Detailing',width:30},{label:'Analysis and handoff',width:90}],
    rows:[
      ['Business ID',report.businessId],['Range',period(report)],['Time zone',report.timeZone],['Observed UTC',report.observedAt],
      ['Snapshot SHA-256',report.snapshot],['Currency','USD'],['Report version',String(report.version)],
      ['Coverage',coverage(report)],['First recorded posting',report.coverageStart],
      ['Ledger',bases.ledger],['Income','Invoice-issued recognition. Excludes opening journals, liability collections and draws.'],
      ['Mileage',bases.mileage],['Precision','IDs and numbers longer than 15 digits are stored as text for exact recovery.'],
    ],
  }, sourceSheet({report,file:'summary',rows:[]})];
  const sources = await workbookSources(report,read,signal,progress);
  const ledger = sources('journalLines');
  sheets.push(amountsByAccount(ledger,'Income and expenses',['revenue','contra_revenue','expense']));
  sheets.push(sourceSheet({report,file:'journalLines',rows:ledger}));
  sheets.push(sourceSheet({report,file:'trips',rows:sources('trips')}));
  for (const [key, name] of [
    ['netServiceCents','Service revenue'], ['netCashCents','Collections'],
    ['receivableCents','Receivables'], ['heldCents','Customer funds'], ['expenseCents','Expenses'],
  ] as const) {
    const records = sources(key);
    sheets.push({
      name,
      columns:[{label:'Date',width:16},{label:'Source',width:25},{label:'ID',width:40},{label:'Label',width:35},
        {label:'Amount',width:18,unit:'cents'},{label:'Customer ID',width:40},{label:'Service',width:30},
        {label:'Area',width:24},{label:'Lead source',width:24},{label:'Due date',width:16},
        {label:'Supporting links and classification (JSON)',width:80}],
      rows:records.map(row=>[row.day,row.kind,row.id,row.label,BigInt(row.amount),row.details.customer??null,
        row.details.service??null,row.details.area??null,row.details.source??null,row.details.due??null,JSON.stringify(row.details)]),
    });
  }
  const cents=(label:string):WorkbookColumn=>({label,width:19,unit:'cents'});
  const optional=(value:string|undefined)=>value===undefined?null:BigInt(value);
  sheets.push({
    name:'Trial balance',
    columns:[{label:'Account',width:15},{label:'Name',width:33},{label:'Type',width:24},
      cents('Period debit'),cents('Period credit'),cents('Ending debit'),cents('Ending credit'),{label:'Account ID',width:40}],
    rows:[...sources('trialAccounts')].sort((a,b)=>a.details.category!.localeCompare(b.details.category!))
      .map(({id,label,details:d})=>[d.category!,label,d.accountType!,BigInt(d.periodDebit!),BigInt(d.periodCredit!),
        BigInt(d.debit!),BigInt(d.credit!),id]),
  },{
    name:'Invoices',
    columns:[{label:'Issued',width:17},{label:'Number',width:22},{label:'Customer',width:33},{label:'Due',width:17},
      cents('Net discount'),cents('Net services'),cents('Tax'),cents('Original total'),
      {label:'Invoice ID',width:40},{label:'Job ID',width:40},{label:'Customer ID',width:40}],
    rows:sources('invoicedCents').map(({id,day,label,amount,details:d})=>[day,d.invoiceNumber!,label,d.due??null,
      BigInt(d.discount!),BigInt(d.net!),BigInt(d.tax!),BigInt(amount),id,d.job!,d.customer!]),
  },{
    name:'Payments',
    columns:[{label:'Received',width:17},{label:'Customer',width:32},cents('Gross'),{label:'Source type',width:20},
      {label:'Payment or source ID',width:40},{label:'Customer ID',width:40}],
    rows:sources('receivedCents').map(row=>[row.day,row.label,BigInt(row.amount),row.kind,row.id,row.details.customer??null]),
  },{
    name:'Reconciliation',
    columns:[{label:'Start',width:17},{label:'End',width:17},{label:'Status',width:20},cents('Opening'),
      cents('Rows'),cents('Closing'),cents('Difference'),{label:'Account ID',width:40},{label:'Statement ID',width:40},
      {label:'Approved UTC',width:32},{label:'Approval ID',width:40},{label:'Source SHA-256',width:68}],
    rows:sources('statementCount').map(({id,day,details:d})=>[d.from!,day,d.status!,BigInt(d.openingCents!),
      BigInt(d.signedRowsCents!),BigInt(d.closingCents!),BigInt(d.differenceCents!),d.account!,id,d.approvedAt??null,
      d.approval??null,d.fileSha256!]),
  },{
    name:'Completed jobs',
    columns:[{label:'Completed',width:17},{label:'Customer',width:33},{label:'Outcome',width:17},{label:'Cost review',width:19},
      cents('Billed service'),cents('Direct costs'),cents('Travel estimate'),cents('Contribution'),
      {label:'Active microseconds',width:23,unit:'integer'},{label:'Job ID',width:40},{label:'Review ID',width:40}],
    rows:sources('completedJobs').map(({id,label,day,details:d})=>[day,label,d.outcome!,d.costStatus!,optional(d.serviceCents),
      optional(d.assignedCents),optional(d.travelCents),optional(d.contributionCents),optional(d.activeMicros),id,d.costReview??null]),
  });
  progress('Assembling ' + sheets.length + ' worksheets…');
  const bytes = await reportWorkbook(sheets,signal);
  return sealReportBytes({...common(report),kind:'analysis_workbook',units:'USD',
    filename:'crest-analysis-' + report.fromOn + '-' + report.throughOn + '.xlsx'},bytes,signal);
}
