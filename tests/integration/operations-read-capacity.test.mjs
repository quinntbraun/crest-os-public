// P19 model-size check. Exercises real reader contracts and cursor boundaries,
// without database, network, UI, or full F8 restore claims. Synthetic data only.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseCustomer} from '../../src/customer/customer-contract.ts';
import {parseJobListPage} from '../../src/operations/confirmed-job-read-contract.ts';
import {confirmedJobRecords} from '../fixtures/confirmed-job-records.ts';
import {customerFixture} from '../support/customer-fixture.ts';

const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const stamp = minutes => new Date(Date.UTC(2026, 0, 1, 0, minutes)).toISOString().replace('.000Z', '.000000Z');
const customers = 10_000;
const pageSize = 50;
const pages = 1_000;
const minutesPerDay = 1440;

test('10,000 customer records and 50,000 saved jobs preserve customer linkage and ordered page bounds', t => {
  const {q: {businessId}, summary} = confirmedJobRecords();
  const directory = new Map();
  const customerStart = performance.now();
  for (let i = 0; i < customers; i++) {
    const customer = parseCustomer(customerFixture({
      business_id: businessId, id: id(i), display_name: 'Synthetic customer ' + i,
      operation_id: id(100_000 + i),
    }), businessId);
    directory.set(customer.id, customer);
  }
  assert.equal(directory.size, customers);
  t.diagnostic('Directory generation and parsing ms ' + (performance.now() - customerStart).toFixed(2));

  const counts = new Map();
  const timings = [];
  let request;
  for (let p = 0; p < pages; p++) {
    // Fifty business days per request range. The generated visits never span
    // a range boundary, and the next page carries the previous row's cursor.
    const dayStart = p * minutesPerDay;
    if (p % 50 === 0) {
      request = {businessId, from: stamp(dayStart), until: stamp(dayStart + 50 * minutesPerDay),
        afterStart: null, afterJob: null, pageSize};
    }
    const jobs = Array.from({length: pageSize}, (_, j) => {
      const index = p * pageSize + j;
      const customer = directory.get(id(index % customers));
      const start = dayStart + 480 + 60 * Math.floor(j / 5);
      return {
        ...summary, jobId: id(200_000 + index), appointmentId: id(300_000 + index),
        operatorId: id(400_000 + j % 5), customerId: customer.id, customerName: customer.display_name,
        timezone: 'America/Indiana/Indianapolis', startAt: stamp(start), endAt: stamp(start + 60),
      };
    });
    const envelope = {schemaVersion: 1, businessId, jobs, hasMore: p % 50 !== 49};
    const start = performance.now();
    const result = parseJobListPage(envelope, request);
    timings.push(performance.now() - start);
    assert.equal(result.jobs.length, pageSize);
    for (const [j, job] of result.jobs.entries()) {
      assert.equal(job.jobId, id(200_000 + p * pageSize + j));
      assert.equal(directory.get(job.customerId).display_name, job.customerName);
      counts.set(job.customerId, (counts.get(job.customerId) ?? 0) + 1);
    }
    const last = result.jobs.at(-1);
    request = {...request, afterStart: last.startAt, afterJob: last.jobId};
    if (p === 0) assert.throws(() => parseJobListPage(envelope, request));
  }
  assert.equal(counts.size, customers);
  for (const count of counts.values()) assert.equal(count, 5);
  timings.sort((a, b) => a - b);
  const total = timings.reduce((sum, ms) => sum + ms, 0);
  t.diagnostic(JSON.stringify({
    node: process.version, customers, visits: pages * pageSize, pages, pageSize,
    parseTotalMs: Number(total.toFixed(2)), parsePageP95Ms: Number(timings[Math.ceil(pages * .95) - 1].toFixed(3)),
  }));
});
