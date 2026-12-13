import {expect, it} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ScheduleAgenda} from '../../src/app/schedule/agenda';
import {bookingContextFixture} from '../fixtures/booking-context';
import {parseJobListPage} from '../../src/operations/confirmed-job-read-contract';
import {loadedAppointmentOverlaps} from '../../src/client/schedule-agenda-overlaps';
import {parseLeadConversionCollection} from '../../src/customer/lead-conversion-record';
import {
  conversionBusiness, conversionLinkFixture, conversionRecordFixture,
} from '../support/lead-conversion-record-fixture';

const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

it('matches a pairwise oracle across nested, chained, cancelled and touching microsecond intervals', () => {
  const stamp = (n: number) => '2026-11-01T05:00:00.' + String(n).padStart(6, '0') + 'Z';
  for (let sample = 1; sample <= 50; sample++) {
    const visits = Array.from({length: 50}, (_, i) => {
      const start = (i * 191 + sample * 37) % 101;
      return {
        jobId: id(i), operatorId: id((i + sample) % 4),
        state: (i * sample) % 7 === 0 ? 'cancelled' as const : 'scheduled' as const,
        startAt: stamp(start), endAt: stamp(start + 1 + (i * sample) % 13),
      };
    });
    const expected = visits.filter(a => a.state !== 'cancelled' && visits.some(b =>
      a !== b && a.operatorId === b.operatorId && b.state !== 'cancelled'
      && b.startAt < a.endAt && a.startAt < b.endAt));
    expect(loadedAppointmentOverlaps(visits)).toEqual(new Set(expected.map(item => item.jobId)));
  }
});

it('keeps a different operator and cancellations out of a busy calendar', () => {
  const visits = Array.from({length: 50000}, (_, i) => ({
    operatorId: i % 2 ? 'a' : 'b', jobId: id(i),
    state: i % 10 === 0 ? 'cancelled' as const : 'scheduled' as const,
    startAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString().replace('000Z', '000000Z'),
    endAt: new Date(Date.UTC(2026, 0, 1, 0, i + 2)).toISOString().replace('000Z', '000000Z'),
  }));
  expect(measure('50000 staggered visits', () => loadedAppointmentOverlaps(visits)).size).toBe(0);
});

// Time only the product code. Fixture creation, assertions and logging are outside
// each sample. Local numbers are diagnostic, never a release latency threshold.
function measure<T>(name: string, run: () => T) {
  const result = run();
  if (process.env.CREST_MEASURE_OPERATIONS === '1') {
    const samples = Array.from({length: 11}, () => {
      const start = performance.now();
      run();
      return performance.now() - start;
    }).sort((a, b) => a - b);
    console.log(name, 'median ms', samples[5]!.toFixed(3));
  }
  return result;
}

it('marks all loaded visits in a dense schedule without mutating the agenda', () => {
  const visits = Array.from({length: 2000}, (_, i) => ({
    operatorId: 'first', jobId: id(2000 - i), state: 'scheduled' as const,
    startAt: '2026-12-01T12:00:00.000000Z', endAt: '2026-12-01T13:00:00.000000Z',
  }));
  const overlaps = measure('2000 overlapping visits', () => loadedAppointmentOverlaps(visits));
  expect(overlaps.size).toBe(visits.length);
  expect(visits.every((visit, i) => visit.jobId === id(2000 - i) && overlaps.has(visit.jobId))).toBe(true);
});

it('renders a loaded 50-visit agenda in business time with each appointment in its own zone', () => {
  const {summary: base, q: {businessId}} = bookingContextFixture();
  const timezone = 'America/Indiana/Indianapolis';
  const jobs = Array.from({length: 50}, (_, i) => ({
    ...base, jobId: id(i), state: 'scheduled' as const,
    startAt: '2026-11-01T03:30:00.000000Z', endAt: '2026-11-01T07:00:00.000000Z',
    timezone: i === 49 ? 'UTC' : timezone,
  }));
  const {jobs: rows} = parseJobListPage({schemaVersion: 1, businessId, jobs, hasMore: false}, {
    businessId, from: '2026-10-31T04:00:00.000000Z', until: '2026-11-02T05:00:00.000000Z',
    afterStart: null, afterJob: null, pageSize: 50,
  });
  const render = () => renderToStaticMarkup(createElement(ScheduleAgenda, {
    dates: {fromDate: '2026-10-31', throughDate: '2026-11-01'}, mode: 'custom',
    rows, timezone, hasMore: false, busy: false, open: () => {}, more: () => {}, headingRef: null,
  }));
  const markup = measure('50-visit agenda including static React render', render);
  expect(markup.match(/data-schedule-job=/g)).toHaveLength(50);
  expect(markup).toContain('dateTime="2026-10-31"');
  expect(markup).toContain('50 loaded visits have overlapping appointment times');
  expect(markup).toContain('UTC');
  expect(markup).toContain('Oct 31');
  expect(markup).toContain('Nov 1');
});

it('retains all links in a large conversion with many sources for one destination', () => {
  const base = conversionRecordFixture();
  const vehicles = Array.from({length: 400}, (_, i) => ({
    ...base.request.vehicles[0]!, linkId: id(i), leadVehicleId: id(1000 + i),
  }));
  const parent = {...base, request: {...base.request, vehicles, addresses: []}};
  const children = vehicles.map(({linkId, leadVehicleId}) =>
    conversionLinkFixture('vehicle', {id: linkId, lead_vehicle_id: leadVehicleId})).reverse();
  const parsed = measure('400 linked vehicles', () =>
    parseLeadConversionCollection([parent], children, conversionBusiness));
  expect(parsed.links.map(link => link.id)).toEqual(vehicles.map(vehicle => vehicle.linkId));
  expect(children[0]!.id).toBe(id(399));
});

it('keeps 1000 independent conversions paired with their respective link and actor', () => {
  const base = conversionRecordFixture();
  const parents = Array.from({length: 1000}, (_, i) => {
    const conversionId = id(i), leadId = id(i + 1000), operationId = id(i + 2000);
    const vehicles = [{...base.request.vehicles[0]!, linkId: id(i + 3000), leadVehicleId: id(i + 4000)}];
    return conversionRecordFixture({
      id: conversionId, lead_id: leadId, operation_id: operationId,
      request: {...base.request, conversionId, leadId, operationId, vehicles, addresses: []},
    });
  });
  const links = parents.map((parent, i) => conversionLinkFixture('vehicle', {
    id: id(i + 3000), conversion_id: parent.id, lead_id: parent.lead_id,
    operation_id: parent.operation_id, lead_vehicle_id: id(i + 4000),
  })).reverse();
  const result = measure('1000 conversions', () =>
    parseLeadConversionCollection(parents, links, conversionBusiness));
  expect(result.links.map(link => link.conversion_id)).toEqual(parents.map(parent => parent.id));

  const swapped = [...links];
  swapped[0] = {...links[0]!, id: links[1]!.id};
  swapped[1] = {...links[1]!, id: links[0]!.id};
  expect(() => parseLeadConversionCollection(parents, swapped, conversionBusiness)).toThrow();
});
