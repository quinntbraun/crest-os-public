import { includesReviewedBooks } from './book-source-columns.ts';
import { includesOwnerRecords } from './book-source-columns.ts';
import { ownerMixedFeeSourceInventory } from './owner-mixed-fee-source-columns.ts';
import { ownerOpeningBusinessSourceInventory } from './owner-opening-source-columns.ts';
import {
  verifyOpeningOwnerObligationSources,
  verifyActualReturnOpeningOwnerObligationSources,
} from './opening-owner-source-integrity.ts';
import { ownerActualReturnBusinessSourceInventory } from './owner-actual-return-source-columns.ts';
import { verifyOwnerActualReturnSourceIntegrity } from './owner-actual-return-source-integrity.ts';
// Independent BigInt replay from original sources, not stored running balances.
// Source/journal/audit reconstruction and live backup authority are separate gates.
import { isDeepStrictEqual } from 'node:util';
import { customerDate, customerUuid, customerVersion } from '../customer/customer-contract.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import { ownerReturnBusinessSourceInventory } from './owner-return-source-columns.ts';
import { unclassifiedSourceContext, unclassifiedSourceRow } from './unclassified-source-context.ts';
import {
  verifyOwnerIdentifiedContributionCapacity,
  verifyOwnerFundingReturnReversalCapacity,
  verifyOwnerOpeningFundingCapacity,
  verifyOwnerActualCapitalReturnCapacity,
} from './owner-funding-capacity.ts';
type Row = CurrentBusinessRows['sources'][number]['rows'][number];
type Range = { from: bigint; to: bigint };
type Order = { on: string; phase: number; commit: bigint; event: bigint; id: string };
function require(value: unknown, boundary = 'OWNER_RETURN_SOURCE_CAPACITY_REQUIRED'): asserts value {
  if (!value) throw Error(boundary);
}
function text(row: Row, key: string) {
  const value = row[key];
  require(typeof value === 'string');
  return value;
}
function cents(value: string | null | undefined) {
  require(
    typeof value === 'string' &&
      /^(0|[1-9][0-9]{0,18})$/.test(value) &&
      BigInt(value) <= 9223372036854775807n,
  );
  return BigInt(value);
}
function compare(a: Order, b: Order) {
  return a.on < b.on
    ? -1
    : a.on > b.on
      ? 1
      : a.phase - b.phase ||
        (a.commit < b.commit ? -1 : a.commit > b.commit ? 1 : 0) ||
        (a.event < b.event ? -1 : a.event > b.event ? 1 : 0) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
function take(available: Range[], selected: Range) {
  const index = available.findIndex((r) => r.from <= selected.from && selected.to <= r.to);
  require(index >= 0 && selected.to > selected.from, 'OWNER_RETURN_REPLAY_UNAVAILABLE_RANGE');
  const before = available[index]!;
  available.splice(
    index,
    1,
    ...(before.from < selected.from ? [{ from: before.from, to: selected.from }] : []),
    ...(selected.to < before.to ? [{ from: selected.to, to: before.to }] : []),
  );
}
function restore(available: Range[], selected: Range) {
  require(selected.to > selected.from &&
    !available.some(
      (r) => r.from < selected.to && selected.from < r.to,
    ), 'OWNER_RETURN_REPLAY_DUPLICATE_RESTORATION');
  available.push({ ...selected });
  available.sort((a, b) => (a.from < b.from ? -1 : 1));
  for (let i = available.length - 1; i > 0; i--)
    if (available[i - 1]!.to === available[i]!.from) {
      available[i - 1]!.to = available[i]!.to;
      available.splice(i, 1);
    }
}
const amount = (ranges: readonly Range[]) => ranges.reduce((sum, r) => sum + r.to - r.from, 0n);
function replaySourceCapacity(
  capture: Pick<CurrentBusinessRows, 'businessId' | 'sources'> & Readonly<{ profile: string }>,
  opening: boolean,
  actualReturn = false,
  options: Readonly<{ allowCustodyFees?: boolean; allowMixedFees?: boolean }> = {},
) {
  require(!options.allowCustodyFees || actualReturn);
  require(!options.allowMixedFees || actualReturn);
  const inventory = ownerMixedFeeSourceInventory(
      actualReturn
        ? ownerActualReturnBusinessSourceInventory
        : opening
          ? ownerOpeningBusinessSourceInventory
          : ownerReturnBusinessSourceInventory,
      options.allowMixedFees,
    ),
    count = inventory.length;
  require(
    (actualReturn
      ? opening &&
        (capture.profile === 'crest.owner-actual-return-business-candidate.v1' ||
          capture.profile === 'crest.current-business-rows.v15')
      : capture.profile ===
          (opening
            ? 'crest.owner-opening-business-candidate.v1'
            : 'crest.owner-return-business-candidate.v1') ||
        (opening && capture.profile === 'crest.current-business-rows.v14')) &&
      customerUuid(capture.businessId) &&
      capture.sources.length === count,
  );
  const sources = new Map(capture.sources.map((source) => [source.source, source]));
  require(sources.size === count);
  let records = 0;
  for (const descriptor of inventory) {
    const source = sources.get(descriptor.source);
    require(source && isDeepStrictEqual(source.columns, descriptor.columns));
    records += source.rows.length;
    require(records <= 100000);
    for (const row of source.rows)
      require(
        (source.source === 'crest.businesses' ? row.id : row.business_id) === capture.businessId &&
          isDeepStrictEqual(Object.keys(row).sort(), [...source.columns].sort()),
      );
  }
  if (actualReturn) {
    verifyOwnerActualReturnSourceIntegrity(capture, options);
    verifyActualReturnOpeningOwnerObligationSources(capture, options);
  } else if (opening)
    verifyOpeningOwnerObligationSources(
      capture as Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
    );
  const rows = (name: string) => {
    const source = sources.get(name.startsWith('crest') ? name : 'crest.' + name);
    require(source);
    return source.rows;
  };
  function index(name: string) {
    const result = new Map<string, Row>();
    for (const row of rows(name)) {
      const id = text(row, 'id');
      require(customerUuid(id) && !result.has(id));
      result.set(id, row);
    }
    return result;
  }
  function get(map: Map<string, Row>, id: string | null | undefined) {
    require(typeof id === 'string');
    const row = map.get(id);
    require(row);
    return row;
  }
  const events = index('financial_events'),
    groups = index('atomic_finance_groups'),
    splits = index('owner_funding_splits'),
    contributions = index('owner_contribution_lots'),
    obligations = index('owner_obligations'),
    settlements = index('owner_settlements'),
    corrections = index('owner_funding_corrections'),
    reversals = index('owner_capital_return_reversals'),
    capitalMovements = index('owner_contribution_movements'),
    custody = index('owner_custody_movements'),
    lots = index('owner_custody_lots'),
    consumptions = index('owner_custody_consumptions'),
    storedRanges = index('owner_custody_range_movements'),
    accounts = index('accounts'),
    channels = index('money_channel_versions'),
    entries = index('journal_entries');
  const actualReceipts = actualReturn ? index('owner_actual_capital_returns') : new Map<string, Row>();
  const custodyByEvent = new Map<string, Row[]>();
  for (const movement of custody.values()) {
    const key = text(movement, 'event_id'),
      values = custodyByEvent.get(key) ?? [];
    values.push(movement);
    custodyByEvent.set(key, values);
  }
  function order(event: Row, id: string, phase = 1): Order {
    const group = get(groups, event.group_id);
    require(
      customerDate(event.effective_on) &&
        customerVersion(group.commit_sequence) &&
        group.commit_sequence !== '0' &&
        customerVersion(event.event_sequence) &&
        event.event_sequence !== '0',
    );
    return {
      on: event.effective_on,
      phase,
      commit: BigInt(group.commit_sequence),
      event: BigInt(event.event_sequence),
      id,
    };
  }
  const eventSources = new Map<string, Row[]>();
  for (const event of events.values())
    for (const key of [
      'owner_settlement_id',
      'owner_funding_correction_id',
      'owner_capital_return_reversal_id',
      ...(actualReturn ? ['owner_actual_capital_return_id'] : []),
    ])
      if (event[key] !== null) {
        const identity = key + ':' + text(event, key),
          values = eventSources.get(identity) ?? [];
        values.push(event);
        eventSources.set(identity, values);
      }
  function eventFor(key: string, id: string) {
    const selected = eventSources.get(key + ':' + id);
    require(selected?.length === 1);
    return selected[0]!;
  }
  function selection(value: string | null | undefined, key: string) {
    require(typeof value === 'string');
    const raw = parseRecoveryJson(value);
    require(Array.isArray(raw) && raw.length > 0 && raw.length <= 256);
    return raw.map((item) => {
      require(item && typeof item === 'object' && !Array.isArray(item));
      const r = item as Record<string, unknown>;
      require(
        typeof r[key] === 'string' &&
          customerUuid(r[key]) &&
          typeof r.offsetCents === 'string' &&
          typeof r.cents === 'string',
      );
      const from = cents(r.offsetCents),
        size = cents(r.cents);
      require(size > 0n && from + size <= 9223372036854775807n);
      return { originId: r[key], offsetCents: r.offsetCents, cents: r.cents };
    });
  }
  const capitalAccounts = [...accounts.values()].filter((a) => a.code === '3100'),
    debtAccounts = [...accounts.values()].filter((a) => a.code === '2350');
  require(
    capitalAccounts.length <= 1 &&
      debtAccounts.length <= 1 &&
      (opening || (capitalAccounts.length === 1 && debtAccounts.length === 1)),
  );
  const capitalAccount = capitalAccounts[0],
    debtAccount = debtAccounts[0];
  if (capitalAccount)
    require(
      capitalAccount.account_type === 'equity' &&
        capitalAccount.normal_side === 'credit' &&
        capitalAccount.currency === 'USD',
    );
  if (debtAccount)
    require(
      debtAccount.account_type === 'liability' &&
        debtAccount.normal_side === 'credit' &&
        debtAccount.currency === 'USD',
    );
  const ownerOperations = actualReturn && includesOwnerRecords(unclassifiedSourceContext(capture)?.profile);
  const bookOrigins = new Map<string, Row>();
  const reviewedFunding = new Map<string, string>();
  const complete = unclassifiedSourceContext(capture);
  if (complete && includesReviewedBooks(complete.profile)) {
    const sources = complete.sources.find((t) => t.source === 'crest.book_adjustments');
    require(sources);
    for (const row of sources.rows)
      if (row.kind === 'owner_deposit' || row.kind === 'owner_purchase' || row.kind === 'owner_ap_payment') {
        const key = text(row, 'event_id');
        require(!bookOrigins.has(key));
        bookOrigins.set(key, row);
      }
  }
  const funding: { order: Order; record: Record<string, unknown> }[] = [];
  function addFunding(
    event: Row,
    id: string,
    ownerId: string,
    kind: string,
    extra: Record<string, unknown>,
    phase = 1,
  ) {
    require(customerUuid(id) && customerUuid(ownerId));
    funding.push({
      order: order(event, id, phase),
      record: {
        id,
        eventId: event.id,
        effectiveOn: event.effective_on,
        sequence: '0',
        ownerId,
        kind,
        ...extra,
      },
    });
  }
  for (const [origins, kind, account] of [
    [contributions, 'contribution', capitalAccount],
    [obligations, 'obligation', debtAccount],
  ] as const)
    for (const origin of origins.values()) {
      require(origin.account_id === account?.id && cents(origin.cents) > 0n);
      if (opening && kind === 'obligation' && origin.source_opening_component_id !== null) {
        require(origin.source_funding_split_id === null && origin.source_correction_id === null);
        addFunding(
          get(events, origin.event_id),
          text(origin, 'id'),
          text(origin, 'owner_actor_id'),
          'opening_obligation',
          { sourceId: origin.source_opening_component_id, cents: origin.cents },
          0,
        );
        continue;
      }
      if (origin.source_correction_id !== null) {
        require(origin.source_funding_split_id === null);
        continue;
      }
      if (actualReturn && kind === 'contribution' && origin.source_actual_return_id !== null) {
        const source = get(actualReceipts, origin.source_actual_return_id);
        require(source.contribution_lot_id === origin.id && origin.source_funding_split_id === null);
        continue;
      }
      if (ownerOperations && kind === 'contribution') {
        const id = unclassifiedSourceRow(capture, 'crest.owner_contribution_lots', origin)?.row
          .clearing_decision_id;
        if (id) {
          const decision = unclassifiedSourceRow(capture, 'crest.clearing_decisions', { id })?.row;
          require(
            origin.id === id &&
              origin.source_funding_split_id === null &&
              decision?.action === 'classify' &&
              decision.kind === 'inflow' &&
              decision.cause === 'owner_contribution' &&
              decision.event_id === origin.event_id &&
              decision.target_id === origin.owner_actor_id &&
              decision.cents === origin.cents,
          );
          addFunding(
            get(events, origin.event_id),
            id,
            text(origin, 'owner_actor_id'),
            'identified_contribution',
            { sourceId: id, cents: origin.cents },
          );
          continue;
        }
      }
      const book = bookOrigins.get(origin.event_id!);
      if (book) {
        const review = JSON.parse(text(book, 'review'));
        require(
          origin.id === origin.event_id &&
            origin.source_funding_split_id === null &&
            book.created_by === origin.owner_actor_id &&
            book.cents === origin.cents &&
            review.funding === (kind === 'contribution' ? 'contribution' : 'reimbursement_due') &&
            review.lines[1].accountId === origin.account_id,
        );
        addFunding(get(events, origin.event_id), text(origin, 'id'), text(origin, 'owner_actor_id'), kind, {
          sourceId: book.id,
          cents: origin.cents,
        });
        reviewedFunding.set(text(origin, 'id'), text(book, 'id'));
        bookOrigins.delete(origin.event_id!);
        continue;
      }
      const source = get(splits, origin.source_funding_split_id),
        event = get(events, origin.event_id);
      require(
        source.event_id === event.id &&
          source.owner_actor_id === origin.owner_actor_id &&
          source.account_id === origin.account_id &&
          source.personal_cents === origin.cents &&
          source.personal_kind === (kind === 'contribution' ? 'contribution' : 'reimbursement_due'),
      );
      addFunding(event, text(origin, 'id'), text(origin, 'owner_actor_id'), kind, {
        sourceId: origin.source_funding_split_id,
        cents: origin.cents,
      });
    }
  require(bookOrigins.size === 0);
  if (ownerOperations) {
    const byDecision = new Map<string, Row[]>();
    for (const movement of capitalMovements.values()) {
      if (movement.kind !== 'identification_reverse') continue;
      const id = unclassifiedSourceRow(capture, 'crest.owner_contribution_movements', movement)?.row
        .clearing_decision_id;
      require(customerUuid(id));
      const list = byDecision.get(id) ?? [];
      list.push(movement);
      byDecision.set(id, list);
    }
    for (const [id, list] of byDecision) {
      const decision = unclassifiedSourceRow(capture, 'crest.clearing_decisions', { id })?.row;
      require(
        decision &&
          decision.action === 'reverse' &&
          decision.cause === 'owner_contribution' &&
          list.reduce((sum, m) => sum + cents(m.cents), 0n) === cents(decision.cents),
      );
      const slices = list.map((m) => {
        require(
          m.event_id === decision.event_id &&
            m.contribution_lot_id === decision.reverses_id &&
            m.owner_actor_id === decision.target_id,
        );
        return { originId: m.contribution_lot_id, offsetCents: m.offset_cents, cents: m.cents };
      });
      addFunding(get(events, decision.event_id), id, text(decision, 'target_id'), 'identification_reverse', {
        slices,
      });
    }
  }
  for (const s of settlements.values()) {
    const capital = s.kind === 'capital_return';
    require(capital || s.kind === 'reimbursement');
    require(s.account_id === (capital ? capitalAccount?.id : debtAccount?.id));
    const selected = selection(
      capital ? s.contribution_slices : s.obligation_slices,
      capital ? 'contributionLotId' : 'obligationId',
    );
    require(selected.reduce((sum, slice) => sum + cents(slice.cents), 0n) === cents(s.cents));
    addFunding(
      eventFor('owner_settlement_id', text(s, 'id')),
      text(s, 'id'),
      text(s, 'owner_actor_id'),
      text(s, 'kind'),
      { slices: selected, ...(actualReturn && capital ? { flow: s.flow } : {}) },
    );
  }
  for (const c of corrections.values()) {
    const forward = c.kind === 'contribution_to_obligation';
    require(forward || c.kind === 'obligation_to_contribution');
    require(c.contribution_account_id === capitalAccount?.id && c.payable_account_id === debtAccount?.id);
    const selected = selection(c.selected_slices, forward ? 'contributionLotId' : 'obligationId');
    require(selected.reduce((sum, slice) => sum + cents(slice.cents), 0n) === cents(c.cents));
    addFunding(
      eventFor('owner_funding_correction_id', text(c, 'id')),
      text(c, 'id'),
      text(c, 'owner_actor_id'),
      forward ? 'to_obligation' : 'to_contribution',
      {
        slices: selected,
        resultOriginId: forward ? c.result_obligation_id : c.result_contribution_id,
        evidence: parseRecoveryJson(text(c, 'evidence')),
        reason: c.reason,
      },
    );
  }
  for (const c of reversals.values()) {
    const original = get(settlements, c.original_settlement_id),
      selected = selection(c.contribution_slices, 'originalMovementId').map((slice) => {
        const movement = get(capitalMovements, slice.originId);
        require(
          movement.kind === 'capital_return' &&
            eventFor('owner_settlement_id', text(original, 'id')).id === movement.event_id,
        );
        return { ...slice, originId: text(movement, 'contribution_lot_id') };
      });
    require(selected.reduce((sum, slice) => sum + cents(slice.cents), 0n) === cents(c.cents));
    addFunding(
      eventFor('owner_capital_return_reversal_id', text(c, 'id')),
      text(c, 'id'),
      text(original, 'owner_actor_id'),
      'capital_return_reversal',
      {
        slices: selected,
        originalSettlementId: c.original_settlement_id,
        correctionKind: c.correction_kind,
        evidence: parseRecoveryJson(text(c, 'evidence')),
        reason: c.reason,
      },
    );
  }
  for (const c of actualReceipts.values()) {
    const selected = selection(c.contribution_slices, 'originalMovementId').map((slice) => {
      const movement = get(capitalMovements, slice.originId);
      require(
        movement.kind === 'capital_return' &&
          eventFor('owner_settlement_id', text(c, 'original_settlement_id')).id === movement.event_id,
      );
      return { ...slice, originId: text(movement, 'contribution_lot_id') };
    });
    addFunding(
      eventFor('owner_actual_capital_return_id', text(c, 'id')),
      text(c, 'id'),
      text(c, 'owner_actor_id'),
      'capital_return_received',
      {
        slices: selected,
        originalSettlementId: c.original_settlement_id,
        resultOriginId: c.contribution_lot_id,
        fundingElection: 'contribution',
        flow: 'external',
        externalEvidenceId: c.external_evidence_id,
        evidence: parseRecoveryJson(text(c, 'evidence')),
        reason: c.reason,
        confirmed: c.confirmed_received === 'true' && c.confirmed_contribution === 'true',
      },
    );
  }
  funding.sort((a, b) => compare(a.order, b.order));
  funding.forEach((item, index) => {
    item.record.sequence = String(index + 1);
  });
  const fundingProof = (
    ownerOperations
      ? verifyOwnerIdentifiedContributionCapacity
      : actualReturn
        ? verifyOwnerActualCapitalReturnCapacity
        : opening
          ? verifyOwnerOpeningFundingCapacity
          : verifyOwnerFundingReturnReversalCapacity
  )({
    businessId: capture.businessId,
    throughOn: funding.at(-1)?.order.on ?? '1900-01-01',
    contributionAccountId: capitalAccount?.id ?? null,
    obligationAccountId: debtAccount?.id ?? null,
    events: funding.map((item) => item.record),
  });
  require(
    contributions.size === fundingProof.contributions.length &&
      obligations.size === fundingProof.obligations.length,
  );
  for (const [projected, origins] of [
    [fundingProof.contributions, contributions],
    [fundingProof.obligations, obligations],
  ] as const)
    for (const origin of projected) {
      const row = get(origins, origin.id);
      require(row.owner_actor_id === origin.ownerId && row.cents === origin.originalCents);
      require(
        origin.source.kind === 'identified_inflow'
          ? ownerOperations && row.id === origin.source.id
          : origin.source.kind === 'approved_opening'
            ? opening &&
              row.source_opening_component_id === origin.source.id &&
              row.source_funding_split_id === null &&
              row.source_correction_id === null
            : origin.source.kind === 'original_funding'
              ? (row.source_funding_split_id ?? reviewedFunding.get(origin.id)) === origin.source.id &&
                row.source_correction_id === null
              : origin.source.kind === 'actual_capital_return_contribution'
                ? actualReturn &&
                  row.source_actual_return_id === origin.source.id &&
                  row.source_funding_split_id === null &&
                  row.source_correction_id === null
                : row.source_funding_split_id === null && row.source_correction_id === origin.source.id,
      );
    }
  // Custody is rebuilt from original lots/consumptions and explicit correction
  // selections. Stored restoration rows are compared only after reconstruction.
  type Action = {
    order: Order;
    kind: 'consume' | 'restore';
    lotId: string;
    movementId: string;
    from: bigint;
    size: bigint;
    originalConsumptionId: string | null;
    sourceReversalId: string | null;
  };
  const actions: Action[] = [],
    unreversed = new Map<string, Range[]>();
  for (const x of consumptions.values()) {
    const movement = get(custody, x.movement_id);
    require(movement.direction === 'decrease');
    const from = cents(x.offset_cents),
      size = cents(x.cents);
    require(size > 0n);
    actions.push({
      order: order(get(events, movement.event_id), text(x, 'id')),
      kind: 'consume',
      lotId: text(x, 'lot_id'),
      movementId: text(movement, 'id'),
      from,
      size,
      originalConsumptionId: text(x, 'id'),
      sourceReversalId: null,
    });
    unreversed.set(text(x, 'id'), [{ from, to: from + size }]);
  }
  for (const c of reversals.values()) {
    const event = eventFor('owner_capital_return_reversal_id', text(c, 'id')),
      movements = custodyByEvent.get(text(event, 'id')) ?? [];
    require(movements.length === 1);
    const movement = movements[0]!;
    require(
      movement.cause === 'capital_return_reversal' &&
        movement.direction === 'increase' &&
        movement.flow === 'noncash_designation' &&
        movement.cents === c.cents,
    );
    for (const [i, slice] of selection(c.custody_slices, 'originalMovementId').entries()) {
      const prior = get(storedRanges, slice.originId);
      require(prior.kind === 'consume');
      const x = get(consumptions, prior.source_consumption_id),
        old = get(custody, x.movement_id);
      require(
        eventFor('owner_settlement_id', text(c, 'original_settlement_id')).id === old.event_id &&
          old.channel_id === movement.channel_id &&
          old.account_id === movement.account_id &&
          old.owner_actor_id === movement.owner_actor_id &&
          cents(slice.offsetCents) >= cents(x.offset_cents) &&
          cents(slice.offsetCents) + cents(slice.cents) <= cents(x.offset_cents) + cents(x.cents),
      );
      require(compare(order(get(events, old.event_id), ''), order(event, '')) < 0);
      actions.push({
        order: order(event, text(c, 'id') + ':' + i),
        kind: 'restore',
        lotId: text(x, 'lot_id'),
        movementId: text(movement, 'id'),
        from: cents(slice.offsetCents),
        size: cents(slice.cents),
        originalConsumptionId: text(x, 'id'),
        sourceReversalId: text(c, 'id'),
      });
    }
  }
  actions.sort((a, b) => compare(a.order, b.order));
  require(actions.length <= 100000 && storedRanges.size === actions.length);
  const actionsByLot = new Map<string, Action[]>(),
    movementTotals = new Map<string, bigint>(),
    lotTotals = new Map<string, bigint>(),
    derived = new Map<string, number>();
  for (const action of actions) {
    const list = actionsByLot.get(action.lotId) ?? [];
    list.push(action);
    actionsByLot.set(action.lotId, list);
    const key = action.kind + ':' + action.movementId;
    movementTotals.set(key, (movementTotals.get(key) ?? 0n) + action.size);
  }
  for (const lot of lots.values()) {
    const key = text(lot, 'movement_id');
    lotTotals.set(key, (lotTotals.get(key) ?? 0n) + cents(lot.cents));
  }
  const rangeKey = (
    kind: string,
    lot: string,
    movement: string,
    from: string,
    size: string,
    original: string | null,
    reversal: string | null,
  ) => JSON.stringify([kind, lot, movement, from, size, original, reversal]);
  for (const row of storedRanges.values()) {
    require(row.kind === 'consume' || row.kind === 'restore');
    const key = rangeKey(
      row.kind,
      text(row, 'lot_id'),
      text(row, 'movement_id'),
      text(row, 'offset_cents'),
      text(row, 'cents'),
      row.kind === 'consume'
        ? text(row, 'source_consumption_id')
        : text(get(storedRanges, row.restoration_of_id), 'source_consumption_id'),
      row.kind === 'consume' ? null : text(row, 'source_return_reversal_id'),
    );
    derived.set(key, (derived.get(key) ?? 0) + 1);
  }
  const availableByAccount = new Map<string, bigint>(),
    projectedLots = [];
  for (const lot of lots.values()) {
    const incoming = get(custody, lot.movement_id),
      original = get(events, incoming.event_id);
    require(
      incoming.direction === 'increase' &&
        incoming.cause !== 'capital_return_reversal' &&
        cents(lot.cents) > 0n,
    );
    const available = [{ from: 0n, to: cents(lot.cents) }],
      created = order(original, '', incoming.cause === 'opening' ? 0 : 1);
    for (const action of actionsByLot.get(text(lot, 'id')) ?? []) {
      const movement = get(custody, action.movementId);
      require(
        compare(created, { ...action.order, id: '' }) < 0 &&
          movement.channel_id === incoming.channel_id &&
          movement.account_id === incoming.account_id &&
          movement.owner_actor_id === incoming.owner_actor_id &&
          action.from + action.size <= cents(lot.cents),
      );
      const selected = { from: action.from, to: action.from + action.size };
      if (action.kind === 'consume') take(available, selected);
      else {
        const remaining = unreversed.get(action.originalConsumptionId!);
        require(remaining);
        take(remaining, selected);
        restore(available, selected);
      }
    }
    const left = amount(available);
    availableByAccount.set(
      text(incoming, 'account_id'),
      (availableByAccount.get(text(incoming, 'account_id')) ?? 0n) + left,
    );
    projectedLots.push(
      Object.freeze({
        id: text(lot, 'id'),
        channelId: text(incoming, 'channel_id'),
        ownerId: text(incoming, 'owner_actor_id'),
        accountId: text(incoming, 'account_id'),
        originalCents: lot.cents,
        availableCents: left.toString(),
        availableSlices: Object.freeze(
          available.map((r) =>
            Object.freeze({ offsetCents: r.from.toString(), cents: (r.to - r.from).toString() }),
          ),
        ),
      }),
    );
  }
  for (const action of actions) {
    get(lots, action.lotId);
    require(derived.get(
      rangeKey(
        action.kind,
        action.lotId,
        action.movementId,
        action.from.toString(),
        action.size.toString(),
        action.originalConsumptionId,
        action.sourceReversalId,
      ),
    ) === 1, 'OWNER_RETURN_CUSTODY_DERIVED_RANGE_MISMATCH');
  }
  const movementBalances = new Map<string, bigint>(),
    accountChannels = new Map<string, string>();
  for (const m of custody.values()) {
    require(
      [
        'opening',
        'receipt',
        'cost',
        'owner_reimbursement',
        'capital_return',
        'capital_return_reversal',
        ...(actualReturn ? ['contribution'] : []),
        ...(options.allowCustodyFees ? ['fee'] : []),
      ].includes(text(m, 'cause')),
    );
    if (m.cause === 'fee') {
      const event = get(events, m.event_id);
      require(
        options.allowCustodyFees === true &&
          m.direction === 'decrease' &&
          m.flow === 'external' &&
          m.opening_component_id === null &&
          event.template === 'P20' &&
          customerUuid(event.money_account_fee_id),
      );
    }
    const incoming = m.direction === 'increase';
    require(incoming || m.direction === 'decrease');
    const account = get(accounts, m.account_id),
      channel = get(channels, m.channel_version_id),
      scope = JSON.stringify([m.channel_id, m.owner_actor_id]);
    require(
      account.control_kind === 'owner_custody' &&
        account.account_type === 'asset' &&
        account.normal_side === 'debit' &&
        account.currency === 'USD' &&
        channel.channel_id === m.channel_id &&
        channel.account_id === m.account_id &&
        channel.owner_actor_id === m.owner_actor_id,
    );
    require(
      !accountChannels.has(text(m, 'account_id')) || accountChannels.get(text(m, 'account_id')) === scope,
    );
    accountChannels.set(text(m, 'account_id'), scope);
    const sourceTotal =
      incoming && m.cause !== 'capital_return_reversal'
        ? (lotTotals.get(text(m, 'id')) ?? 0n)
        : (movementTotals.get((incoming ? 'restore' : 'consume') + ':' + text(m, 'id')) ?? 0n);
    require(sourceTotal === cents(m.cents) && sourceTotal > 0n);
    movementBalances.set(
      text(m, 'account_id'),
      (movementBalances.get(text(m, 'account_id')) ?? 0n) + (incoming ? sourceTotal : -sourceTotal),
    );
  }
  const ledger = new Map<string, bigint>();
  for (const line of rows('journal_lines')) {
    get(entries, line.entry_id);
    const debit = cents(line.debit_cents),
      credit = cents(line.credit_cents);
    require(debit > 0n !== credit > 0n);
    ledger.set(text(line, 'account_id'), (ledger.get(text(line, 'account_id')) ?? 0n) + debit - credit);
  }
  require((capitalAccount ? -(ledger.get(text(capitalAccount, 'id')) ?? 0n) : 0n) ===
    BigInt(fundingProof.availableContributionCents) &&
    (debtAccount ? -(ledger.get(text(debtAccount, 'id')) ?? 0n) : 0n) ===
      BigInt(fundingProof.unpaidObligationCents), 'OWNER_RETURN_FUNDING_JOURNAL_CONTROL_MISMATCH');
  for (const account of accounts.values())
    if (account.control_kind === 'owner_custody') {
      const id = text(account, 'id'),
        available = availableByAccount.get(id) ?? 0n;
      require(available === (movementBalances.get(id) ?? 0n) &&
        available === (ledger.get(id) ?? 0n), 'OWNER_RETURN_CUSTODY_JOURNAL_CONTROL_MISMATCH');
    }
  projectedLots.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return Object.freeze({
    profile: actualReturn
      ? ('crest.supplied-actual-return-owner-source-capacity.v1' as const)
      : opening
        ? ('crest.supplied-opening-owner-source-capacity.v1' as const)
        : ('crest.supplied-owner-return-capacity.v1' as const),
    businessId: capture.businessId,
    funding: fundingProof,
    custodyLots: Object.freeze(projectedLots),
    custodyAvailableCents: [...availableByAccount.values()]
      .reduce((sum, cents) => sum + cents, 0n)
      .toString(),
    custodyConsumptions: consumptions.size,
    custodyRestorations: actions.filter((a) => a.kind === 'restore').length,
    ownerFundingAndCustodyCapacityReplayed: true as const,
    derivedCustodyRangesMatched: true as const,
    journalControlBalancesMatched: true as const,
    sourcePostingSourcesVerified: false as const,
    sourceAuthorizationVerified: false as const,
    completeOwnerFundingHistoryVerified: false as const,
    personalAccountBalanceVerified: false as const,
    completeBackup: false as const,
  });
}

export function verifyOwnerReturnSourceCapacity(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
) {
  return replaySourceCapacity(capture, false);
}
export function verifyOwnerOpeningSourceCapacity(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
) {
  return replaySourceCapacity(capture, true);
}

export function verifyOwnerActualReturnSourceCapacity(
  capture: Pick<CurrentBusinessRows, 'businessId' | 'sources'> & Readonly<{ profile: string }>,
  options: Readonly<{ allowCustodyFees?: boolean; allowMixedFees?: boolean }> = {},
) {
  return replaySourceCapacity(capture, true, true, options);
}
