import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { clearingJourney } from './clearing-journey177.mjs';
import { issueDevice } from './device-session180.mjs';
import { seedCloseTaxSupplier167 } from './period-close-tax-supplier167.mjs';
import { accountPresets } from '../../src/bookkeeping/chart-of-accounts.ts';
import { dispatchBook } from '../../src/bookkeeping/reviewed-book-command.ts';
import { bookKinds } from '../../src/bookkeeping/reviewed-book-input.ts';
import { bookSections } from '../../src/bookkeeping/reviewed-book-read.ts';
import { parseUnclassifiedJournalV21 } from '../../src/bookkeeping/fee-journal-report-contract.ts';
import {
  parseUnclassifiedTrialBalanceV16,
  parseUnclassifiedRecordedIncomeV7,
} from '../../src/bookkeeping/unclassified-report-contract.ts';

export async function configureBookAccounts(context) {
  const { admin, owner, month, save, auth, web, finance, sandbox, target } = context;
  const state = {};
  const { business, epoch, actor } = owner;
  const sl = async (sql, args = []) => (await admin.query(sql, args)).rows;
  async function execute(client, name, args = []) {
    return (
      await client.query(
        'SELECT crest_commands.' + name + '(' + args.map((_, i) => '$' + (i + 1)).join(',') + ') AS result',
        args,
      )
    ).rows[0]?.result;
  }
  const ids = {};
  async function account(code, type, side, controlKind, reportRole, purpose) {
    const id = (ids[code] = randomUUID());
    await save('save_finance_account', [
      ...auth(),
      randomUUID(),
      1,
      id,
      '0',
      {
        identity: { code, accountType: type, normalSide: side, controlKind, reportRole },
        name: 'Synthetic test ' + (purpose || code),
        active: true,
        reason: 'Reviewed setup',
      },
    ]);
    if (purpose)
      await save('approve_fixed_finance_mapping', [
        ...auth(),
        randomUUID(),
        purpose,
        '0',
        id,
        month,
        'Synthetic test configuration',
      ]);
    return id;
  }
  await account('3300', 'equity', 'credit', null, 'prior_equity');
  await account('6400', 'expense', 'debit', null, 'expense');
  await account('6100', 'expense', 'debit', null, 'expense');
  await account('5000', 'expense', 'debit', null, 'expense', 'category_supplies');
  for (const r of await sl('SELECT id,code FROM crest.accounts WHERE business_id=$1', [business]))
    ids[r.code] = r.id;
  const fresh = async () => issueDevice({ admin, web, auth, call: execute });

  const current = await fresh();
  const autosave = async (name, args) => execute(finance, name, [...current.auth(), epoch, ...args]);
  for (const { identity, purpose, name } of accountPresets) {
    if (
      ![
        '1010',
        '1020',
        '1100',
        '1150',
        '1180',
        '1500',
        '1590',
        '2200',
        '2350',
        '3200',
        '4300',
        '4900',
        '4910',
        '6200',
        '6300',
      ].includes(identity.code) ||
      ids[identity.code]
    )
      continue;
    const id = randomUUID();
    await autosave('save_finance_account', [
      randomUUID(),
      1,
      id,
      '0',
      { identity, name, active: true, reason: 'Synthetic book review' },
    ]);
    ids[identity.code] = id;
    if (purpose)
      await autosave('approve_fixed_finance_mapping', [
        randomUUID(),
        purpose,
        '0',
        id,
        month,
        'Synthetic test configuration',
      ]);
  }
  for (const [code, kind, ownershipScope] of [
    ['1010', 'cash', 'physical_business_cash'],
    ['1020', 'checks', 'check_custody'],
  ]) {
    if (state[kind]) continue;
    const id = randomUUID();
    await autosave('save_money_channel', [
      randomUUID(),
      id,
      '0',
      {
        identity: { accountId: ids[code], kind, ownershipScope, providerNamespace: null, maskedSuffix: null },
        label: 'Synthetic verified ' + kind,
        effectiveFrom: month,
        ownershipEvidence: 'Synthetic verified dedicated business channel',
        openingState: 'verified_zero',
        openingOn: month,
        openingCents: '0',
        openingEvidence: 'Synthetic independently verified zero',
        active: true,
        reason: 'Synthetic count workflow setup',
      },
    ]);
    state[kind] = id;
  }

  const directory = await mkdtemp(join(tmpdir(), 'crest-bill-'));
  try {
    await seedCloseTaxSupplier167({
      sandbox,
      target,
      admin,
      finance,
      owner: { ...owner, auth: current.auth },
      directory,
      requestedOn: month,
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
  const [payable] = await sl(
    "select p.id,p.gross_cents,l.id AS line_id from crest.supplier_payables p join crest.journal_lines l on l.supplier_payable_id=p.id where l.purpose='supplier_bill_cost'",
  );
  state.payable = payable;
  state.tax = (
    await sl('select id from crest.tax_payable_mapping_versions where business_id=$1', [business])
  )[0].id;
  return { state, current, sl, execute, ids, business, epoch, actor };
}

export function bookSession(context, fixture) {
  const { month, query } = context;
  const { business, epoch, current, ids, execute } = fixture;
  const invoke = (name, tail = []) => execute(context.finance, name, [...current.auth(), epoch, ...tail]);
  const command = (intent, payload, using = query) => {
    const route =
      intent === 'post'
        ? 'reviewed-books-save'
        : intent === 'recover' && payload.reason
          ? 'reviewed-books-retire'
          : 'reviewed-books-read';
    return dispatchBook(
      route,
      using,
      current.auth(),
      business,
      epoch,
      { reviewEpoch: epoch, intent, payload },
      () => {},
    );
  };
  const list = (section, effectiveOn = month, filter = '', offset = 0) =>
    command('list', { section, effectiveOn, filter, offset });
  const preview = (input) => command('preview', input);
  const attempt = () => ({
    businessId: business,
    operationId: randomUUID(),
    id: randomUUID(),
    recoveryEpoch: epoch,
  });
  const make = (kind = 'prior_charge', changes = {}) => ({
    kind,
    effectiveOn: month,
    cents: '108',
    costLineId: null,
    targetId: ids['6100'],
    reversesId: null,
    schedule: { reference: 'Synthetic schedule', sha256: 'a'.repeat(64) },
    approval: { reference: 'Synthetic approval', sha256: 'b'.repeat(64) },
    policyVersion: 'Synthetic 1',
    itemReference: randomUUID(),
    reason: 'Synthetic named historical noncash expense correction',
    detail: {},
    ...changes,
  });
  const post = async (input, review = undefined) => {
    review ??= await preview(input);
    const body = { input, attempt: attempt(), reviewSha256: review.sha256 };
    const receipt = await command('post', body);
    assert.equal(receipt.state, 'posted');
    assert.deepEqual(await command('recover', { attempt: body.attempt }), receipt);
    assert.deepEqual(await command('post', body), receipt);
    return { review, id: body.attempt.id, body, receipt };
  };
  return { invoke, command, attempt, list, preview, make, post };
}

function lines(entry, expected) {
  assert.deepEqual(
    entry.review.lines.map((l) => l.code + ':' + (BigInt(l.debitCents) - BigInt(l.creditCents))).sort(),
    expected.split(' ').sort(),
  );
}

async function runPlanSuite(context, fixture, session) {
  const { month, channelId, web, admin } = context;
  const { state, sl, execute, current, epoch } = fixture;
  const { post, preview, command, make, list, attempt } = session;
  const money = (channel = channelId) => ({
    channelId: channel,
    idNamespace: 'TestProvider',
    externalId: randomUUID(),
    rawReference: 'Synthetic payment',
    confirmed: true,
  });
  const trans = (kind, cents, detail = {}, targetId = null, channel = channelId) =>
    make(kind, { targetId, cents, detail: { money: money(channel), ...detail } });
  const proof = { reference: 'Signed Synthetic plan', sha256: 'e'.repeat(64) };
  const equipment = () => ({
    label: 'Synthetic extractor',
    subjectId: randomUUID(),
    category: 'Equipment',
    vendor: 'Synthetic vendor',
    ownershipEvidence: proof,
    businessUseEvidence: proof,
  });
  const depreciation = {
    placedInServiceOn: month,
    residualCents: '5',
    method: 'Adviser calculated',
    usefulLifeMonths: '12',
  };
  const acquire = () =>
    trans('asset_purchase', '1500', {
      ...equipment(),
      ...depreciation,
      taxCents: '100',
      taxTreatment: 'recoverable',
      taxReview: proof,
    });
  const recognize = (targetId, cents = '300', dates = {}) =>
    make('depreciation', {
      targetId,
      cents,
      detail: { ...depreciation, startsOn: month, throughOn: month, ...dates },
    });
  const dispose = (targetId, cents, grossCents = '0', settlement = 'none', d = {}) =>
    make('disposal', {
      targetId,
      cents,
      detail: {
        grossCents,
        taxCents: '0',
        taxMappingId: null,
        taxReview: proof,
        settlement,
        money: settlement === 'received' ? money() : null,
        counterparty: 'Synthetic buyer',
        claimReference: settlement === 'claim' ? 'Synthetic claim' : null,
        ...d,
      },
    });
  const credit = (targetId, cents, changes = {}) =>
    make('supplier_credit', {
      targetId,
      cents,
      detail: {
        basisReductionCents: '200',
        accumulatedReductionCents: '50',
        recoveryCents: '0',
        recoveryMappingId: null,
        taxReductionCents: '20',
        supplier: 'Synthetic Vendor',
        claimReference: 'Credit note',
        unconditional: true,
        taxReview: proof,
        ...changes,
      },
    });

  const personal = (funding = 'reimbursement_due') => ({
    funding,
    payment: {
      idNamespace: 'Synthetic_payment',
      externalId: randomUUID(),
      rawReference: 'Synthetic personal payment',
      confirmed: true,
    },
  });
  const mappingId = (await list('categories')).rows.find((x) => x.label.startsWith('5000')).id;
  const ownerCost = (funding) =>
    make('owner_purchase', {
      targetId: null,
      cents: '420',
      detail: {
        ...personal(funding),
        mappingId,
        vendor: 'Supplier B',
        description: 'Business chemical',
        grossCents: '610',
        excludedCents: '190',
        taxCents: '19',
        taxTreatment: 'recoverable',
        taxReview: proof,
      },
    });

  const changes = (input) => ({ ...input, itemReference: randomUUID() });
  const borrowInput = trans('borrow', '500', { lender: 'Synthetic lender', agreementReference: 'Loan B' });
  const borrow = await post(borrowInput);
  lines(borrow, '1000:500 2300:-500');
  await assert.rejects(preview(changes(borrowInput)), { message: 'BOOK_EVIDENCE_ALREADY_POSTED' });
  const debt = (principal, interest = '0') =>
    trans(
      'debt_payment',
      String(BigInt(principal) + BigInt(interest)),
      { principalCents: principal, interestCents: interest },
      borrow.id,
    );
  const later = debt('110');
  const stale = await preview(later);
  const pay = await post(debt('300', '33'));
  lines(pay, '1000:-333 2300:300 6400:33');
  assert.equal(pay.review.availableCents, '500');
  await assert.rejects(post(later, stale), { code: '40001', message: 'BOOK_REVIEW_CHANGED' });
  assert.equal((await preview(later)).availableCents, '200');
  await assert.rejects(preview(debt('201')), { message: 'BOOK_OBLIGATION_CAPACITY_REQUIRED' });
  lines(
    await post(
      trans(
        'cash_gain',
        '1800',
        { countedCents: '1800', verified: true, cause: 'Review confirmed surplus' },
        null,
        state.cash,
      ),
    ),
    '1010:1800 4200:-1800',
  );
  const loss = await post(
    trans(
      'cash_loss',
      '71',
      { countedCents: '1729', verified: true, cause: 'Confirmed loss' },
      null,
      state.cash,
    ),
  );
  assert.equal(loss.review.ledgerCents, '1800');
  lines(loss, '1010:-71 6100:71');
  lines(await post(trans('other_income', '22', { classification: 'bank_interest' })), '1000:22 4200:-22');
  lines(await post(trans('owner_draw', '81', { ownerApproved: true })), '1000:-81 3200:81');
  lines(await post(trans('owner_deposit', '500')), '1000:500 3100:-500');
  lines(await post(ownerCost('contribution')), '5000:401 3100:-420 1180:19');
  lines(await post(ownerCost('reimbursement_due')), '5000:401 2350:-420 1180:19');
  const payBill = () =>
    make('owner_ap_payment', {
      targetId: state.payable.id,
      cents: '27',
      detail: personal('reimbursement_due'),
    });
  lines(await post(payBill()), '2200:27 2350:-27');
  lines(
    await post(
      make('reduce_supplier_bill', {
        targetId: state.payable.id,
        costLineId: state.payable.line_id,
        cents: '14',
        detail: { unconditional: true, creditReference: 'Credit note 1' },
      }),
    ),
    '2200:14 5096:-14',
  );
  await assert.rejects(preview(payBill()), { message: 'BOOK_BILL_REMAINING_REQUIRED' });

  const asset = await post(acquire());
  lines(asset, '1500:1400 1180:100 1000:-1500');
  const a = await post(recognize(asset.id));
  lines(a, '6200:300 1590:-300');
  const reverse = () => make('recognition_reversal', { targetId: asset.id, cents: '300', reversesId: a.id });
  lines(await post(reverse()), '6200:-300 1590:300');
  await assert.rejects(preview(reverse()), { message: 'BOOK_ORIGINAL_REQUIRED' });
  lines(await post(recognize(asset.id)), '6200:300 1590:-300');
  const supplier = await post(credit(asset.id, '170'));
  lines(supplier, '1120:170 1590:50 1500:-200 1180:-20');
  lines(await post(trans('claim_settlement', '170', {}, supplier.id)), '1000:170 1120:-170');
  const sale = await post(
    dispose(asset.id, '1200', '1300', 'claim', { taxCents: '120', taxMappingId: state.tax }),
  );
  lines(sale, '1120:1300 1590:250 1500:-1200 4300:-230 2100:-120');
  await assert.rejects(preview(recognize(asset.id)), { message: 'BOOK_DISPOSED' });
  lines(await post(trans('claim_settlement', '1281', {}, sale.id)), '1000:1281 1120:-1281');
  lines(
    await post(
      trans(
        'tax_remittance',
        '109',
        { startsOn: month, throughOn: month, filingReference: 'Synthetic' },
        state.tax,
      ),
    ),
    '1000:-109 2100:109',
  );
  const root = (await list('costs')).rows.find((r) => r.label.includes('Synthetic software vendor')).id;
  const next = await post(
    make('capitalize', {
      costLineId: root,
      cents: '80',
      targetId: null,
      detail: { ...equipment(), ...depreciation },
    }),
  );
  lines(next, '1500:80 5096:-80');
  lines(await post(dispose(next.id, '80', '75', 'received')), '1000:75 6300:5 1500:-80');
  const adv = await post(
    trans('prepayment', '530', {
      ...equipment(),
      benefitStartsOn: month,
      benefitThroughOn: month.slice(0, 8) + '28',
      taxCents: '30',
      taxTreatment: 'included',
      taxReview: proof,
    }),
  );
  lines(adv, '1150:530 1000:-530');
  lines(
    await post(
      make('release', {
        targetId: adv.id,
        cents: '150',
        detail: { startsOn: month, throughOn: month, mappingId },
      }),
    ),
    '5000:150 1150:-150',
  );
  lines(
    await post(
      credit(adv.id, '190', {
        basisReductionCents: '140',
        accumulatedReductionCents: '0',
        recoveryCents: '50',
        recoveryMappingId: mappingId,
        taxReductionCents: '0',
      }),
    ),
    '1120:190 1150:-140 5000:-50',
  );
  const draftId = randomUUID();
  const drafted = await execute(web, 'save_expense', [
    ...current.auth(),
    epoch,
    randomUUID(),
    draftId,
    '0',
    {
      paidOn: month,
      amountCents: '1665',
      currency: 'USD',
      category: 'software',
      description: 'Synthetic classified purchase',
      vendor: 'Testing supplier',
      paymentMethod: 'bank',
      reference: null,
      notes: null,
      voided: false,
      changeReason: null,
    },
  ]);
  assert.equal(drafted.state, 'committed');

  const cats = (await list('categories')).rows;
  const split = trans(
    'split_purchase',
    '1665',
    {
      revision: '1',
      receiptId: null,
      missingReceiptReason: 'Torn paper',
      unknownVendorReason: null,
      taxCents: '41',
      taxTreatment: 'verified_nonrecoverable',
      personalCents: '417',
      personalTaxCents: '10',
      parts: [
        { cents: '1030', taxCents: '27', mappingId: cats.find((x) => x.label.startsWith('5096')).id },
        { cents: '218', taxCents: '4', mappingId: cats.find((x) => x.label.startsWith('5000')).id },
      ],
    },
    draftId,
  );

  lines(await post(split), '5096:1030 5000:218 3200:417 1000:-1665');
  const over = await post(
    trans(
      'excess_count',
      '500',
      { countedCents: '2229', investigation: 'Match cash log', dueOn: month },
      null,
      state.cash,
    ),
  );
  lines(over, '1010:500 2390:-500');
  lines(
    await post(trans('return_cash', '307', { counterparty: 'Synthetic reversal' }, over.id, state.cash)),
    '1010:-307 2390:307',
  );
  lines(
    await post(
      make('verify_gain', {
        targetId: over.id,
        cents: '150',
        detail: { cause: 'Review verified', claimsExcluded: true },
      }),
    ),
    '4200:-150 2390:150',
  );
  const short = await post(
    trans(
      'short_count',
      '70',
      { countedCents: '1852', investigation: 'Match supplier', dueOn: month },
      null,
      state.cash,
    ),
  );
  lines(short, '1010:-70 1190:70');
  lines(
    await post(trans('recover_cash', '30', { counterparty: 'Synthetic recovery' }, short.id, state.cash)),
    '1010:30 1190:-30',
  );
  lines(
    await post(
      make('verify_loss', {
        targetId: short.id,
        cents: '15',
        detail: { cause: 'Review verified', claimsExcluded: true },
      }),
    ),
    '6100:15 1190:-15',
  );
  assert.equal((await list('overages')).rows[0].capacityCents, '43');
  assert.equal((await list('shortages')).rows[0].capacityCents, '25');
  const [period] = await sl('SELECT period_id,period_generation FROM crest.financial_events WHERE id=$1', [
    short.receipt.eventId,
  ]);
  const susp = await execute(context.finance, 'read_fictional_period_close_suspense_inventory', [
    ...current.auth(),
    period.period_id,
    period.period_generation,
  ]);
  assert.deepEqual(
    susp.openItems
      .filter((i) => i.physicalCashCount)
      .map((i) => i.remainingCents)
      .sort(),
    ['25', '43'],
  );
  const x = await post(make());
  lines(x, '6100:108 3300:-108');
  lines(await post(make('prior_reversal', { targetId: null, reversesId: x.id })), '6100:-108 3300:108');
  lines(await post(make('prior_relief')), '6100:-108 3300:108');
  const y = (await list('costs')).rows.find((r) => r.id === root);
  assert.equal(y.capacityCents, '85');
  lines(
    await post(make('reclassify', { targetId: mappingId, costLineId: y.id, cents: '70' })),
    '5000:70 5096:-70',
  );
  assert.equal((await list('costs')).rows.find((r) => r.id === root).capacityCents, '15');
  const orphan = attempt();
  assert.equal((await command('recover', { attempt: orphan })).state, 'absent');
  assert.equal(
    (await command('recover', { attempt: orphan, reason: 'Attempt did not arrive' })).state,
    'retired',
  );
  assert.equal((await command('recover', { attempt: orphan })).state, 'retired');
  assert.equal((await command('post', { ...x.body, attempt: orphan })).state, 'conflict');
  assert.equal((await command('post', { ...x.body, reviewSha256: 'f'.repeat(64) })).state, 'conflict');
  await assert.rejects(post(make(), { sha256: 'f'.repeat(64) }), { message: 'BOOK_REVIEW_CHANGED' });
  const kinds = (await admin.query('SELECT DISTINCT kind FROM crest.book_adjustments')).rows.map(
    (r) => r.kind,
  );
  assert.deepEqual(kinds.sort(), Object.keys(bookKinds).sort());
  return { period, x };
}

async function confirmReports(context, fixture, session) {
  const { current, execute, business } = fixture;
  const { finance, month } = context;
  const report = (name, ...tail) => execute(finance, name, [...current.auth(), month, ...tail]);
  const trial = parseUnclassifiedTrialBalanceV16(
    await report('read_fictional_trial_balance_v16'),
    business,
    month,
  );
  const journal = parseUnclassifiedJournalV21(
    await report('read_fictional_journal_v21', null, null, 100, null),
    business,
    month,
    null,
    null,
    null,
    100,
  );
  const income = parseUnclassifiedRecordedIncomeV7(
    await report('read_fictional_recorded_income_statement_v7', month),
    business,
    month,
    month,
  );
  assert.equal(trial.postedEventCount, '64');
  const templates = Array.from({ length: 38 }, (_, i) => 'P' + String(i + 1).padStart(2, '0'));
  assert.deepEqual(trial.coverage.templates.slice().sort(), templates);
  assert.deepEqual(income.supportedTemplates.slice().sort(), templates);
  assert(journal.rows.some((x) => x.source.kind === 'book_adjustment'));
  for (const section of bookSections) {
    const first = await session.list(section);
    if (section === 'history') {
      assert.equal(first.total, 36);
      const second = await session.list(section, month, '', 25);
      assert.equal(new Set(first.rows.concat(second.rows).map((row) => row.id)).size, 36);
    }
  }
}

export async function exerciseReviewedBooks(context) {
  await clearingJourney(context);
  const fixture = await configureBookAccounts(context);
  const session = bookSession(context, fixture);
  const tests = await runPlanSuite(context, fixture, session);
  await confirmReports(context, fixture, session);
  return { ...tests, ...fixture, ...session };
}
