import {expect, it} from 'vitest';
import {incomePeriod} from '../../src/client/income-period';

const zone = 'America/Indiana/Indianapolis';

it('selects the business day and year before local midnight on New Year’s Eve', () => {
  const clock = new Date('2027-01-01T04:59:59Z');
  expect(incomePeriod('day', zone, clock)).toEqual({fromDate: '2026-12-31', throughDate: '2026-12-31'});
  expect(incomePeriod('year', zone, clock)).toEqual({fromDate: '2026-01-01', throughDate: '2026-12-31'});
  expect(incomePeriod('year', 'UTC', clock)).toEqual({fromDate: '2027-01-01', throughDate: '2027-01-01'});
});

it.each([
  ['2026-03-08T07:30:00Z', '2026-03-02', '2026-03-08'],
  ['2026-11-01T05:30:00Z', '2026-10-26', '2026-11-01'],
  ['2026-11-01T06:30:00Z', '2026-10-26', '2026-11-01'],
  ['2026-11-02T05:00:00Z', '2026-11-02', '2026-11-02'],
  ['2026-01-01T12:00:00Z', '2025-12-29', '2026-01-01'],
])('starts accounting weeks on Monday and stops at the last admissible day at %s', (at, fromDate, throughDate) => {
  expect(incomePeriod('week', zone, new Date(at))).toEqual({fromDate, throughDate});
});

it('never asks a posted report for a future week or month end', () => {
  const now = new Date('2026-12-12T03:30:00Z');
  expect(incomePeriod('month', zone, now)).toEqual({fromDate: '2026-12-01', throughDate: '2026-12-11'});
  expect(incomePeriod('week', zone, now)).toEqual({fromDate: '2026-12-07', throughDate: '2026-12-11'});
});

it('includes the leap day and refuses an unknown time zone', () => {
  const clock = new Date('2024-03-01T00:00:01Z');
  expect(incomePeriod('month', zone, clock)).toEqual({fromDate: '2024-02-01', throughDate: '2024-02-29'});
  expect(() => incomePeriod('month', 'Unknown/Zone', clock)).toThrow();
});
