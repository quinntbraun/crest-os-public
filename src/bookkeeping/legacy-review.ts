import { customerUuid as uuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { isFinanceCents as cents } from './finance-inclusive-charge.ts';
import {
  bookDay as day,
  bookHash as hash,
  bookPositive as positive,
  shortText as text,
  bookRecord,
} from './reviewed-book-input.ts';
import { parseMappedLines, type BookLine } from './reviewed-book-read.ts';
import {
  checkOrigin,
  movementDirection,
  parseLegacyInput,
  partWidth,
  requireLegacy as check,
  verifyParts,
  type LegacyInput,
  type LegacyAction,
  type EarlierPart,
  type Registration,
} from './legacy-input.ts';
import { legacyCodes, legacyPurpose } from './legacy-journal.ts';

export type LegacyReview = Readonly<
  {
    schemaVersion: 1;
    businessId: string;
    actorId: string;
    customerId: string;
    recoveryEpoch: string;
    approvalId: string;
    businessOn: string;
    cutoverOn: string;
    cutoverId: string;
    periodId: string | null;
    generation: string | null;
    timeZone: string;
    firstCent: string;
    lastCent: string;
    rootId: string | null;
    part: string | null;
    targetId: string | null;
    caseReference: string;
    template: string | null;
    money: null | {
      accountId: string;
      versionId: string;
      label: string;
      kind: string;
      channelId: string;
      providerNamespace: string;
      signedCents: string;
    };
    lines: readonly BookLine[];
    inputSha256: string;
    sha256: string;
  } & (
    | { rootId: null; availableCents: string; schedule: readonly { firstCent: string; lastCent: string }[] }
    | {
        rootId: string;
        rootSha256: string;
        part: string;
        partitionId: string;
        targetSha256: string | null;
        component: EarlierPart['kind'];
        invoice: string;
        line: string;
        dueOn: string | null;
        taxBasis: EarlierPart['taxBasis'];
        jurisdiction: string;
        taxMappingId: string | null;
        originalFirstCent: string;
        originalLastCent: string;
        netCents: string;
        discountCents: string;
        taxCents: string;
      }
  )
>;
export type LaterReview = Extract<LegacyReview, { rootId: string }>;
export type LegacyReceipt = Readonly<{
  schemaVersion: 1;
  id: string;
  state: 'registered' | 'posted';
  businessId: string;
  actorId: string;
  operationId: string;
  recoveryEpoch: string;
  eventId: string | null;
  recordedAt: string;
  sourceSha256: string;
  input: LegacyInput;
  review: LegacyReview;
}>;
const common = [
  'schemaVersion',
  'businessId',
  'actorId',
  'recoveryEpoch',
  'customerId',
  'caseReference',
  'rootId',
  'part',
  'targetId',
  'businessOn',
  'cutoverOn',
  'cutoverId',
  'approvalId',
  'periodId',
  'generation',
  'timeZone',
  'template',
  'firstCent',
  'lastCent',
  'money',
  'lines',
  'inputSha256',
  'sha256',
];
const later = [
  'line',
  'invoice',
  'dueOn',
  'netCents',
  'discountCents',
  'taxCents',
  'jurisdiction',
  'component',
  'taxBasis',
  'taxMappingId',
  'partitionId',
  'rootSha256',
  'targetSha256',
  'originalFirstCent',
  'originalLastCent',
];
const template: Record<LegacyAction, readonly string[]> = {
  service_credit: ['P07'],
  credit_reversal: ['P07'],
  tip_return: ['P10'],
  tip_to_funds: ['P10'],
  tip_restoration: ['P10'],
  payout: ['P08', 'P10'],
  payout_failed: ['P08', 'P10'],
  charge_failure: ['P11'],
  charge_recovery: ['P11'],
  tip_failure: ['P11'],
  tip_recovery: ['P11'],
  fund_failure: ['P11'],
  fund_recovery: ['P11'],
};
function verifyAmounts(input: Exclude<LegacyInput, Registration>, review: LaterReview) {
  const { kind: k } = input;
  const n = BigInt(input.cents),
    fee = BigInt(input.feeCents),
    net = BigInt(review.netCents),
    tax = BigInt(review.taxCents),
    discount = BigInt(review.discountCents);
  const direction = movementDirection(k);
  const money = direction === 'in' ? n - fee : direction === 'out' ? -n : 0n;
  const sign = ['credit_reversal', 'tip_recovery', 'tip_restoration'].includes(k) ? -1n : 1n;
  const want = new Map<string, bigint>();
  const expect = (purpose: string, value: bigint) => {
    if (value !== 0n) want.set(purpose, value);
  };
  switch (k) {
    case 'service_credit':
    case 'credit_reversal':
      expect('legacy_returns', sign * (net + discount));
      expect('legacy_discount', -sign * discount);
      expect('legacy_tax', sign * tax);
      break;
    case 'tip_failure':
    case 'tip_return':
    case 'tip_recovery':
    case 'tip_restoration':
    case 'tip_to_funds':
      expect('legacy_tips', sign * net);
      expect('legacy_tax', sign * tax);
      break;
    case 'charge_failure':
      expect('legacy_ar', n);
      break;
    case 'charge_recovery':
      expect('legacy_ar', -n);
      break;
  }
  if (['service_credit', 'tip_to_funds', 'payout_failed', 'fund_recovery'].includes(k))
    expect('legacy_funds', -n);
  if (['payout', 'fund_failure', 'credit_reversal', 'tip_restoration'].includes(k)) expect('legacy_funds', n);
  expect('legacy_fee', fee);
  expect('legacy_money', money);
  check((review.taxMappingId !== null) === want.has('legacy_tax'));
  if (input.money) {
    const m = review.money;
    check(
      exact(m, [
        'channelId',
        'kind',
        'accountId',
        'label',
        'providerNamespace',
        'versionId',
        'signedCents',
      ]) &&
        m.channelId === input.money.channelId &&
        uuid(m.accountId) &&
        uuid(m.versionId) &&
        text(m.label, 1000) &&
        text(m.kind, 80) &&
        text(m.providerNamespace, 64) &&
        m.signedCents === String(money) &&
        (m.kind !== 'cash' || fee === 0n),
    );
  } else check(review.money === null);
  for (const l of parseMappedLines(review.lines, review.template!, legacyPurpose)) {
    check(want.get(l.purpose) === BigInt(l.debitCents) - BigInt(l.creditCents));
    check(
      l.purpose === 'legacy_money'
        ? l.accountId === review.money?.accountId
        : legacyCodes[l.purpose] === l.code,
    );
    check((l.mappingId === null) === (l.purpose === 'legacy_tax' || l.purpose === 'legacy_money'));
    want.delete(l.purpose);
  }
  check(want.size === 0);
}
export function parseLegacyReview(
  x: unknown,
  input: LegacyInput,
  business: string,
  epoch: string,
  actor?: string,
): LegacyReview {
  const register = input.kind === 'register';
  check(
    exact(x, [...common, ...(register ? ['availableCents', 'schedule'] : later)]) &&
      x.schemaVersion === 1 &&
      uuid(x.businessId) &&
      x.businessId === business &&
      uuid(x.recoveryEpoch) &&
      x.recoveryEpoch === epoch &&
      uuid(x.actorId) &&
      (!actor || x.actorId === actor) &&
      uuid(x.customerId) &&
      uuid(x.cutoverId) &&
      uuid(x.approvalId) &&
      text(x.caseReference) &&
      day(x.businessOn) &&
      day(x.cutoverOn) &&
      x.cutoverOn <= x.businessOn &&
      text(x.timeZone) &&
      positive(x.firstCent) &&
      positive(x.lastCent) &&
      BigInt(x.lastCent) - BigInt(x.firstCent) + 1n === BigInt(input.cents) &&
      hash(x.sha256) &&
      hash(x.inputSha256),
  );
  if (register) {
    const d = input.detail;
    check(
      x.rootId === null &&
        x.part === null &&
        x.targetId === null &&
        x.periodId === null &&
        x.generation === null &&
        x.template === null &&
        x.money === null &&
        Array.isArray(x.lines) &&
        !x.lines.length &&
        x.customerId === d.customerId &&
        x.cutoverId === d.cutoverId &&
        x.caseReference === input.caseReference &&
        x.firstCent === '1' &&
        x.lastCent === input.cents &&
        input.effectiveOn < x.cutoverOn &&
        verifyParts(d.parts, input.cents, x.cutoverOn) === x.availableCents &&
        Array.isArray(x.schedule) &&
        x.schedule.length === d.parts.length,
    );
    let total = 0n;
    for (const [i, part] of d.parts.entries()) {
      const span: unknown = x.schedule[i];
      const start = total + 1n;
      total += partWidth(part);
      check(
        exact(span, ['firstCent', 'lastCent']) &&
          span.firstCent === String(start) &&
          span.lastCent === String(total),
      );
    }
  } else {
    const d = input.detail;
    check(
      x.rootId === d.rootId &&
        hash(x.rootSha256) &&
        x.part === d.part &&
        uuid(x.partitionId) &&
        x.targetId === d.targetId &&
        (d.targetId === null ? x.targetSha256 === null : hash(x.targetSha256)) &&
        uuid(x.periodId) &&
        cents(x.generation) &&
        input.effectiveOn >= x.cutoverOn &&
        input.effectiveOn <= x.businessOn &&
        typeof x.template === 'string' &&
        template[input.kind].includes(x.template) &&
        text(x.invoice) &&
        text(x.line, 120) &&
        (x.dueOn === null ? input.kind !== 'charge_failure' : day(x.dueOn)) &&
        (x.component === 'service' || x.component === 'tip') &&
        text(x.jurisdiction, 120) &&
        (x.taxBasis === 'inclusive' || x.taxBasis === 'exempt' || x.taxBasis === 'nontaxable') &&
        (x.taxMappingId === null || uuid(x.taxMappingId)) &&
        cents(x.netCents) &&
        cents(x.taxCents) &&
        cents(x.discountCents) &&
        BigInt(x.netCents) + BigInt(x.taxCents) === BigInt(input.cents) &&
        positive(x.originalFirstCent) &&
        positive(x.originalLastCent) &&
        BigInt(x.originalLastCent) - BigInt(x.originalFirstCent) + 1n === BigInt(input.cents),
    );
    if (d.targetId === null) check((input.kind.startsWith('tip_') ? 'tip' : 'service') === x.component);
    verifyAmounts(input, x as LaterReview);
  }
  return x as LegacyReview;
}
// Prefix differences allocate each original cent once across partial changes.
export function portion(total: bigint, width: bigint, start: bigint, end: bigint) {
  const prefix = (position: bigint) => (2n * total * position + width) / (2n * width);
  return prefix(end) - prefix(start - 1n);
}
export function checkOriginal(source: LegacyReceipt, current: LegacyReceipt, target?: LegacyReceipt) {
  const root = source.input,
    r = source.review,
    x = current.review,
    d = current.input;
  check(
    root.kind === 'register' &&
      r.rootId === null &&
      d.kind !== 'register' &&
      x.rootId === source.id &&
      x.rootId !== null &&
      source.businessId === current.businessId &&
      source.recordedAt < current.recordedAt &&
      source.sourceSha256 === x.rootSha256 &&
      r.customerId === x.customerId &&
      r.cutoverId === x.cutoverId &&
      r.approvalId === x.approvalId &&
      r.timeZone === x.timeZone &&
      r.cutoverOn === x.cutoverOn &&
      root.caseReference === x.caseReference,
  );
  const index = Number(x.part) - 1,
    p = root.detail.parts[index],
    slot = r.schedule[index];
  check(
    p &&
      slot &&
      p.kind === x.component &&
      p.invoice === x.invoice &&
      p.line === x.line &&
      p.taxBasis === x.taxBasis &&
      p.dueOn === x.dueOn &&
      p.status === 'settled' &&
      p.jurisdiction === x.jurisdiction &&
      BigInt(slot.firstCent) <= BigInt(x.firstCent) &&
      BigInt(slot.lastCent) >= BigInt(x.lastCent),
  );
  const first = BigInt(p.firstCent) + BigInt(x.firstCent) - BigInt(slot.firstCent),
    last = first + BigInt(d.cents) - 1n;
  const width = BigInt(p.netCents) + BigInt(p.taxCents);
  check(
    String(first) === x.originalFirstCent &&
      String(last) === x.originalLastCent &&
      String(portion(BigInt(p.netCents), width, first, last)) === x.netCents &&
      String(portion(BigInt(p.discountCents), width, first, last)) === x.discountCents,
  );
  if (!x.targetId || target) {
    checkOrigin(d.kind, p, target?.input.kind ?? 'register');
    if (target)
      check(
        x.targetId === target.id &&
          x.targetSha256 === target.sourceSha256 &&
          target.review.rootId === x.rootId &&
          target.review.part === x.part &&
          target.input.effectiveOn <= current.input.effectiveOn &&
          target.recordedAt < current.recordedAt &&
          BigInt(x.firstCent) >= BigInt(target.review.firstCent) &&
          BigInt(x.lastCent) <= BigInt(target.review.lastCent),
      );
  }
}
export function parseLegacyReceipt(value: unknown, business: string): LegacyReceipt {
  check(
    exact(value, [
      'schemaVersion',
      'id',
      'state',
      'businessId',
      'actorId',
      'operationId',
      'recoveryEpoch',
      'eventId',
      'recordedAt',
      'sourceSha256',
      'input',
      'review',
    ]) &&
      value.schemaVersion === 1 &&
      uuid(value.id) &&
      value.businessId === business &&
      uuid(value.actorId) &&
      uuid(value.operationId) &&
      value.operationId !== value.id &&
      uuid(value.recoveryEpoch) &&
      hash(value.sourceSha256) &&
      typeof value.recordedAt === 'string' &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(value.recordedAt) &&
      Number.isFinite(Date.parse(value.recordedAt)) &&
      bookRecord(value.review),
  );
  const input = parseLegacyInput(value.input);
  parseLegacyReview(value.review, input, business, value.recoveryEpoch, value.actorId);
  check(
    input.kind === 'register'
      ? value.state === 'registered' && value.eventId === null
      : value.state === 'posted' && value.eventId === value.id,
  );
  return value as LegacyReceipt;
}
