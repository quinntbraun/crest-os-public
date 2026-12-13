import { parseCustomerStatement, parseStatementRequest } from '../../src/reports/customer-statement.ts';
import { ActivityChanged } from '../../src/reports/owner-activity.ts';
import { committed } from '../support/invoice-outstanding-fixture.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { seedStatement } from '../support/customer-statement180.mjs';
import { withFieldFixture } from '../support/field-record-fixture.mjs';

test('customer statements and the original billed vehicles', { timeout: 300000 }, async (t) =>
  withFieldFixture(async (f) => {
    const finance = await f.role('crest_finance_preview');
    const { owner, invoice, pay, mutate, today, channel } = await seedStatement({ ...f, finance });
    const { customer, business, vehicle } = owner;
    const args = (kind = 'customer', section = 'invoices', charge = null, offset = 0, snapshot = null) => [
      ...owner.auth(),
      kind,
      kind === 'customer' ? customer : vehicle,
      section,
      charge,
      offset,
      snapshot,
    ];
    const raw = (values, connection = finance) => f.call(connection, 'read_owner_statement180', values);
    const load = async (...a) => {
      const params = args(...a);
      const [kind, target, section, receivableId, offset, snapshot] = params.slice(8);
      const request = parseStatementRequest({ kind, target, section, receivableId, offset, snapshot });
      const output = await raw(params);
      const page = parseCustomerStatement(output, business, request);
      assert.deepEqual(page, output);
      return page;
    };
    assert.equal(invoice.totalCents, '25000');
    const first = await load();
    assert.equal(first.outstandingCents, '25000');
    await t.test('statement, customers, payment details and as-of snapshots', async () => {
      assert.equal(first.rows.length, 1);
      assert.equal(first.rows[0].id, invoice.invoiceId);
      assert.equal(first.rows[0].receivableId, invoice.receivableId);
      assert.deepEqual(first.rows, (await load('vehicle')).rows);
      assert.equal((await load('customer', 'cash')).rows.length, 0);
      const received = await pay('10000');
      await assert.rejects(load('customer', 'cash', null, 0, first.snapshot), ActivityChanged);
      const current = await load('customer', 'outstanding');
      const bill = current.rows[0];
      assert.equal(bill.allocatedCents, '10000');
      assert.equal(bill.originalCents, '25000');
      assert.equal(bill.balanceCents, '15000');
      const cash = await load('customer', 'cash', null, 0, current.snapshot);
      assert.equal(cash.rows[0].signedCents, '10000');
      const applied = await load('vehicle', 'activity', bill.receivableId);
      assert.deepEqual(applied.charge, bill);
      assert.equal(applied.rows[0].action, 'received');
      assert.equal(applied.rows[0].signedCents, '-10000');
      assert.equal(applied.rows[0].paymentId, cash.rows[0].id);
      assert.equal(applied.rows[0].channel, 'Fictional balance bank');
      await pay('15000');
      const settled = await load('vehicle', 'outstanding');
      assert.equal(settled.rows.length, 0);
      assert.equal(settled.outstandingCents, '0');
      assert.equal((await load()).rows[0].balanceCents, '0');
      const allocation = received.applications[0].id;
      await committed(finance, 'record_fictional_collection_failure', [
        ...mutate(),
        randomUUID(),
        received.paymentId,
        customer,
        'recording_error',
        null,
        null,
        today,
        '1000',
        'Correction reviewed',
        'Fictional recording error',
        null,
        JSON.stringify([{ kind: 'allocation', sourceId: allocation, firstCent: '1', lastCent: '1000' }]),
      ]);
      const back = await load('vehicle', 'activity', bill.receivableId);
      assert.equal(back.rows[0].action, 'failed');
      assert.equal(back.charge.reopenedCents, '1000');
      assert.equal(back.outstandingCents, '1000');
      const flow = await load('customer', 'cash');
      assert.equal(flow.rows.find((row) => row.action === 'failure').signedCents, '-1000');
      for (let n = 1; n <= 8; n++) await pay(String(n));
      const changes = await load('customer', 'activity', bill.receivableId);
      const last = await load('customer', 'activity', bill.receivableId, 10, changes.snapshot);
      assert.equal(changes.totalRows, '11');
      assert.equal(changes.rows.length, 10);
      assert.equal(last.rows.length, 1);
      assert.equal(new Set([...changes.rows, ...last.rows].map((r) => r.id)).size, 11);
      assert.equal(last.rows[0].paymentId, received.paymentId);
      assert.equal(changes.charge.balanceCents, '964');
      const request = parseStatementRequest({
        kind: 'customer',
        target: customer,
        section: 'invoices',
        receivableId: null,
        offset: 0,
        snapshot: null,
      });
      for (const patch of [
        { currency: 'EUR' },
        { timeZone: 'Not a valid zone' },
        { target: vehicle },
        { overdueCents: '25001' },
        { outstandingCents: '1' },
        { openingIncluded: null },
        { rows: [{ ...first.rows[0], allocatedCents: '10' }] },
        { rows: [{ ...first.rows[0], customerId: randomUUID() }] },
      ]) {
        assert.throws(() => parseCustomerStatement({ ...first, ...patch }, business, request));
      }
    });
    await t.test(
      'customer held funds remain separate from the invoice until deliberately applied',
      async () => {
        const funds = randomUUID(),
          admin = f.admin;
        await committed(finance, 'save_finance_account', [
          ...mutate(),
          1,
          funds,
          '0',
          {
            identity: {
              code: '2000',
              accountType: 'liability',
              normalSide: 'credit',
              controlKind: 'customer_funds',
              reportRole: 'customer_funds',
            },
            name: 'Fictional customer funds',
            active: true,
            reason: null,
          },
        ]);
        await committed(finance, 'approve_fixed_finance_mapping', [
          ...mutate(),
          'customer_funds',
          '0',
          funds,
          '2026-01-01',
          'Fictional review',
        ]);
        const mapping = (
          await admin.query(
            "SELECT id FROM crest.account_mapping_versions WHERE business_id=$1 AND purpose='customer_funds'",
            [owner.business],
          )
        ).rows[0].id;
        const received = await committed(finance, 'record_direct_fictional_receipt_with_funds', [
          ...mutate(),
          randomUUID(),
          customer,
          channel,
          '1',
          today,
          '2000',
          'Fictional settled receipt',
          null,
          { namespace: 'ledger', id: randomUUID(), rawReference: 'Fictional inflow' },
          { [invoice.receivableId]: '900' },
          mapping,
        ]);
        const paid = await load();
        assert.equal(paid.heldCents, '1100');
        assert.equal(paid.outstandingCents, '64');
        const cash = await load('customer', 'cash');
        const rest = await load('customer', 'cash', null, 10, cash.snapshot);
        const receipt = cash.rows.concat(rest.rows).find((r) => r.id === received.paymentId);
        assert.equal(receipt.signedCents, '2000');
        assert.equal(receipt.heldCents, '1100');
        assert.equal(receipt.appliedCents, '900');
        await committed(finance, 'apply_fictional_customer_funds', [
          ...mutate(),
          randomUUID(),
          received.heldFunds.lotId,
          invoice.receivableId,
          customer,
          today,
          '901',
          '964',
          'Fictional application',
        ]);
        const settled = await load('customer', 'activity', invoice.receivableId);
        assert.equal(settled.outstandingCents, '0');
        assert.equal(settled.rows[0].action, 'applied');
        assert.equal(settled.heldCents, '1036');
        const billed = await load('vehicle', 'activity', invoice.receivableId);
        assert.equal(billed.rows[1].signedCents, '-900');
        assert.equal(billed.rows[1].grossCents, '2000');
        assert.equal(billed.heldCents, null);
      },
    );
    await t.test('a complimentary document carries no receivable', async () => {
      const zero = await seedStatement({ ...f, finance }, undefined, true);
      const request = parseStatementRequest({
        kind: 'vehicle',
        target: zero.owner.vehicle,
        section: 'invoices',
        receivableId: null,
        offset: 0,
        snapshot: null,
      });
      const data = await raw([
        ...zero.owner.auth(),
        'vehicle',
        zero.owner.vehicle,
        'invoices',
        null,
        0,
        null,
      ]);
      const page = parseCustomerStatement(data, zero.owner.business, request);
      assert.equal(page.rows[0].originalCents, '0');
      assert.equal(page.rows[0].receivableId, null);
      assert.equal(page.rows[0].balanceCents, '0');
    });
    await t.test('a changed original refuses to present a convincing balance', async () => {
      const c = f.admin;
      await c.query('BEGIN');
      try {
        await c.query('SET LOCAL session_replication_role=replica');
        await c.query(
          'UPDATE crest.receivable_items SET original_cents=original_cents+1 WHERE business_id=$1 AND id=$2',
          [business, invoice.receivableId],
        );
        await c.query('SET LOCAL ROLE crest_finance_preview');
        await assert.rejects(raw(args(), c), { code: '23514' });
      } finally {
        await c.query('ROLLBACK');
      }
    });
    await t.test('wrong authority or unrelated charges never disclose activity', async () => {
      for (const connection of [f.web, f.worker, await f.role('crest_export')]) {
        await assert.rejects(raw(args(), connection), { code: '42501' });
      }
      await assert.rejects(raw([...f.auth(), ...args().slice(8)]), { code: '22023' });
      await assert.rejects(raw(args('vehicle', 'cash')), { code: '22023' });
      await assert.rejects(load('vehicle', 'activity', randomUUID()), { code: '22023' });
    });
  }),
);
