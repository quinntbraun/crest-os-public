import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { clearingJourney } from './clearing-journey177.mjs';
import { bookSession, configureBookAccounts } from './reviewed-books181.mjs';
import { verifyRecoveryPhysicalMoney } from '../../src/tooling/recovery-reviewed-books181.ts';
import { reviewedBooksAvailable } from '../../src/bookkeeping/reviewed-book-capability.ts';

export const expectedPhysical = {
  checks: 7,
  heldCents: '665',
  inTransitCents: '330',
  instrumentsMoved: 6,
  receipts: 9,
  failures: 3,
  transfers: 4,
};

export async function physicalJourney(context) {
  await clearingJourney(context);
  const { owner, admin, month } = context;
  const fixture = await configureBookAccounts(context);
  const { business, epoch, execute, state, current, sl } = fixture;
  const books = bookSession(context, fixture);
  await books.post(books.make());
  const back = (name, tail = []) => execute(admin, name, [...current.auth(), ...tail]);
  const invoke = (name, tail = []) => execute(admin, name, [...current.auth(), epoch, ...tail]);
  async function rejected(work) {
    await admin.query('SAVEPOINT invalid');
    try {
      await assert.rejects(
        async () => {
          await work();
          await admin.query('SET CONSTRAINTS ALL IMMEDIATE');
        },
        (error) => error.code === '23514' || error.code === '22023',
      );
    } finally {
      await admin.query('ROLLBACK TO SAVEPOINT invalid');
    }
  }
  await admin.query('BEGIN;SET LOCAL ROLE crest_finance_preview');
  try {
    assert(
      await reviewedBooksAvailable(
        async (sql, values) => (await admin.query(sql, values)).rows[0].result,
        true,
      ),
    );
    const options = await back('read_direct_fictional_receipt_options', [owner.customer, month]);
    const channelByKind = (kind) => options.channels.find((o) => o.kind === kind);
    const funds = await back('read_direct_fictional_receipt_funds_options', [owner.customer, month]);
    const document = (paymentId, number = '208', patch = {}) => ({
      namespace: 'held_check_v1',
      id: paymentId,
      rawReference: JSON.stringify({
        payer: 'Synthetic payer',
        number,
        bank: 'Synthetic credit union',
        reference: 'Test paper slip',
        datedOn: month,
        ...patch,
      }),
    });
    const input = (
      kind = 'checks',
      gross = '310',
      number = '208',
      reason = null,
      paymentId = randomUUID(),
    ) => [
      randomUUID(),
      paymentId,
      owner.customer,
      channelByKind(kind).channelId,
      channelByKind(kind).version,
      month,
      gross,
      'Verified in hand',
      reason,
      kind === 'checks' ? document(paymentId, number) : null,
      {},
      funds.fundsMappingId,
      null,
    ];
    const receipt = (...a) => invoke('record_direct_fictional_receipt_with_tip', input(...a));

    const proof = (out, id = randomUUID(), kind = 'checks') => ({
      namespace: ['checks', 'cash'].includes(kind)
        ? out
          ? 'physical_out_v1'
          : 'physical_in_v1'
        : 'bank_transfer',
      id,
      rawReference: 'Test deposit ' + id,
      confirmation: out ? 'Business funds departed' : 'Business funds arrived',
    });
    const move = (
      cents,
      items,
      source = 'checks',
      destination = 'bank',
      kind = 'same_day',
      overrides = {},
      id = randomUUID(),
    ) => ({
      transferId: randomUUID(),
      legId: id,
      kind,
      actualOn: month,
      originChannelId: channelByKind(source).channelId,
      destinationChannelId: channelByKind(destination).channelId,
      originVersion: '1',
      destinationVersion: '1',
      grossCents: cents,
      netCents: kind === 'dispatch' ? null : cents,
      feeState: kind === 'dispatch' ? null : 'unconfirmed',
      feeCents: kind === 'dispatch' ? null : '0',
      feeConfirmation: null,
      feeExpectationCents: null,
      expectedRemainingCents: null,
      outflowEvidence: kind === 'arrival' || kind === 'return' ? null : proof(true, id, source),
      inflowEvidence: kind === 'dispatch' ? null : proof(false, id, kind === 'return' ? source : destination),
      settlementEvidence: { reference: 'Synthetic deposit', sha256: 'e'.repeat(64) },
      reason: 'Reviewed transfer',
      ...(items && { checkItems: items.map((x) => ({ id: x.paymentId, source: 'receipt' })) }),
      ...overrides,
    });
    const transfer = (body, op = randomUUID()) => invoke('record_fictional_business_transfer', [op, body]);
    const returnCheck = (r, kind = 'settled_failure', account = 'checks', id = randomUUID()) =>
      invoke('record_fictional_collection_failure', [
        randomUUID(),
        id,
        r.paymentId,
        owner.customer,
        kind,
        kind === 'recording_error' ? null : channelByKind(account).channelId,
        kind === 'recording_error' ? null : '1',
        month,
        r.grossCents,
        'Synthetic evidence',
        'Verified problem',
        kind === 'recording_error' ? null : { namespace: 'returned', id, rawReference: 'Test notice' },
        JSON.stringify([
          { kind: 'funds', sourceId: r.heldFunds.lotId, firstCent: '1', lastCent: r.grossCents },
        ]),
      ]);

    const positions = (options = {}) =>
      invoke('read_physical_money182', [
        { view: 'all', asOf: null, offset: 0, search: '', customerId: null, transferId: null, ...options },
      ]);
    assert.equal((await receipt('cash', '1239')).state, 'committed');
    await transfer(move('1050', null, 'cash'));
    await transfer(move('180', null, 'bank', 'cash'));
    const one = (await receipt()).receipt;
    const two = (await receipt('checks', '320', '209')).receipt;
    const three = (await receipt('checks', '330', '210')).receipt;
    const four = (await receipt('checks', '340', '211')).receipt;
    const five = (await receipt('checks', '350', '212')).receipt;
    await rejected(() => transfer(move('311', [one])));
    const dispatch = move('960', [one, two, three], 'checks', 'bank', 'dispatch'),
      operation = randomUUID();
    const adopted = (await transfer(dispatch, operation)).receipt;
    assert.deepEqual((await transfer(dispatch, operation)).receipt, adopted);
    const transferId = adopted.transferId;
    const partial = (kind, now, r, expectedRemainingCents) =>
      transfer(move(now, [r], 'checks', 'bank', kind, { transferId, expectedRemainingCents }));
    assert.equal(adopted.remainingTransitCents, '960');
    await rejected(() => transfer(move('310', [one])));
    assert.equal((await partial('return', '310', one, '960')).state, 'committed');
    assert.equal((await partial('arrival', '320', two, '650')).state, 'committed');
    assert.equal((await transfer(move('310', [one]))).state, 'committed');
    assert.equal((await returnCheck(one, 'settled_failure', 'bank')).state, 'committed');
    assert.equal((await returnCheck(four)).state, 'committed');
    assert.equal((await returnCheck(five, 'recording_error')).state, 'committed');

    const expenseId = randomUUID(),
      voucher = randomUUID(),
      reference = [randomUUID(), randomUUID()];
    await admin.query('RESET ROLE;SET LOCAL ROLE crest_web');
    await invoke('save_expense', [
      randomUUID(),
      expenseId,
      '0',
      {
        paidOn: month,
        amountCents: '80',
        currency: 'USD',
        category: 'supplies',
        description: 'Synthetic paid business supplies',
        vendor: 'Synthetic vendor',
        paymentMethod: 'cash',
        reference: voucher,
        notes: null,
        voided: false,
        changeReason: null,
      },
    ]);
    await admin.query('RESET ROLE;SET LOCAL ROLE crest_finance_preview');
    const getExpense = () => back('read_fictional_same_day_expense_options', [expenseId]);
    const o = await getExpense();
    assert(o.channels.some((x) => x.kind === 'cash' && x.channelId === state.cash));
    assert(!o.channels.some((x) => x.kind === 'checks'));
    const spending = [
      ...reference,
      expenseId,
      '1',
      state.cash,
      '1',
      o.mapping.mappingId,
      month,
      month,
      'none',
      '0',
      null,
      'No supplier receipt',
      null,
      'Verified purchase and amount',
      { namespace: 'cash_voucher', id: voucher, rawReference: 'Synthetic voucher 572' },
    ];
    const spent = await invoke('post_fictional_same_day_expense', spending);
    assert.equal(spent.state, 'committed');
    assert.deepEqual((await getExpense()).receipt, spent.receipt);
    assert.deepEqual(await invoke('post_fictional_same_day_expense', spending), spent);

    const payment = (await receipt('cash', '172')).receipt;
    const outs = await back('read_fictional_excess_return_options', [owner.customer, month]);
    assert(outs.channels.some((c) => c.kind === 'cash' && c.channelId === state.cash));
    assert(!outs.channels.some((c) => c.kind === 'checks'));
    const rargs = [
      randomUUID(),
      randomUUID(),
      payment.paymentId,
      payment.heldFunds.lotId,
      owner.customer,
      state.cash,
      '1',
      month,
      '1',
      '52',
      'Actual cash paid',
      'Returned unused money',
      { namespace: 'cash_voucher', id: randomUUID(), rawReference: 'Synthetic voucher 812' },
      '52',
    ];
    const returned = await invoke('record_fictional_excess_return', rargs);
    assert.equal(returned.state, 'committed');
    assert.deepEqual(await invoke('record_fictional_excess_return', rargs), returned);

    const status = await positions();
    assert.equal(status.cashCents, '409');
    assert.equal(status.inTransitCents, '330');
    assert.deepEqual(status.rows.map((x) => x.status).sort(), [
      'deposited',
      'dishonored',
      'dishonored',
      'in_transit',
      'recording_error',
    ]);
    await rejected(() => receipt('checks', '310', '213'));
    await receipt('checks', '310', '213', 'I verified paper check 213 is separate from 208');
    await receipt('checks', '355', '214');
    const inventory = await invoke('read_physical_money182', [
      { view: 'held', asOf: null, offset: 0, search: '', customerId: null, transferId: null },
    ]);
    await admin.query('RESET ROLE');
    const period = (
      await sl('select id,through_on::text as through from crest.accounting_periods where business_id=$1', [
        business,
      ])
    )[0];
    await admin.query('SET LOCAL ROLE crest_finance_preview');
    const balances = await back('read_fictional_period_close_balance_controls_v6', [period.id, 0]);
    const evidence = { reference: 'Owner inventory', sha256: '8'.repeat(64) };
    const items = inventory.rows
      .map((row) => ({
        itemId: randomUUID(),
        sourceNamespace: row.source,
        externalId: row.id,
        payer: row.payer,
        receivedOn: row.receivedOn,
        datedOn: row.datedOn,
        amountCents: row.cents,
        evidence,
      }))
      .sort((a, b) => a.itemId.localeCompare(b.itemId));
    const saveCount = async (valid, revision, operation = randomUUID()) => {
      const checks = valid
        ? items
        : items.map((x, i) => ({ ...x, ...(i === 0 ? { payer: 'Someone else' } : {}) }));
      const input = {
        schemaVersion: 1,
        businessId: business,
        periodId: period.id,
        periodGeneration: '0',
        accountId: inventory.rows[0].accountId,
        sourceSha256: balances.sourceSha256,
        asOfOn: period.through,
        observedAt: period.through + 'T19:00:00.000000Z',
        reason: 'Verified hand count',
        evidence,
        detail: { kind: 'check_inventory', checks },
      };
      const data = await invoke('save_fictional_period_close_physical_count_v167', [
        operation,
        revision,
        input,
      ]);
      assert.equal(data.state, 'committed');
      assert.equal(data.receipt.reviewState, valid ? 'review_ready' : 'needs_review');
      return data;
    };
    await saveCount(false, 0);
    await saveCount(true, 1);
    await admin.query('SET CONSTRAINTS ALL IMMEDIATE;RESET ROLE');
    await admin.query('COMMIT');
  } catch (error) {
    await admin.query('ROLLBACK');
    throw error;
  }
  await admin.query("BEGIN;SET LOCAL timezone='UTC';SET LOCAL ROLE crest_backup_reader");
  const verify = () => verifyRecoveryPhysicalMoney(admin.query.bind(admin), business);
  try {
    assert.deepEqual(await verify(), expectedPhysical);
    for (const mutation of [
      'DELETE FROM crest.deposit_check_items WHERE (business_id,leg_id,sequence) IN (SELECT business_id,leg_id,sequence FROM crest.deposit_check_items LIMIT 1)',
      "UPDATE crest.external_money_evidence SET raw_reference='changed' WHERE provider_namespace='physical_checks' AND raw_reference LIKE '{%'",
      "UPDATE crest.journal_lines SET debit_cents=debit_cents+1 WHERE debit_cents>0 AND account_id IN (SELECT id FROM crest.accounts WHERE code='1020')",
    ]) {
      await admin.query('SAVEPOINT damage; RESET ROLE; SET LOCAL session_replication_role=replica');
      assert((await admin.query(mutation)).rowCount > 0);
      await admin.query('SET LOCAL ROLE crest_backup_reader');
      await assert.rejects(verify());
      await admin.query('ROLLBACK TO SAVEPOINT damage');
    }
  } finally {
    await admin.query('ROLLBACK');
  }
  return business;
}
