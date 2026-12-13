// ACCOUNTING26.3a supplied-source projection. This does not verify source
// authorization, journal posting, custody/cash availability, or permit a write.
import {
  customerDate,
  customerUuid,
  customerVersion,
  exactCustomerObject as exact,
} from '../customer/customer-contract.ts';
import { financeAccountReviewReason } from './finance-account-contract.ts';

const maximum = 9223372036854775807n;
function require(value: unknown): asserts value {
  if (!value) throw Error('OWNER_FUNDING_CAPACITY_REVIEW_REQUIRED');
}
function cents(value: unknown, zero = false): value is string {
  return (
    typeof value === 'string' &&
    /^(0|[1-9][0-9]{0,18})$/.test(value) &&
    BigInt(value) <= maximum &&
    (zero || value !== '0')
  );
}
type Range = { from: bigint; to: bigint };
type Slice = Readonly<{ originId: string; offsetCents: string; cents: string }>;
type Link = Range & { contributionId: string; contributionOffset: bigint };
type Origin = {
  id: string;
  ownerId: string;
  original: bigint;
  available: Range[];
  returned: bigint;
  converted: bigint;
  reimbursed: bigint;
  reclassified: bigint;
  links: Link[] | null;
  source: Readonly<{ kind: string; id: string; slices: readonly Slice[] }>;
};
function take(origin: Pick<Origin, 'available'>, range: Range) {
  const index = origin.available.findIndex((item) => item.from <= range.from && range.to <= item.to);
  require(index >= 0);
  const prior = origin.available[index]!;
  origin.available.splice(
    index,
    1,
    ...(prior.from < range.from ? [{ from: prior.from, to: range.from }] : []),
    ...(range.to < prior.to ? [{ from: range.to, to: prior.to }] : []),
  );
}
function restore(origin: Pick<Origin, 'available' | 'original'>, range: Range) {
  require(
    range.from >= 0n &&
      range.to <= origin.original &&
      range.to > range.from &&
      !origin.available.some((item) => item.from < range.to && range.from < item.to),
  );
  const sorted = [...origin.available, range].sort((a, b) => (a.from < b.from ? -1 : 1)),
    merged: Range[] = [];
  for (const item of sorted) {
    const last = merged.at(-1);
    if (last && last.to === item.from) last.to = item.to;
    else merged.push({ ...item });
  }
  origin.available = merged;
}
const available = (origin: Origin) => origin.available.reduce((sum, item) => sum + item.to - item.from, 0n);
const range = (slice: Slice) => ({
  from: BigInt(slice.offsetCents),
  to: BigInt(slice.offsetCents) + BigInt(slice.cents),
});
function evidence(value: unknown) {
  require(
    exact(value, ['reference', 'sha256']) &&
      financeAccountReviewReason(value.reference) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
  );
  return Object.freeze({ reference: value.reference, sha256: value.sha256 });
}
function project(origin: Origin) {
  return Object.freeze({
    id: origin.id,
    ownerId: origin.ownerId,
    originalCents: origin.original.toString(),
    availableCents: available(origin).toString(),
    returnedCents: origin.returned.toString(),
    convertedCents: origin.converted.toString(),
    reimbursedCents: origin.reimbursed.toString(),
    reclassifiedCents: origin.reclassified.toString(),
    availableSlices: Object.freeze(
      origin.available.map((item) =>
        Object.freeze({ offsetCents: item.from.toString(), cents: (item.to - item.from).toString() }),
      ),
    ),
    source: origin.source,
  });
}

