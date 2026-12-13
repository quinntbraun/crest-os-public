import { customerUuid as uuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { isFinanceCents as cents } from './finance-inclusive-charge.ts';
import {
  bookDay as day,
  bookDocument,
  bookPositive as positive,
  shortText as text,
  type BookDocument,
} from './reviewed-book-input.ts';
import { postgresJsonb } from './postgres-jsonb.ts';

// Only transactions affecting the current books move money or create a
// journal. The original documents are kept in their own date range.
export const legacyActions = {
  register: 'Record an earlier payment',
  service_credit: 'Credit a paid service',
  charge_failure: 'Reopen a dishonored charge',
  tip_return: 'Return a tip',
  tip_failure: 'Record a failed tip payment',
  tip_to_funds: 'Correct a tip to customer funds',
  payout: 'Pay the customer',
  fund_failure: 'Record a failed deposit against funds',
  payout_failed: 'Record a returned payout',
  charge_recovery: 'Apply recovered money to the charge',
  fund_recovery: 'Restore money owed to the customer',
  tip_recovery: 'Restore a verified tip',
  credit_reversal: 'Reverse an unused service credit',
  tip_restoration: 'Undo a tip reclassification',
} as const;
export type LegacyKind = keyof typeof legacyActions;
export type LegacyAction = Exclude<LegacyKind, 'register'>;
export const legacyKind = (v: unknown): v is LegacyKind =>
  typeof v === 'string' && Object.hasOwn(legacyActions, v);
export const dependencies: Record<LegacyAction, readonly LegacyKind[]> = {
  service_credit: ['register'],
  charge_failure: ['register'],
  tip_return: ['register'],
  tip_failure: ['register'],
  tip_to_funds: ['register'],
  payout: ['service_credit', 'tip_to_funds', 'payout_failed', 'fund_recovery'],
  fund_failure: ['service_credit', 'tip_to_funds', 'fund_recovery'],
  payout_failed: ['tip_return', 'payout'],
  charge_recovery: ['charge_failure'],
  fund_recovery: ['charge_failure', 'tip_failure', 'fund_failure'],
  tip_recovery: ['tip_failure'],
  credit_reversal: ['service_credit'],
  tip_restoration: ['tip_to_funds'],
};
export const movementDirection = (k: LegacyKind): 'in' | 'out' | null => {
  switch (k) {
    case 'payout_failed':
    case 'charge_recovery':
    case 'fund_recovery':
    case 'tip_recovery':
      return 'in';
    case 'charge_failure':
    case 'payout':
    case 'fund_failure':
    case 'tip_return':
    case 'tip_failure':
      return 'out';
    default:
      return null;
  }
};
export type EarlierPart = Readonly<{
  invoice: string;
  line: string;
  kind: 'service' | 'tip';
  description: string;
  chargedOn: string;
  dueOn: string | null;
  netCents: string;
  taxCents: string;
  discountCents: string;
  taxBasis: 'nontaxable' | 'exempt' | 'inclusive';
  jurisdiction: string;
  firstCent: string;
  lastCent: string;
  status: 'settled' | 'credited' | 'refunded' | 'failed';
  closedOn: string | null;
  history: string | null;
}>;
type Original = Readonly<{
  customerId: string;
  cutoverId: string;
  source: string;
  receipt: string;
  parts: readonly EarlierPart[];
  bridgeVerified: true;
}>;
type Change = Readonly<{
  rootId: string;
  part: string;
  targetId: string | null;
  enforceable: boolean;
  originalTaxVerified: true;
}>;
export type LegacyMoney = Readonly<{
  channelId: string;
  idNamespace: string;
  externalId: string;
  rawReference: string;
  confirmed: true;
}>;
type FeeIdentity = Readonly<{ namespace: string; id: string; evidence: BookDocument }>;
export type LegacyInput = Readonly<
  {
    effectiveOn: string;
    cents: string;
    caseReference: string;
    evidence: BookDocument;
    approval: BookDocument;
    reason: string;
    money: LegacyMoney | null;
    feeCents: string;
    feeIdentity: FeeIdentity | null;
    confirmed: true;
  } & ({ kind: 'register'; detail: Original } | { kind: LegacyAction; detail: Change })
>;
export type Registration = Extract<LegacyInput, { kind: 'register' }>;

export function requireLegacy(condition: unknown): asserts condition {
  if (!condition) throw Error('LEGACY_INPUT_REQUIRED');
}
const namespace = (x: unknown) => typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/.test(x);
export const partNumber = (v: unknown): v is string =>
  typeof v === 'string' && /^[1-9][0-9]{0,2}$/.test(v) && Number(v) <= 200;
export function partWidth(p: { lastCent: string; firstCent: string }) {
  return BigInt(p.lastCent) - BigInt(p.firstCent) + 1n;
}
export function parseEarlierPart(x: unknown, received: string): EarlierPart {
  requireLegacy(
    exact(x, [
      'invoice',
      'line',
      'kind',
      'description',
      'chargedOn',
      'dueOn',
      'netCents',
      'taxCents',
      'discountCents',
      'taxBasis',
      'jurisdiction',
      'firstCent',
      'lastCent',
      'status',
      'closedOn',
      'history',
    ]) &&
      text(x.invoice) &&
      text(x.line, 120) &&
      (x.kind === 'service' || x.kind === 'tip') &&
      text(x.description, 500) &&
      day(x.chargedOn) &&
      (x.dueOn === null || (x.kind === 'service' && day(x.dueOn))) &&
      positive(x.netCents) &&
      cents(x.taxCents) &&
      cents(x.discountCents) &&
      (x.kind === 'service' || x.discountCents === '0') &&
      ((x.taxCents === '0' && (x.taxBasis === 'nontaxable' || x.taxBasis === 'exempt')) ||
        x.taxBasis === 'inclusive') &&
      text(x.jurisdiction, 120) &&
      positive(x.firstCent) &&
      positive(x.lastCent) &&
      BigInt(x.firstCent) <= BigInt(x.lastCent) &&
      (x.status === 'settled'
        ? x.closedOn === null && x.history === null
        : (x.status === 'credited' || x.status === 'refunded' || x.status === 'failed') &&
          day(x.closedOn) &&
          x.closedOn >= received &&
          text(x.history, 500)),
  );
  const inclusive = BigInt(x.taxCents) + BigInt(x.netCents);
  requireLegacy(
    cents(inclusive.toString()) &&
      cents(String(BigInt(x.netCents) + BigInt(x.discountCents))) &&
      BigInt(x.lastCent) <= inclusive,
  );
  return x as EarlierPart;
}
export function partIdentity(p: EarlierPart) {
  const {
    invoice,
    line,
    kind,
    description,
    chargedOn,
    dueOn,
    netCents,
    taxCents,
    discountCents,
    taxBasis,
    jurisdiction,
  } = p;
  return postgresJsonb({
    invoice,
    line,
    kind,
    description,
    chargedOn,
    dueOn,
    netCents,
    taxCents,
    discountCents,
    taxBasis,
    jurisdiction,
  });
}
export function verifyParts(parts: readonly EarlierPart[], total: string, cutover?: string) {
  let available = 0n,
    receipt = 0n;
  const lines = new Map<string, EarlierPart[]>();
  for (const p of parts) {
    requireLegacy(!cutover || (p.chargedOn < cutover && (p.closedOn === null || p.closedOn < cutover)));
    const k = JSON.stringify([p.invoice, p.line]).toLowerCase();
    const seen = lines.get(k) ?? [];
    if (seen.length) requireLegacy(partIdentity(seen[0]!) === partIdentity(p));
    seen.push(p);
    lines.set(k, seen);
    const width = partWidth(p);
    receipt += width;
    if (p.status === 'settled') available += width;
  }
  for (const siblings of lines.values()) {
    siblings.sort((a, b) => (BigInt(a.firstCent) < BigInt(b.firstCent) ? -1 : 1));
    for (let i = 1; i < siblings.length; i++)
      requireLegacy(BigInt(siblings[i - 1]!.lastCent) < BigInt(siblings[i]!.firstCent));
  }
  requireLegacy(available > 0n && receipt.toString() === total);
  return available.toString();
}
export function allowsOrigin(k: LegacyAction, p: EarlierPart, target: LegacyKind) {
  if (!dependencies[k].includes(target) || p.status !== 'settled') return false;
  if (target !== 'register') return true;
  return (
    (k.startsWith('tip_') ? 'tip' : 'service') === p.kind && (k !== 'charge_failure' || p.dueOn !== null)
  );
}
export function checkOrigin(k: LegacyAction, p: EarlierPart, target: LegacyKind) {
  requireLegacy(allowsOrigin(k, p, target));
}
export function parseLegacyInput(x: unknown): LegacyInput {
  requireLegacy(
    exact(x, [
      'kind',
      'cents',
      'effectiveOn',
      'caseReference',
      'evidence',
      'approval',
      'confirmed',
      'reason',
      'money',
      'feeCents',
      'feeIdentity',
      'detail',
    ]) &&
      legacyKind(x.kind) &&
      positive(x.cents) &&
      day(x.effectiveOn) &&
      text(x.caseReference) &&
      bookDocument(x.evidence) &&
      bookDocument(x.approval) &&
      x.confirmed === true &&
      text(x.reason, 1000) &&
      cents(x.feeCents) &&
      BigInt(x.feeCents) < BigInt(x.cents),
  );
  const movement = movementDirection(x.kind),
    money = x.money,
    fee = x.feeIdentity;
  requireLegacy(
    movement
      ? exact(money, ['channelId', 'idNamespace', 'externalId', 'rawReference', 'confirmed']) &&
          uuid(money.channelId) &&
          namespace(money.idNamespace) &&
          text(money.externalId) &&
          text(money.rawReference, 1000) &&
          money.confirmed === true
      : money === null,
  );
  requireLegacy(
    x.feeCents === '0'
      ? fee === null
      : movement === 'in' &&
          exact(fee, ['namespace', 'id', 'evidence']) &&
          namespace(fee.namespace) &&
          text(fee.id) &&
          bookDocument(fee.evidence),
  );
  const d = x.detail;
  if (x.kind === 'register') {
    requireLegacy(
      exact(d, ['customerId', 'cutoverId', 'source', 'receipt', 'parts', 'bridgeVerified']) &&
        uuid(d.customerId) &&
        uuid(d.cutoverId) &&
        text(d.source, 120) &&
        text(d.receipt) &&
        d.bridgeVerified === true &&
        Array.isArray(d.parts) &&
        d.parts.length > 0 &&
        d.parts.length <= 200,
    );
    const received = x.effectiveOn;
    verifyParts(
      d.parts.map((p) => parseEarlierPart(p, received)),
      x.cents,
    );
  } else {
    requireLegacy(
      exact(d, ['rootId', 'part', 'targetId', 'enforceable', 'originalTaxVerified']) &&
        uuid(d.rootId) &&
        partNumber(d.part) &&
        d.originalTaxVerified === true &&
        d.enforceable === (x.kind === 'charge_failure') &&
        (dependencies[x.kind].includes('register')
          ? d.targetId === null
          : uuid(d.targetId) && d.targetId !== d.rootId),
    );
  }
  requireLegacy(new TextEncoder().encode(postgresJsonb(x)).length <= 60000);
  return x as LegacyInput;
}
