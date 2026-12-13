import {describe, expect, it} from 'vitest';
import {ActivityChanged, parseActivityReport, parseActivityRequest, summaryRequest} from '../../src/reports/owner-activity';
import {formatMoney, formatMetric, formatPercent, indicators} from '../../src/reports/owner-metrics';

const businessId = '10000000-0000-0000-0000-000000000000';
const snapshot = 'a'.repeat(64);
const filter = summaryRequest('2026-03-02', '2026-03-08');
const sourceFilter = {...filter, snapshot, metric: 'netServiceCents' as const};
const totals = {
  grossServiceCents: '1000', discountCents: '10', returnCents: '20', netServiceCents: '970',
  tipCents: '25', otherRevenueCents: '5', revenueCents: '1000', expenseCents: '1201', incomeCents: '-201',
  appliedCents: '100', receivedTipsCents: '25', excessCents: '2', receivedCents: '127', netCashCents: '127',
};
const report = {
  ...filter, version: 1, businessId, timeZone: 'America/Indiana/Indianapolis', currency: 'USD',
  asOf: '2026-03-07', observedAt: '2026-03-08T04:00:00.123456Z', openingIncluded: false,
  coverageStart: '2026-01-01', postedEvents: '4', snapshot, totalRows: '0', rows: [], totals,
};

describe('bounded, tenant-bound owner report', () => {
  it('clamps financial cutoff to the local day even when the calendar includes the future', () => {
    expect(parseActivityReport(report, businessId, filter).asOf).toBe('2026-03-07');
  });
  it.each([
    {businessId: '20000000-0000-0000-0000-000000000000'}, {currency: 'EUR'}, {timeZone: 'America/Not_a_zone'},
    {throughOn: '2026-03-09'}, {asOf: '2026-03-08'}, {totalRows: '1'}, {postedEvents: '0'}, {unrequested: 1},
    {totals: {...totals, incomeCents: '1000'}}, {totals: {...totals, unpostedSales: '4'}},
    {totals: {...totals, netServiceCents: '1000'}}, {totals: {...totals, netCashCents: '125'}},
    {totals: {...totals, openLegs: '3', trips: '2'}}, {totals: {...totals, completedJobs: '1'}},
    {totals: {...totals, scheduledJobs: '4', cancelledJobs: '5'}}, {totals: {leads: '2', wonLeads: '3'}},
  ])('refuses inconsistent reports %j', change => {
    expect(() => parseActivityReport({...report, ...change}, businessId, filter)).toThrow();
  });
  it.each([
    {offset: 1}, {offset: -50}, {metric: 'constructor'}, {metric: 'unknown'}, {snapshot: null},
    {dimension: 'movement'}, {dimension: 'service', group: ''}, {group: 'unbound'}, {throughOn: '2026-01-31'},
    {throughOn: '2026-02-29'}, {fromOn: '1800-01-01'}, {raw: true},
  ])('rejects unbound page requests %j', change => {
    expect(() => parseActivityRequest({...sourceFilter, ...change})).toThrow();
  });
  it('refuses changed snapshots, duplicate IDs, hidden fields and partial result sets', () => {
    const row = {kind: 'line', id: businessId, day: filter.fromOn, label: 'Service', amount: '970', details: {service: 'Wash'}};
    const source = {...report, ...sourceFilter, totalRows: '1', rows: [row]};
    expect(parseActivityReport(source, businessId, sourceFilter).rows).toEqual([row]);
    const reject = (change: unknown) => parseActivityReport(change, businessId, sourceFilter);
    expect(() => reject({changed: true})).toThrow(ActivityChanged);
    expect(() => reject({...source, snapshot: 'f'.repeat(64)})).toThrow();
    expect(() => reject({...source, totalRows: '2', rows: [row, row]})).toThrow();
    expect(() => reject({...source, rows: [{...row, details: {credentials: 'removed'}}]})).toThrow();
    expect(() => reject({...source, rows: []})).toThrow();
    expect(() => reject({...source, rows: [{...row, amount: '960'}]})).toThrow();
  });
  it('ties grouped totals to the original report and scopes records to the exact group', () => {
    const request = {...sourceFilter, dimension: 'service' as const};
    const row = {key: 'Ceramic', label: 'Ceramic', count: '1', amount: '970'};
    const result = {...report, ...request, totalRows: '1', rows: [row]};
    expect(parseActivityReport(result, businessId, request).rows).toEqual([row]);
    expect(() => parseActivityReport({...result, rows: [{...row, amount: '1'}]}, businessId, request)).toThrow();
    const group = {...request, group: 'Ceramic'};
    const item = {kind: 'line', id: businessId, day: filter.fromOn, label: 'Service', amount: '970', details: {service: 'Other'}};
    expect(() => parseActivityReport({...result, ...group, rows: [item]}, businessId, group)).toThrow();
  });
});

describe('owner metrics', () => {
  it('preserves exact amounts, signs, minute boundaries and mileage precision', () => {
    expect(formatMoney(-900719925474099501n)).toBe('−$9,007,199,254,740,995.01');
    expect(formatMetric('actualDistance', 105002n)).toBe('10.5002 mi');
    expect(formatMetric('estimatedDistance', 101000n)).toBe('10.1 mi');
    expect(formatMetric('travelMicros', 3_600_000_000n)).toBe('1h 00m');
    expect(formatMetric('activeMicros', 1000n)).toBe('<1 min');
    expect(formatPercent(indicators(totals).margin)).toBe('−20.1%');
  });
  it('does not show revenue per hour without all billing and timing', () => {
    const billed = {completedJobs: '2', billedJobs: '2', ticketCents: '30001', cohortMicros: '7200000000'};
    expect(indicators(billed).averageTicket).toBe(15001n);
    expect(indicators(billed).revenuePerHour).toBe(15001n);
    expect(indicators({...billed, missingTiming: '1'}).revenuePerHour).toBeNull();
    expect(indicators({...billed, pendingBilling: '1'}).revenuePerHour).toBeNull();
    expect(indicators({}).averageTicket).toBeNull();
    expect(indicators({revenueCents: '-3'}).margin).toBeNull();
    expect(indicators({}).repeat).toBeNull();
  });
});