export function verifyOwnerFundingCapacity(value: unknown) {
  return replay(value, false);
}
// Separate supplied-source projection for linked no-movement corrections. It
// cannot prove custody restoration or authorize the corresponding journal.
export function verifyOwnerFundingReturnReversalCapacity(value: unknown) {
  return replay(value, true);
}
export function verifyOwnerOpeningFundingCapacity(value: unknown) {
  return replay(value, true, true);
}
// A real recredit creates a new explicitly elected contribution. It consumes the
// old return's correction capacity without restoring the old contribution lot.
// Dedicated source/authority/custody/journal verification remains mandatory.
export function verifyOwnerActualCapitalReturnCapacity(value: unknown) {
  return replay(value, true, true, true);
}
export function verifyOwnerIdentifiedContributionCapacity(value: unknown) {
  return replay(value, true, true, true, true);
}
function replay(
  value: unknown,
  allowReturnReversals: boolean,
  allowOpening = false,
  allowActualReturns = false,
  allowIdentified = false,
) {
  require(
    exact(value, ['businessId', 'throughOn', 'contributionAccountId', 'obligationAccountId', 'events']) &&
      customerUuid(value.businessId) &&
      customerDate(value.throughOn) &&
      (customerUuid(value.contributionAccountId) || (allowOpening && value.contributionAccountId === null)) &&
      (customerUuid(value.obligationAccountId) || (allowOpening && value.obligationAccountId === null)) &&
      (value.contributionAccountId === null ||
        value.obligationAccountId === null ||
        value.contributionAccountId !== value.obligationAccountId) &&
      Array.isArray(value.events) &&
      value.events.length <= 100000,
  );
  const throughOn = value.throughOn;
  const contributions = new Map<string, Origin>(),
    obligations = new Map<string, Origin>(),
    ids = new Set<string>(),
    eventIds = new Set<string>(),
    orders = new Set<string>(),
    sourceIds = new Set<string>(),
    openingEventIds = new Set<string>();
  let selectedCount = 0;
  const corrections: Readonly<{
    eventId: string;
    kind: string;
    cents: string;
    debitAccountId: string;
    creditAccountId: string;
    evidence: ReturnType<typeof evidence>;
    reason: string;
    restoredSlices: readonly Slice[];
    createdOriginId: string | null;
  }>[] = [];
  const returns = new Map<
    string,
    {
      eventId: string;
      ownerId: string;
      flow: string | null;
      slices: readonly Slice[];
      origins: Map<string, { original: bigint; available: Range[] }>;
    }
  >();
  const reversals: Readonly<{
    id: string;
    eventId: string;
    originalSettlementId: string;
    originalEventId: string;
    cents: string;
    slices: readonly Slice[];
    evidence: ReturnType<typeof evidence>;
    reason: string;
  }>[] = [];
  const receipts: Readonly<{
      id: string;
      eventId: string;
      originalSettlementId: string;
      originalEventId: string;
      cents: string;
      slices: readonly Slice[];
      contributionLotId: string;
      externalEvidenceId: string;
      evidence: ReturnType<typeof evidence>;
      reason: string;
    }>[] = [],
    externalReceipts = new Set<string>();
  const events = value.events
    .map((raw) => {
      require(raw && typeof raw === 'object' && !Array.isArray(raw));
      const item = raw as Record<string, unknown>,
        kind = item.kind;
      const identified = allowIdentified && kind === 'identified_contribution',
        released = allowIdentified && kind === 'identification_reverse';
      const opening = allowOpening && kind === 'opening_obligation',
        root = identified || kind === 'contribution' || kind === 'obligation' || opening,
        correction = kind === 'to_obligation' || kind === 'to_contribution',
        reversal = allowReturnReversals && kind === 'capital_return_reversal',
        received = allowActualReturns && kind === 'capital_return_received';
      require(
        root ||
          released ||
          correction ||
          reversal ||
          received ||
          kind === 'capital_return' ||
          kind === 'reimbursement',
      );
      if (
        identified ||
        released ||
        kind === 'contribution' ||
        kind === 'capital_return' ||
        reversal ||
        received ||
        correction
      )
        require(customerUuid(value.contributionAccountId));
      if (kind === 'obligation' || opening || kind === 'reimbursement' || correction)
        require(customerUuid(value.obligationAccountId));
      require(
        exact(
          item,
          root
            ? ['id', 'eventId', 'effectiveOn', 'sequence', 'ownerId', 'kind', 'sourceId', 'cents']
            : received
              ? [
                  'id',
                  'eventId',
                  'effectiveOn',
                  'sequence',
                  'ownerId',
                  'kind',
                  'slices',
                  'originalSettlementId',
                  'resultOriginId',
                  'fundingElection',
                  'flow',
                  'externalEvidenceId',
                  'evidence',
                  'reason',
                  'confirmed',
                ]
              : reversal
                ? [
                    'id',
                    'eventId',
                    'effectiveOn',
                    'sequence',
                    'ownerId',
                    'kind',
                    'slices',
                    'originalSettlementId',
                    'correctionKind',
                    'evidence',
                    'reason',
                  ]
                : correction
                  ? [
                      'id',
                      'eventId',
                      'effectiveOn',
                      'sequence',
                      'ownerId',
                      'kind',
                      'slices',
                      'resultOriginId',
                      'evidence',
                      'reason',
                    ]
                  : [
                      'id',
                      'eventId',
                      'effectiveOn',
                      'sequence',
                      'ownerId',
                      'kind',
                      'slices',
                      ...(allowActualReturns && kind === 'capital_return' ? ['flow'] : []),
                    ],
        ),
      );
      const identity =
        (root
          ? kind
          : received
            ? 'return_received'
            : reversal
              ? 'return_reversal'
              : correction
                ? 'correction'
                : 'settlement') +
        ':' +
        String(item.id);
      require(
        customerUuid(item.id) &&
          !ids.has(identity) &&
          customerUuid(item.eventId) &&
          (!eventIds.has(item.eventId) || (opening && openingEventIds.has(item.eventId))) &&
          customerDate(item.effectiveOn) &&
          item.effectiveOn <= throughOn &&
          customerVersion(item.sequence) &&
          item.sequence !== '0' &&
          customerUuid(item.ownerId),
      );
      ids.add(identity);
      eventIds.add(item.eventId);
      if (opening) openingEventIds.add(item.eventId);
      const order = item.effectiveOn + ':' + item.sequence;
      require(!orders.has(order));
      orders.add(order);
      if (identified) require(item.sourceId === item.id);
      if (root) {
        require(customerUuid(item.sourceId) && !sourceIds.has(item.sourceId) && cents(item.cents));
        sourceIds.add(item.sourceId);
        return Object.freeze({
          id: item.id,
          eventId: item.eventId,
          effectiveOn: item.effectiveOn,
          sequence: item.sequence,
          ownerId: item.ownerId,
          kind,
          sourceId: item.sourceId,
          cents: item.cents,
          slices: null,
          resultOriginId: null,
          evidence: null,
          reason: null,
          originalSettlementId: null,
        });
      }
      require(Array.isArray(item.slices) && item.slices.length > 0 && item.slices.length <= 1000);
      const slices = item.slices.map((slice) => {
        require(
          exact(slice, ['originId', 'offsetCents', 'cents']) &&
            customerUuid(slice.originId) &&
            cents(slice.offsetCents, true) &&
            cents(slice.cents) &&
            BigInt(slice.offsetCents) + BigInt(slice.cents) <= maximum,
        );
        require(++selectedCount <= 100000);
        return Object.freeze({
          originId: slice.originId,
          offsetCents: slice.offsetCents,
          cents: slice.cents,
        });
      });
      if (correction)
        require(
          (item.resultOriginId === null || customerUuid(item.resultOriginId)) &&
            financeAccountReviewReason(item.reason),
        );
      if (reversal)
        require(
          customerUuid(item.originalSettlementId) &&
            item.correctionKind === 'erroneous_no_movement' &&
            financeAccountReviewReason(item.reason),
        );
      if (allowActualReturns && kind === 'capital_return')
        require(item.flow === 'external' || item.flow === 'noncash_designation');
      if (received) {
        require(
          customerUuid(item.originalSettlementId) &&
            customerUuid(item.resultOriginId) &&
            item.fundingElection === 'contribution' &&
            item.flow === 'external' &&
            item.confirmed === true &&
            customerUuid(item.externalEvidenceId) &&
            !externalReceipts.has(item.externalEvidenceId) &&
            financeAccountReviewReason(item.reason),
        );
        externalReceipts.add(item.externalEvidenceId);
      }
      return Object.freeze({
        id: item.id,
        eventId: item.eventId,
        effectiveOn: item.effectiveOn,
        sequence: item.sequence,
        ownerId: item.ownerId,
        kind,
        sourceId: null,
        cents: null,
        slices: Object.freeze(slices),
        resultOriginId: correction || received ? (item.resultOriginId as string | null) : null,
        evidence: correction || reversal || received ? evidence(item.evidence) : null,
        reason: correction || reversal || received ? (item.reason as string) : null,
        originalSettlementId: reversal || received ? (item.originalSettlementId as string) : null,
        flow: allowActualReturns && (kind === 'capital_return' || received) ? (item.flow as string) : null,
        externalEvidenceId: received ? (item.externalEvidenceId as string) : null,
      });
    })
    .sort(
      (a, b) =>
        a.effectiveOn.localeCompare(b.effectiveOn) || (BigInt(a.sequence) < BigInt(b.sequence) ? -1 : 1),
    );
  function create(
    map: Map<string, Origin>,
    id: string,
    ownerId: string,
    total: bigint,
    source: Origin['source'],
    links: Link[] | null = null,
  ) {
    require(!map.has(id) && total > 0n && total <= maximum);
    const origin: Origin = {
      id,
      ownerId,
      original: total,
      available: [{ from: 0n, to: total }],
      returned: 0n,
      converted: 0n,
      reimbursed: 0n,
      reclassified: 0n,
      links,
      source,
    };
    map.set(id, origin);
    return origin;
  }
  for (const event of events) {
    if (event.kind === 'identification_reverse') {
      const lot = contributions.get(event.slices![0]!.originId);
      require(lot && lot.ownerId === event.ownerId && lot.source.kind === 'identified_inflow');
      for (const slice of event.slices!) {
        require(slice.originId === lot.id);
        take(lot, range(slice));
        lot.reclassified += BigInt(slice.cents);
      }
      continue;
    }
    if (event.kind === 'identified_contribution') {
      create(
        contributions,
        event.id,
        event.ownerId,
        BigInt(event.cents!),
        Object.freeze({
          kind: 'identified_inflow',
          id: event.sourceId!,
          slices: Object.freeze([]),
        }),
      );
      continue;
    }
    if (event.kind === 'contribution' || event.kind === 'obligation' || event.kind === 'opening_obligation') {
      create(
        event.kind === 'contribution' ? contributions : obligations,
        event.id,
        event.ownerId,
        BigInt(event.cents!),
        Object.freeze({
          kind: event.kind === 'opening_obligation' ? 'approved_opening' : 'original_funding',
          id: event.sourceId!,
          slices: Object.freeze([]),
        }),
      );
      continue;
    }
    if (event.kind === 'capital_return_received') {
      const original = returns.get(event.originalSettlementId!);
      require(original && original.ownerId === event.ownerId && original.flow === 'external');
      let total = 0n;
      for (const slice of event.slices!) {
        const returned = original.origins.get(slice.originId),
          origin = contributions.get(slice.originId);
        require(returned && origin && origin.ownerId === event.ownerId);
        take(returned, range(slice));
        total += BigInt(slice.cents);
      }
      require(total > 0n && total <= maximum);
      create(
        contributions,
        event.resultOriginId!,
        event.ownerId,
        total,
        Object.freeze({ kind: 'actual_capital_return_contribution', id: event.id, slices: event.slices! }),
      );
      receipts.push(
        Object.freeze({
          id: event.id,
          eventId: event.eventId,
          originalSettlementId: event.originalSettlementId!,
          originalEventId: original.eventId,
          cents: total.toString(),
          slices: event.slices!,
          contributionLotId: event.resultOriginId!,
          externalEvidenceId: event.externalEvidenceId!,
          evidence: event.evidence!,
          reason: event.reason!,
        }),
      );
      continue;
    }
    if (event.kind === 'capital_return_reversal') {
      const original = returns.get(event.originalSettlementId!);
      require(original && original.ownerId === event.ownerId);
      let total = 0n;
      for (const slice of event.slices!) {
        const returned = original.origins.get(slice.originId),
          origin = contributions.get(slice.originId),
          selected = range(slice),
          amount = BigInt(slice.cents);
        require(returned && origin && origin.ownerId === event.ownerId && origin.returned >= amount);
        take(returned, selected);
        restore(origin, selected);
        origin.returned -= amount;
        total += amount;
      }
      require(total > 0n && total <= maximum);
      reversals.push(
        Object.freeze({
          id: event.id,
          eventId: event.eventId,
          originalSettlementId: event.originalSettlementId!,
          originalEventId: original.eventId,
          cents: total.toString(),
          slices: event.slices!,
          evidence: event.evidence!,
          reason: event.reason!,
        }),
      );
      continue;
    }
    const isCapital = event.kind === 'capital_return' || event.kind === 'to_obligation',
      map = isCapital ? contributions : obligations,
      total = event.slices!.reduce((sum, slice) => sum + BigInt(slice.cents), 0n);
    require(total > 0n && total <= maximum);
    const links: Link[] = [],
      restored: Slice[] = [],
      direct: Slice[] = [],
      returnedOrigins = new Map<string, { original: bigint; available: Range[] }>();
    let cursor = 0n,
      directCents = 0n;
    for (const slice of event.slices!) {
      const origin = map.get(slice.originId),
        selected = range(slice),
        amount = BigInt(slice.cents);
      require(origin && origin.ownerId === event.ownerId);
      take(origin, selected);
      if (event.kind === 'capital_return') {
        origin.returned += amount;
        const returned = returnedOrigins.get(origin.id) ?? { original: origin.original, available: [] };
        restore(returned, selected);
        returnedOrigins.set(origin.id, returned);
      } else if (event.kind === 'reimbursement') origin.reimbursed += amount;
      else if (event.kind === 'to_obligation') {
        origin.converted += amount;
        links.push({
          from: cursor,
          to: cursor + amount,
          contributionId: origin.id,
          contributionOffset: selected.from,
        });
        cursor += amount;
      } else {
        origin.reclassified += amount;
        if (origin.links === null) {
          direct.push(slice);
          directCents += amount;
        } else {
          let covered = 0n;
          for (const link of origin.links) {
            const start = selected.from > link.from ? selected.from : link.from,
              end = selected.to < link.to ? selected.to : link.to;
            if (start >= end) continue;
            const contribution = contributions.get(link.contributionId),
              from = link.contributionOffset + start - link.from,
              count = end - start;
            require(
              contribution && contribution.ownerId === event.ownerId && contribution.converted >= count,
            );
            restore(contribution, { from, to: from + count });
            contribution.converted -= count;
            covered += count;
            restored.push(
              Object.freeze({
                originId: contribution.id,
                offsetCents: from.toString(),
                cents: count.toString(),
              }),
            );
          }
          require(covered === amount);
        }
      }
    }
    if (event.kind === 'capital_return')
      returns.set(event.id, {
        eventId: event.eventId,
        ownerId: event.ownerId,
        flow: 'flow' in event ? event.flow : null,
        slices: event.slices!,
        origins: returnedOrigins,
      });
    let createdOriginId: string | null = null;
    if (event.kind === 'to_obligation') {
      require(event.resultOriginId !== null);
      createdOriginId = event.resultOriginId;
      create(
        obligations,
        createdOriginId,
        event.ownerId,
        total,
        Object.freeze({ kind: 'contribution_conversion', id: event.id, slices: event.slices! }),
        links,
      );
    }
    if (event.kind === 'to_contribution') {
      require((directCents === 0n) === (event.resultOriginId === null));
      if (directCents > 0n) {
        createdOriginId = event.resultOriginId!;
        create(
          contributions,
          createdOriginId,
          event.ownerId,
          directCents,
          Object.freeze({ kind: 'obligation_reclassification', id: event.id, slices: Object.freeze(direct) }),
        );
      }
    }
    if (event.kind === 'to_obligation' || event.kind === 'to_contribution') {
      require(customerUuid(value.contributionAccountId) && customerUuid(value.obligationAccountId));
      corrections.push(
        Object.freeze({
          eventId: event.eventId,
          kind: event.kind,
          cents: total.toString(),
          debitAccountId:
            event.kind === 'to_obligation' ? value.contributionAccountId : value.obligationAccountId,
          creditAccountId:
            event.kind === 'to_obligation' ? value.obligationAccountId : value.contributionAccountId,
          evidence: event.evidence!,
          reason: event.reason!,
          restoredSlices: Object.freeze(restored),
          createdOriginId,
        }),
      );
    }
  }
  for (const origin of contributions.values())
    require(available(origin) + origin.returned + origin.converted + origin.reclassified === origin.original);
  for (const origin of obligations.values())
    require(available(origin) + origin.reimbursed + origin.reclassified === origin.original);
  return Object.freeze({
    profile: allowActualReturns
      ? ('crest.supplied-owner-actual-capital-return-capacity.v1' as const)
      : allowOpening
        ? ('crest.supplied-opening-owner-funding-capacity.v1' as const)
        : allowReturnReversals
          ? ('crest.supplied-owner-funding-return-reversal-capacity.v1' as const)
          : ('crest.supplied-owner-funding-capacity.v1' as const),
    ...(allowReturnReversals
      ? {
          capitalReturnReversals: Object.freeze(reversals),
          capitalReturns: Object.freeze(
            [...returns].map(([id, r]) =>
              Object.freeze({
                id,
                eventId: r.eventId,
                ownerId: r.ownerId,
                slices: r.slices,
                remainingReversibleCents: [...r.origins.values()]
                  .reduce(
                    (sum, origin) => sum + origin.available.reduce((n, part) => n + part.to - part.from, 0n),
                    0n,
                  )
                  .toString(),
              }),
            ),
          ),
          custodyRestorationVerified: false as const,
        }
      : {}),
    ...(allowActualReturns
      ? {
          capitalReturnReceipts: Object.freeze(receipts),
          actualExternalReceiptVerified: false as const,
          fundingElection: 'contribution' as const,
        }
      : {}),
    businessId: value.businessId,
    throughOn: value.throughOn,
    contributionAccountId: value.contributionAccountId,
    obligationAccountId: value.obligationAccountId,
    contributions: Object.freeze([...contributions.values()].map(project)),
    obligations: Object.freeze([...obligations.values()].map(project)),
    corrections: Object.freeze(corrections),
    availableContributionCents: [...contributions.values()]
      .reduce((sum, origin) => sum + available(origin), 0n)
      .toString(),
    unpaidObligationCents: [...obligations.values()]
      .reduce((sum, origin) => sum + available(origin), 0n)
      .toString(),
    suppliedCapacityVerified: true as const,
    sourceAuthorizationVerified: false as const,
    journalPostingVerified: false as const,
    cashAvailabilityVerified: false as const,
    completeOwnerFundingHistoryVerified: false as const,
    postingAuthorized: false as const,
  });
}
