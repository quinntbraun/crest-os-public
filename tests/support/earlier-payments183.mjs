import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
export async function earlierOpening({ admin, web, finance, sandbox, target, owner }) {
  const [{ month }] = (
    await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")
  ).rows;
  const { exerciseMinimalCleanClose168 } = await import('./period-close-clean168.mjs');
  const setup = await exerciseMinimalCleanClose168({
    sandbox,
    target,
    admin,
    web,
    finance,
    month,
    bankActivity: true,
    principal: owner,
    afterOpening: (ctx) => ctx,
  });
  const { randomUUID } = await import('node:crypto');
  const id = randomUUID();
  const identity = {
    code: '4910',
    accountType: 'contra_revenue',
    normalSide: 'debit',
    controlKind: null,
    reportRole: 'returns',
  };
  await setup.save('save_finance_account', [
    ...setup.auth(),
    randomUUID(),
    1,
    id,
    '0',
    { identity, name: 'Synthetic earlier service return', active: true, reason: null },
  ]);
  await setup.save('approve_fixed_finance_mapping', [
    ...setup.auth(),
    randomUUID(),
    'returns',
    '0',
    id,
    month,
    'Synthetic earlier service mapping',
  ]);
  return { customer: owner.customer, month, bankChannel: setup.bankChannel };
}

