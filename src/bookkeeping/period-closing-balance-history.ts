import 'server-only';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { customerDate, customerInstant } from '../customer/customer-contract.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { periodClearingHistory } from './period-closing-clearing-history.ts';
type Row = CurrentBusinessRows['sources'][number]['rows'][number];
type ObjectRow = Record<string, unknown>;
type Total = { cents: bigint; count: bigint };
function require(value: unknown): asserts value {
  if (!value) throw Error('PERIOD_CLOSING_BALANCE_HISTORY_REQUIRED');
}
function object(value: unknown): ObjectRow {
  require(value && typeof value === 'object' && !Array.isArray(value));
  return value as ObjectRow;
}
function text(row: Row, key: string) {
  const v = row[key];
  require(typeof v === 'string');
  return v;
}
function amount(row: Row, key: string) {
  const v = text(row, key);
  require(/^(0|-?[1-9][0-9]*)$/.test(v));
  return BigInt(v);
}
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0),
  zero = () => ({ cents: 0n, count: 0n });
function add(map: Map<string, Total>, id: string, cents: bigint) {
  const t = map.get(id) ?? zero();
  t.cents += cents;
  t.count++;
  map.set(id, t);
}
// Independent replay of each retained close's trial-balance body and balance controls.
// Full retained domain/operation/audit proofs run first; this is not authority.
export function verifyPeriodClosingBalanceHistory(
  capture: Pick<CurrentBusinessRows, 'businessId' | 'sources'>,
  snapshot: ObjectRow,
  closedAt: string,
  operations: ReadonlyMap<string, Row>,
) {
  require(
    snapshot.businessId === capture.businessId &&
      customerInstant(closedAt) &&
      customerDate(snapshot.throughOn) &&
      customerDate(snapshot.startsOn) &&
      typeof snapshot.timeZone === 'string',
  );
  const through = snapshot.throughOn,
    starts = snapshot.startsOn;
  const source = (name: string) => {
    const s = capture.sources.find((s) => s.source === name);
    require(s);
    return s.rows;
  };
  function historical(r: Row) {
    const op = operations.get(text(r, 'operation_id'));
    require(
      op &&
        op.business_id === capture.businessId &&
        op.state === 'committed' &&
        customerInstant(op.committed_at),
    );
    return op.committed_at <= closedAt;
  }
  const calendar = new Intl.DateTimeFormat('en-US', {
    timeZone: snapshot.timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  function localDate(value: string) {
    require(customerInstant(value));
    const p = Object.fromEntries(calendar.formatToParts(new Date(value)).map((p) => [p.type, p.value]));
    return p.year!.padStart(4, '0') + '-' + p.month + '-' + p.day;
  }
  const index = (name: string) => new Map(source(name).map((r) => [text(r, 'id'), r]));
  const accounts = new Map(
      source('crest.accounts')
        .filter(historical)
        .map((r) => [text(r, 'id'), r]),
    ),
    versions = new Map<string, Row>();
  for (const r of source('crest.account_versions').filter(historical)) {
    const id = text(r, 'account_id'),
      prior = versions.get(id);
    if (!prior || amount(r, 'version') > amount(prior, 'version')) versions.set(id, r);
  }
  const events = new Map(
      source('crest.financial_events')
        .filter((e) => {
          require(customerInstant(e.posted_at) && customerDate(e.effective_on));
          return e.posted_at <= closedAt && e.effective_on <= through;
        })
        .map((e) => [text(e, 'id'), e]),
    ),
    entries = new Map(
      source('crest.journal_entries')
        .filter((j) => events.has(text(j, 'event_id')))
        .map((j) => [text(j, 'id'), j]),
    );
  const lines = source('crest.journal_lines').filter((l) => entries.has(text(l, 'entry_id'))),
    eventFor = (line: Row) => events.get(text(entries.get(text(line, 'entry_id'))!, 'event_id'))!;
  const balances = object(object(snapshot.components).balances);
  const classified =
    balances.profile === 'crest.period-close-balance-control-inventory.v4'
      ? periodClearingHistory(capture, events)
      : undefined;
  const linked = (field: string) => {
    const result = new Map<string, Row[]>();
    for (const e of events.values())
      if (typeof e[field] === 'string') {
        const id = text(e, field),
          list = result.get(id) ?? [];
        list.push(e);
        result.set(id, list);
      }
    return result;
  };
  const cutovers = new Map(
      source('crest.opening_cutovers')
        .filter((c) => historical(c) && text(c, 'cutover_on') <= through)
        .map((c) => [text(c, 'id'), c]),
    ),
    components = index('crest.opening_posted_components'),
    opening = new Map<string, Total>(),
    money = new Map<string, Total>(),
    corrections = new Map<string, Total>(),
    transfers = new Map<string, Total>(),
    owners = new Map<string, Total>();
  for (const c of components.values())
    if (cutovers.has(text(c, 'cutover_id')))
      add(opening, text(c, 'account_id'), amount(c, 'debit_cents') - amount(c, 'credit_cents'));
  for (const m of source('crest.money_movements'))
    if (events.has(text(m, 'event_id'))) add(money, text(m, 'account_id'), amount(m, 'signed_cents'));
  const failures = index('crest.collection_failures'),
    failureEvents = linked('collection_failure_id');
  for (const f of failures.values())
    if (f.kind === 'recording_error')
      for (const e of failureEvents.get(text(f, 'id')) ?? []) {
        require(e);
        add(corrections, text(f, 'money_account_id'), -amount(f, 'cents'));
      }
  const activity: Array<{ event: string; account: string; id: string; kind: string; cents: bigint }> = [],
    obligations = index('crest.owner_obligations');
  for (const m of source('crest.owner_custody_movements'))
    if (m.flow !== 'opening' && events.has(text(m, 'event_id')))
      activity.push({
        event: text(m, 'event_id'),
        account: text(m, 'account_id'),
        id: text(m, 'id'),
        kind: 'custody',
        cents: (m.direction === 'increase' ? 1n : -1n) * amount(m, 'cents'),
      });
  for (const o of obligations.values())
    if (o.source_opening_component_id === null && events.has(text(o, 'event_id')))
      activity.push({
        event: text(o, 'event_id'),
        account: text(o, 'account_id'),
        id: text(o, 'id'),
        kind: 'obligation',
        cents: -amount(o, 'cents'),
      });
  for (const [name, field, eventField, kind] of [
    ['crest.owner_obligation_consumptions', 'settlement_id', 'owner_settlement_id', 'settlement'],
    [
      'crest.owner_funding_correction_consumptions',
      'source_correction_id',
      'owner_funding_correction_id',
      'correction',
    ],
  ] as const) {
    const byParent = linked(eventField);
    for (const x of source(name)) {
      const o = obligations.get(text(x, 'obligation_id'));
      require(o);
      for (const e of byParent.get(text(x, field)) ?? [])
        activity.push({
          event: text(e, 'id'),
          account: text(o, 'account_id'),
          id: text(x, 'id'),
          kind,
          cents: amount(x, 'cents'),
        });
    }
  }
  const noncustody = new Map<string, Total>(),
    custody = new Map<string, (typeof activity)[number]>();
  for (const a of activity) {
    add(owners, a.account, a.cents);
    if (a.kind === 'custody') custody.set(a.id, a);
    else add(noncustody, JSON.stringify([a.event, a.account]), a.cents);
  }
  const mappings = index('crest.account_mapping_versions'),
    legs = index('crest.business_transfer_legs'),
    settlements = index('crest.opening_transfer_settlements');
  const legEvents = linked('business_transfer_leg_id'),
    settlementEvents = linked('opening_transfer_settlement_id');
  for (const t of legs.values()) {
    if (!['dispatch', 'arrival', 'return'].includes(text(t, 'kind'))) continue;
    const m = mappings.get(text(t, 'transit_mapping_id'));
    require(m);
    if (m.purpose !== 'transfer_transit') continue;
    for (const e of legEvents.get(text(t, 'id')) ?? []) {
      require(e);
      add(transfers, text(m, 'account_id'), (t.kind === 'dispatch' ? 1n : -1n) * amount(t, 'gross_cents'));
    }
  }
  for (const t of settlements.values()) {
    const c = components.get(text(t, 'component_id'));
    require(c);
    if (c.source_kind === 'transfer_transit' && cutovers.has(text(c, 'cutover_id')))
      for (const e of settlementEvents.get(text(t, 'id')) ?? []) {
        require(e);
        add(transfers, text(c, 'account_id'), -amount(t, 'gross_cents'));
      }
  }
  const duePurposes = new Set([
      'expense_owner_funding',
      'money_account_fee_personal',
      'owner_repayment',
      'owner_correction_payable',
      'owner_correction_payable_opening',
    ]),
    dueLines = new Map<string, Total>();
  for (const l of lines)
    if (
      l.opening_component_id === null &&
      l.money_movement_id === null &&
      l.custody_movement_id === null &&
      duePurposes.has(text(l, 'purpose'))
    )
      add(
        dueLines,
        JSON.stringify([eventFor(l).id, l.account_id]),
        amount(l, 'debit_cents') - amount(l, 'credit_cents'),
      );
  function covered(l: Row) {
    if (l.opening_component_id !== null || l.money_movement_id !== null) return true;
    const e = eventFor(l),
      account = text(l, 'account_id'),
      net = amount(l, 'debit_cents') - amount(l, 'credit_cents'),
      a = typeof l.custody_movement_id === 'string' ? custody.get(l.custody_movement_id) : null;
    if (classified?.covers(text(e, 'id'), account, text(l, 'purpose'), net)) return true;
    if (a && a.event === e.id && a.account === account && a.cents === net) return true;
    const pair = JSON.stringify([e.id, account]),
      owner = noncustody.get(pair);
    if (
      l.custody_movement_id === null &&
      duePurposes.has(text(l, 'purpose')) &&
      accounts.get(account)?.control_kind === 'due_owner' &&
      owner &&
      dueLines.get(pair)?.cents === owner.cents
    )
      return true;
    if (l.purpose === 'transfer_transit' && typeof l.business_transfer_leg_id === 'string') {
      const t = legs.get(l.business_transfer_leg_id),
        m = t ? mappings.get(text(t, 'transit_mapping_id')) : null;
      if (
        t &&
        m &&
        e.business_transfer_leg_id === t.id &&
        e.opening_transfer_settlement_id === null &&
        m.account_id === account &&
        m.purpose === 'transfer_transit' &&
        t.actual_on === e.effective_on &&
        ['dispatch', 'arrival', 'return'].includes(text(t, 'kind')) &&
        e.template === (t.kind === 'dispatch' ? 'P17' : 'P18') &&
        amount(l, 'debit_cents') === (t.kind === 'dispatch' ? amount(t, 'gross_cents') : 0n) &&
        amount(l, 'credit_cents') === (t.kind === 'dispatch' ? 0n : amount(t, 'gross_cents'))
      )
        return true;
    }
    if (l.purpose === 'opening_transfer_transit' && typeof l.opening_transfer_settlement_id === 'string') {
      const t = settlements.get(l.opening_transfer_settlement_id),
        c = t ? components.get(text(t, 'component_id')) : null,
        o = c ? cutovers.get(text(c, 'cutover_id')) : null;
      if (
        t &&
        c &&
        o &&
        e.opening_transfer_settlement_id === t.id &&
        e.business_transfer_leg_id === null &&
        c.source_kind === 'transfer_transit' &&
        c.account_id === account &&
        t.actual_on === e.effective_on &&
        text(t, 'actual_on') >= text(o, 'cutover_on') &&
        e.template === 'P18' &&
        amount(l, 'debit_cents') === 0n &&
        amount(l, 'credit_cents') === amount(t, 'gross_cents')
      )
        return true;
    }
    const failure =
      typeof e.collection_failure_id === 'string' ? failures.get(e.collection_failure_id) : null;
    return (
      l.purpose === 'collection_failure_money' &&
      failure?.kind === 'recording_error' &&
      failure.money_account_id === account
    );
  }
  const ledger = new Map<string, { debit: bigint; credit: bigint; period: bigint; uncovered: bigint }>();
  for (const l of lines) {
    const id = text(l, 'account_id'),
      t = ledger.get(id) ?? { debit: 0n, credit: 0n, period: 0n, uncovered: 0n };
    require(accounts.has(id));
    t.debit += amount(l, 'debit_cents');
    t.credit += amount(l, 'credit_cents');
    if (text(eventFor(l), 'effective_on') >= starts) t.period++;
    if (!covered(l)) t.uncovered++;
    ledger.set(id, t);
  }
  const trialRows = [...ledger]
    .map(([id, t]) => {
      const a = accounts.get(id)!,
        v = versions.get(id);
      require(v && (v.active === 'true' || v.active === 'false'));
      return {
        accountId: id,
        code: text(a, 'code'),
        name: text(v, 'name'),
        accountType: text(a, 'account_type'),
        normalSide: text(a, 'normal_side'),
        active: v.active === 'true',
        debitCents: String(t.debit),
        creditCents: String(t.credit),
        balanceCents: String(t.debit - t.credit),
      };
    })
    .sort((a, b) => compare(a.code, b.code) || compare(a.accountId, b.accountId));
  const sums = trialRows.reduce(
    (t, r) => {
      const balance = BigInt(r.balanceCents);
      t.debit += BigInt(r.debitCents);
      t.credit += BigInt(r.creditCents);
      t.debitBalance += balance > 0n ? balance : 0n;
      t.creditBalance += balance < 0n ? -balance : 0n;
      return t;
    },
    { debit: 0n, credit: 0n, debitBalance: 0n, creditBalance: 0n },
  );
  require(sums.debit === sums.credit);
  const report = object(snapshot.trialBalance);
  require(
    isDeepStrictEqual(report.rows, trialRows) &&
      isDeepStrictEqual(report.totals, {
        debitCents: String(sums.debit),
        creditCents: String(sums.credit),
        debitBalanceCents: String(sums.debitBalance),
        creditBalanceCents: String(sums.creditBalance),
      }) &&
      report.postedEventCount === String(events.size) &&
      report.coverageStart === ([...events.values()].map((e) => text(e, 'effective_on')).sort()[0] ?? null),
  );
  require(object(report.coverage).openingBalancesIncluded === cutovers.size > 0);
  const channels = source('crest.money_channel_versions').filter(
      (c) => historical(c) && text(c, 'effective_from') <= through,
    ),
    channelDates = new Map<string, string>();
  for (const c of channels) {
    const id = text(c, 'channel_id'),
      date = text(c, 'effective_from');
    if (date > (channelDates.get(id) ?? '')) channelDates.set(id, date);
  }
  const channelAccounts = new Set(channels.map((c) => text(c, 'account_id'))),
    physicalAccounts = new Set(
      channels
        .filter(
          (c) =>
            c.active === 'true' &&
            ['cash', 'checks'].includes(text(c, 'kind')) &&
            c.effective_from === channelDates.get(text(c, 'channel_id')),
        )
        .map((c) => text(c, 'account_id')),
    );
  const balanceRows = [...accounts.values()]
    .filter(
      (a) =>
        ([
          'tax_payable',
          'cash',
          'checks',
          'transfer_transit',
          'owner_custody',
          'fixed_asset',
          'accumulated_depreciation',
          'prepaid',
          'debt',
          'due_owner',
          ...(classified ? ['other_receivable'] : []),
        ].includes(a.control_kind ?? '') ||
          (a.control_kind === null && ['asset', 'liability'].includes(text(a, 'account_type')))) &&
        (localDate(text(a, 'created_at')) <= through ||
          ledger.has(text(a, 'id')) ||
          opening.has(text(a, 'id')) ||
          money.has(text(a, 'id')) ||
          channelAccounts.has(text(a, 'id'))),
    )
    .sort((a, b) => compare(text(a, 'id'), text(b, 'id')))
    .map((a) => {
      const id = text(a, 'id'),
        v = versions.get(id);
      require(v);
      const l = ledger.get(id) ?? { debit: 0n, credit: 0n, period: 0n, uncovered: 0n },
        o = opening.get(id) ?? zero(),
        m = money.get(id) ?? zero(),
        c = corrections.get(id) ?? zero(),
        t = transfers.get(id) ?? zero(),
        w = owners.get(id) ?? zero(),
        extra = classified?.byAccount.get(id) ?? zero(),
        book = l.debit - l.credit,
        total = o.cents + m.cents + c.cents + t.cents + w.cents + extra.cents,
        tax = a.control_kind === 'tax_payable',
        physical = physicalAccounts.has(id);
      return {
        accountId: id,
        code: text(a, 'code'),
        name: text(v, 'name'),
        controlKind: a.control_kind,
        normalSide: text(a, 'normal_side'),
        accountType: text(a, 'account_type'),
        reportRole: text(a, 'report_role'),
        requirement: tax
          ? 'tax_classification'
          : ['cash', 'checks'].includes(a.control_kind ?? '')
            ? 'cash_and_checks'
            : a.control_kind === 'transfer_transit'
              ? 'transit'
              : a.control_kind === 'owner_custody'
                ? 'owner_custody'
                : a.account_type === 'liability'
                  ? 'debt_and_other_liabilities'
                  : 'assets_and_prepaids',
        bookCents: String(book),
        openingCents: String(o.cents),
        openingComponentCount: String(o.count),
        ownerCents: String(w.cents),
        ownerSourceCount: String(w.count),
        moneyCents: String(m.cents),
        moneyMovementCount: String(m.count),
        recordingErrorCents: String(c.cents),
        recordingErrorCount: String(c.count),
        transferCents: String(t.cents),
        transferLegCount: String(t.count),
        ...(classified
          ? { classifiedCents: String(extra.cents), classificationCount: String(extra.count) }
          : {}),
        periodLineCount: String(l.period),
        uncoveredLineCount: tax ? null : String(l.uncovered),
        sourceCents: tax ? null : String(total),
        sourceState: tax
          ? 'kernel_verified'
          : l.uncovered > 0n
            ? 'unavailable'
            : book !== total
              ? 'mismatch'
              : ['cash', 'owner_custody', 'transfer_transit'].includes(a.control_kind ?? '') && book < 0n
                ? 'economic_violation'
                : 'matched',
        activePhysicalChannel: physical,
        evidenceRequired: book !== 0n || o.count > 0n || l.period > 0n || physical,
      };
    });
  require(balances.asOfOn === through && isDeepStrictEqual(balances.rows, balanceRows));
  const material = Object.fromEntries(
    Object.entries(balances).filter(([k]) => k !== 'sourceSha256' && k !== 'observedBusinessOn'),
  );
  require(createHash('sha256').update(postgresJsonb(material)).digest('hex') === balances.sourceSha256);
  return Object.freeze({
    trialAccounts: trialRows.length,
    balanceAccounts: balanceRows.length,
    postedEvents: events.size,
    journalLines: lines.length,
    retainedTrialAndBalanceRowsReconstructed: true as const,
    externalSourceCompletenessVerified: false as const,
    refundDueHistoryIndependentlyReconstructed: false as const,
  });
}