export async function exerciseEarlierPayments(admin, { owner, cutover, month, period, bankChannel }) {
  const { business, epoch } = owner,
    au = owner.auth().slice(0, 8);
  const before = (days) =>
    new Date(Date.parse(month + 'T00:00:00Z') - days * 86400000).toISOString().slice(0, 10);
  const sl = async (sql, args) => (await admin.query(sql, args)).rows;
  const action = async (name, tail = [], c = admin) => {
    const args = [...au, ...tail];
    return (
      await c.query(
        'SELECT crest_commands.' + name + '(' + args.map((_, i) => '$' + (i + 1)).join(',') + ') AS result',
        args.map((v) => (Array.isArray(v) ? JSON.stringify(v) : v)),
      )
    ).rows[0].result;
  };
  const scope = [period.id, period.generation];
  const read = async (sql, args) => (await sl(sql, args))[0].result;
  const role = () => admin.query('SET LOCAL ROLE crest_finance_preview');
  const reset = () => admin.query('RESET ROLE');

  await admin.query('BEGIN');
  try {
    const p = {
      kind: 'service',
      invoice: 'prior-invoice',
      line: 'line-A',
      description: 'Paint correction',
      chargedOn: before(20),
      dueOn: before(12),
      netCents: '10000',
      taxCents: '0',
      discountCents: '0',
      taxBasis: 'nontaxable',
      jurisdiction: 'Test State',
      firstCent: '1',
      lastCent: '10000',
      status: 'settled',
      closedOn: null,
      history: null,
    };
    const document = (ref, v) => ({ reference: ref, sha256: v.repeat(64) });
    const registration = {
      kind: 'register',
      cents: '10000',
      effectiveOn: before(20),
      detail: {
        customerId: owner.customer,
        cutoverId: cutover,
        source: 'Previous ledger',
        receipt: 'original-one',
        parts: [p],
        bridgeVerified: true,
      },
      caseReference: 'case-1',
      evidence: document('Original receipt', 'a'),
      approval: document('Test owner decision', 'b'),
      money: null,
      feeCents: '0',
      feeIdentity: null,
      confirmed: true,
      reason: 'Synthetic approval',
    };

    const { dispatchLegacy } = await import('../../src/bookkeeping/legacy-command.ts');
    const attempt = () => ({
      id: randomUUID(),
      operationId: randomUUID(),
      businessId: business,
      recoveryEpoch: epoch,
    });
    const dispatch = async (kind, intent, payload) => {
      await role();
      let writes = 0;
      const result = await dispatchLegacy(
        'earlier-payments-' + kind,
        read,
        au,
        business,
        epoch,
        { reviewEpoch: epoch, intent, payload },
        () => {
          writes++;
        },
      );
      assert.equal(writes, kind === 'read' ? 0 : 1);
      await reset();
      return result;
    };
    const no = async (task, message) => {
      await admin.query('SAVEPOINT expect_rejection');
      try {
        await assert.rejects(task, { message });
      } finally {
        await admin.query('ROLLBACK TO SAVEPOINT expect_rejection;RELEASE SAVEPOINT expect_rejection');
      }
    };
    const preview = (data) => dispatch('read', 'preview', data);
    const entry = (id) => dispatch('read', 'list', { section: 'entry', id, effectiveOn: month });
    const saveEarlier = (payload) => dispatch('save', 'post', payload);
    const recover = (attempt) => dispatch('read', 'recover', { attempt });
    const post = async (input) => {
      const ref = attempt();
      const review = await preview(input);
      const body = { attempt: ref, input, reviewSha256: review.sha256 };
      const result = await saveEarlier(body);
      assert.equal(result.state, input.kind === 'register' ? 'registered' : 'posted');
      assert.deepEqual(await saveEarlier(body), result);
      assert.deepEqual(await recover(ref), result);
      const { receipt } = await entry(ref.id);
      assert.deepEqual(receipt.input, input);
      assert.deepEqual(receipt.review, review);
      return receipt;
    };
    const missing = attempt();
    assert.equal((await recover(missing)).state, 'absent');
    const retired = await dispatch('retire', 'recover', {
      attempt: missing,
      reason: 'No recorded payment. Retire synthetic submission reference.',
    });
    assert.equal(retired.state, 'retired');
    assert.deepEqual(await recover(missing), retired);
    const r1 = await preview(registration);
    const held = attempt();
    await no(
      () => saveEarlier({ attempt: held, input: registration, reviewSha256: 'd'.repeat(64) }),
      'LEGACY_REVIEW_CHANGED',
    );
    assert.equal((await recover(held)).state, 'absent');
    assert.equal(
      (await saveEarlier({ attempt: missing, input: registration, reviewSha256: r1.sha256 })).state,
      'conflict',
    );
    const count = async () =>
      (await sl('select count(*)::int n from crest.financial_events where business_id=$1', [business]))[0].n;
    const startCount = await count();
    const root = await post(registration);
    assert.equal(await count(), startCount);
    assert.equal(
      (
        await saveEarlier({
          attempt: { id: root.id, operationId: root.operationId, businessId: business, recoveryEpoch: epoch },
          input: { ...registration, reason: 'Substituted reason' },
          reviewSha256: r1.sha256,
        })
      ).state,
      'conflict',
    );
    await no(() => preview(registration), 'LEGACY_DUPLICATE_REQUIRED');
    await no(() => preview({ ...registration, caseReference: 'Other case' }), 'LEGACY_RECEIPT_OVERLAP');
    await no(
      () =>
        preview({
          ...registration,
          caseReference: 'Independent case',
          detail: { ...registration.detail, receipt: 'different' },
        }),
      'LEGACY_CHARGE_OVERLAP',
    );

    await role();
    for (const [purpose, code, accountType, normalSide, reportRole] of [
      ['returns', '4910', 'contra_revenue', 'debit', 'returns'],
      ['discount', '4900', 'contra_revenue', 'debit', 'discount'],
      ['fee', '5300', 'expense', 'debit', 'expense'],
      ['tips_revenue', '4100', 'revenue', 'credit', 'tips_revenue'],
    ]) {
      const id = randomUUID();
      const identity = { code, accountType, normalSide, controlKind: null, reportRole };
      assert.equal(
        (
          await action('save_finance_account', [
            epoch,
            randomUUID(),
            1,
            id,
            '0',
            { identity, name: 'Synthetic ' + purpose, active: true, reason: null },
          ])
        ).state,
        'committed',
      );
      assert.equal(
        (
          await action('approve_fixed_finance_mapping', [
            epoch,
            randomUUID(),
            purpose,
            '0',
            id,
            month,
            'Synthetic mapping',
          ])
        ).state,
        'committed',
      );
    }
    await reset();
    const adjust = (kind, cents, targetId = null, ref = root, part = '1') => ({
      ...registration,
      kind,
      cents,
      caseReference: randomUUID(),
      effectiveOn: month,
      detail: {
        rootId: ref.id,
        part,
        targetId,
        enforceable: kind === 'charge_failure',
        originalTaxVerified: true,
      },
      money: ['service_credit', 'credit_reversal', 'tip_to_funds', 'tip_restoration'].includes(kind)
        ? null
        : {
            channelId: bankChannel,
            idNamespace: 'ledger',
            externalId: randomUUID(),
            rawReference: 'Owner synthetic test',
            confirmed: true,
          },
    });
    const delayed = adjust('service_credit', '20'),
      delayedReview = await preview(delayed);
    const credit = await post(adjust('service_credit', '2000'));
    await no(
      () => saveEarlier({ attempt: attempt(), input: delayed, reviewSha256: delayedReview.sha256 }),
      'LEGACY_REVIEW_CHANGED',
    );
    const refund = await post(adjust('payout', '600', credit.id));
    const charge = await post(adjust('charge_failure', '1200'));

    await role();
    const application = await action('apply_fictional_customer_funds', [
      epoch,
      randomUUID(),
      randomUUID(),
      credit.id,
      charge.id,
      owner.customer,
      month,
      601,
      700,
      'Synthetic funds application',
    ]);
    await reset();
    assert.equal(application.state, 'committed');
    assert.equal(application.receipt.schemaVersion, 7);
    await role();
    const paid = await action('record_direct_fictional_receipt', [
      epoch,
      randomUUID(),
      randomUUID(),
      owner.customer,
      bankChannel,
      '1',
      month,
      '250',
      'Synthetic bank deposit',
      null,
      { namespace: 'bank', id: randomUUID(), rawReference: 'Synthetic deposit' },
      { [charge.id]: '250' },
    ]);
    await reset();
    assert.equal(paid.state, 'committed');
    const [{ id: feeMapping }] = await sl(
      "select id from crest.account_mapping_versions where business_id=$1 and purpose='fee'",
      [business],
    );
    const [{ account_id: bank }] = await sl(
      'select account_id from crest.money_channel_versions where business_id=$1 and channel_id=$2',
      [business, bankChannel],
    );
    const { saveDirectReceiptWithFeeIdentity } = await import(
      '../../src/bookkeeping/direct-receipt-fee-command.ts'
    );
    await role();
    const withFee = await saveDirectReceiptWithFeeIdentity(read, au, business, epoch, {
      receipt: {
        reference: { operationId: randomUUID(), recoveryEpoch: epoch, paymentId: randomUUID() },
        customerId: owner.customer,
        channelId: bankChannel,
        channelVersion: '1',
        actualOn: month,
        grossCents: '250',
        confirmation: 'Synthetic actual amount received',
        distinctReason: null,
        externalIdentity: { namespace: 'bank', id: randomUUID(), rawReference: 'Synthetic deposit' },
        applications: { [charge.id]: '250' },
      },
      embeddedFee: {
        cents: '2',
        netCents: '248',
        mappingId: feeMapping,
        confirmation: 'Synthetic withheld payment processing amount',
      },
      feeIdentity: {
        operationId: randomUUID(),
        componentId: randomUUID(),
        economicFee: {
          businessId: business,
          providerNamespace: 'synthetic-close-bank',
          externalAccountId: bank,
          namespace: 'SyntheticProviderFee',
          id: randomUUID(),
          normalizationRule: 'exact_case_v1',
        },
        feeEvidence: { reference: 'Synthetic provider fee document', sha256: 'b'.repeat(64) },
        reason: 'Synthetic confirmed fee',
      },
    });
    await reset();
    assert.equal(withFee.state, 'committed');
    await no(() => preview(adjust('charge_recovery', '601', charge.id)), 'LEGACY_AR_CAPACITY_REQUIRED');
    await no(() => preview(adjust('fund_recovery', '601', charge.id)), 'LEGACY_AR_CAPACITY_REQUIRED');
    await no(() => preview(adjust('credit_reversal', '1301', credit.id)), 'LEGACY_RANGE_REQUIRED');
    await post({
      ...adjust('charge_recovery', '600', charge.id),
      feeCents: '8',
      feeIdentity: { namespace: 'fees', id: randomUUID(), evidence: document('Synthetic fee', 'c') },
    });
    await post(adjust('fund_recovery', '500', charge.id));
    const failure = await post(adjust('fund_failure', '200', credit.id));
    await post(adjust('fund_recovery', '200', failure.id));
    const retry = await post({
      ...adjust('payout_failed', '600', refund.id),
      feeCents: '5',
      feeIdentity: { namespace: 'fees', id: randomUUID(), evidence: document('Synthetic fee', 'c') },
    });
    await post(adjust('payout', '300', retry.id));
    await post(adjust('credit_reversal', '300', credit.id));
    await role();
    const taxAccount = randomUUID();
    const identity = {
      code: '2100',
      accountType: 'liability',
      normalSide: 'credit',
      controlKind: 'tax_payable',
      reportRole: 'tax_payable',
    };
    assert.equal(
      (
        await action('save_finance_account', [
          epoch,
          randomUUID(),
          1,
          taxAccount,
          '0',
          { identity, name: 'Synthetic sales tax', active: true, reason: null },
        ])
      ).state,
      'committed',
    );
    assert.equal(
      (
        await action('approve_finance_tax_profile', [
          epoch,
          randomUUID(),
          'Test State',
          'tip',
          null,
          '0',
          month,
          'inclusive_single',
          '0.07',
          'Synthetic tip evidence',
          'Synthetic posting approval',
        ])
      ).state,
      'committed',
    );
    assert.equal(
      (
        await action('approve_invoice_tax_payable_mapping', [
          epoch,
          randomUUID(),
          'Test State',
          '0',
          taxAccount,
          month,
          'Synthetic tax approval',
        ])
      ).state,
      'committed',
    );
    await reset();
    const original = await post({
      ...registration,
      caseReference: 'root-B',
      cents: '10807',
      detail: {
        ...registration.detail,
        receipt: 'prior-two',
        parts: [
          {
            ...p,
            line: 'B',
            taxBasis: 'inclusive',
            taxCents: '700',
            discountCents: '1000',
            lastCent: '10700',
          },
          {
            ...p,
            line: 'C',
            kind: 'tip',
            dueOn: null,
            netCents: '100',
            taxCents: '7',
            taxBasis: 'inclusive',
            lastCent: '107',
          },
        ],
      },
    });
    const concession = await post(adjust('service_credit', '5350', null, original));
    assert.equal(concession.review.discountCents, '500');
    assert.equal(concession.review.taxCents, '350');
    const tip = (kind, cents, target = null) => adjust(kind, cents, target, original, '2');
    const tipRefund = await post(tip('tip_return', '21'));
    await post(tip('payout_failed', '21', tipRefund.id));
    const failed = await post(tip('tip_failure', '42'));
    await post(tip('tip_recovery', '21', failed.id));
    const intoFunds = await post(tip('tip_to_funds', '21'));
    const restored = await post(tip('tip_restoration', '21', intoFunds.id));
    await post(tip('fund_recovery', '21', failed.id));
    await admin.query('SET CONSTRAINTS ALL IMMEDIATE');
    assert.equal(await count(), startCount + 21);
    const page = await dispatch('read', 'list', {
      section: 'history',
      effectiveOn: month,
      filter: '',
      offset: 0,
    });
    assert.equal(page.total, 20);
    assert.equal(
      (
        await dispatch('read', 'list', {
          section: 'customers',
          effectiveOn: month,
          filter: owner.customer,
          offset: 0,
        })
      ).total,
      1,
    );
    assert.ok(
      (
        await dispatch('read', 'list', { section: 'channels', effectiveOn: month, filter: '', offset: 0 })
      ).rows.some((x) => x.id === bankChannel),
    );
    const latest = await entry(root.id);
    assert.equal(latest.capacity[0].remainingCents, '7700');

    const orphan = async (table, originalId) => {
      const q =
        'INSERT INTO crest.' +
        table +
        ' SELECT (jsonb_populate_record(null::crest.' +
        table +
        ",to_jsonb(x)||jsonb_build_object('id',$1::uuid))).* FROM crest." +
        table +
        ' x WHERE (x.business_id,x.id)=($2,$3)';
      await no(async () => {
        await admin.query('SET CONSTRAINTS ALL DEFERRED');
        assert.equal((await admin.query(q, [randomUUID(), business, originalId])).rowCount, 1);
        await admin.query('SET CONSTRAINTS ALL IMMEDIATE');
      }, 'LEGACY_SOURCE_REQUIRED');
    };
    await orphan('funding_origins', root.id);
    await orphan('receivable_items', charge.id);
    await orphan('customer_fund_lots', credit.id);
    await reset();
    await admin.query('SET LOCAL ROLE crest_backup_reader');
    const { verifyRecoverySettlements } = await import('../../src/tooling/recovery-reviewed-books181.ts');
    const { legacySettlementHistory } = await import('../../src/bookkeeping/legacy-history.ts');
    const { settlementOrder } = await import('../../src/bookkeeping/settlement-source-columns.ts');
    const batches = new Map(settlementOrder.map((name) => [name, []]));
    let reading;
    const expectedProof = { references: 2, adjustments: 18, retired: 1 };
    const dbResult = await verifyRecoverySettlements(async (sql, args) => {
      const result = await admin.query(sql, args);
      if (sql.startsWith('DECLARE')) reading = sql.split(' FROM ONLY ')[1].split(' ')[0];
      if (sql.startsWith('FETCH') && reading) batches.get(reading).push(...result.rows);
      return result;
    }, business);
    assert.deepEqual(dbResult, expectedProof);
    const replay = (table, change) => {
      const proof = legacySettlementHistory(business);
      for (const [name, rows] of batches)
        proof.batch(name, name === table ? change(structuredClone(rows)) : rows);
      return proof.finish();
    };
    assert.deepEqual(replay(), expectedProof);
    const tamper = (table, fn) => assert.throws(() => replay('crest.' + table, fn));
    tamper('legacy_settlements', (rows) => {
      rows[0].cents = String(BigInt(rows[0].cents) + 1n);
      return rows;
    });
    tamper('legacy_settlements', (rows) => rows.filter((r) => r.id !== restored.id));
    tamper('journal_lines', (rows) => rows.filter((r) => r.purpose !== 'legacy_tax'));
    tamper('fund_lot_range_consumptions', (rows) => rows.filter((r) => r.id !== refund.id));
    tamper('receivable_items', (rows) => {
      return rows.map((r) => (r.id === charge.id ? { ...r, due_on: month } : r));
    });
    tamper('fee_components', () => []);

    await reset();
    await role();

    const { readPeriodCloseOwnerWorkspace } = await import(
      '../../src/bookkeeping/period-close-owner-workspace.ts'
    );
    const { periodCloseBatch } = await import('../../src/bookkeeping/period-close-batch.ts');
    const { parsePeriodCloseSourceSnapshot } = await import(
      '../../src/bookkeeping/period-close-source-snapshot.ts'
    );
    const opts = {
      taxClassifications: true,
      ownerPersonalBoundaries: true,
      ownerMatching: true,
      ownerBalances: true,
      custodyReviews: true,
      orderedCustodyReviews: true,
      ownership: true,
      suspense: true,
      costDuplicates: true,
      duplicateReviews: true,
      cancelledCosts: true,
      documentDuplicates: true,
      documentReviews: true,
    };
    const view = await readPeriodCloseOwnerWorkspace(
      periodCloseBatch(read),
      au,
      business,
      month,
      true,
      true,
      'actualReturn',
      true,
      true,
      true,
      opts,
    );

    assert.equal(view.state, 'review');
    const source = await action('read_fictional_period_close_sources_v168', scope);
    const scopeAt = {
      businessId: business,
      periodId: period.id,
      generation: '0',
      startsOn: period.startsOn,
      throughOn: period.throughOn,
      timeZone: period.timeZone,
      state: 'open',
    };
    const verified = await parsePeriodCloseSourceSnapshot(source, scopeAt);

    assert.equal(verified.workspace.state, 'review');
    assert.equal(source.snapshot.postedEvents.length, 22);
    await reset();
    await admin.query('COMMIT');
    return expectedProof;
  } catch (error) {
    await admin.query('ROLLBACK');
    throw error;
  }
}
