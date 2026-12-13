import {
  allowsOrigin,
  dependencies,
  movementDirection,
  parseEarlierPart,
  parseLegacyInput,
  verifyParts,
  type EarlierPart,
  type LegacyAction,
  type LegacyInput,
} from '../../../../bookkeeping/legacy-input';
import type { LegacyEntry, PartCapacity } from '../../../../bookkeeping/legacy-read';
import type { LegacyReview } from '../../../../bookkeeping/legacy-review';
import { value, readEvidence } from '../opening-worksheet-fields';
import { toCents } from '../books/entry';

type Base = { customer: string; cutoverOn: string };
type Registration = Base & { kind: 'register'; cutoverId: string; customerId: string };
export type Adjustment = Base & {
  kind: LegacyAction;
  rootId: string;
  part: string;
  targetId: string | null;
  limitCents: string;
  earliest: string;
  source: EarlierPart;
  reference: string;
};
export type Entry = Registration | Adjustment;
export type Preview = { input: LegacyInput; review: LegacyReview };

export function options(entry: LegacyEntry, row: PartCapacity): Adjustment[] {
  const { receipt, customer } = entry,
    root = entry.original ?? receipt;
  if (root.input.kind !== 'register') return [];
  const source = root.input.detail.parts[Number(row.part) - 1];
  if (!source || row.nextCents === '0') return [];
  const origin = receipt.input.kind,
    cutoverOn = receipt.review.cutoverOn;
  const result: Adjustment[] = [];
  for (const key of Object.keys(dependencies)) {
    const kind = key as LegacyAction;
    if (!allowsOrigin(kind, source, origin)) continue;
    const cap =
      kind === 'charge_recovery'
        ? row.collectableCents
        : kind === 'fund_recovery'
          ? row.alreadyPaidCents
          : null;
    const limitCents = cap !== null && BigInt(cap) < BigInt(row.nextCents) ? cap : row.nextCents;
    if (limitCents === '0') continue;
    result.push({
      kind,
      source,
      customer,
      cutoverOn,
      part: row.part,
      rootId: root.id,
      reference: receipt.input.caseReference,
      targetId: origin === 'register' ? null : receipt.id,
      limitCents,
      earliest: origin === 'register' ? cutoverOn : receipt.input.effectiveOn,
    });
  }
  return result;
}
function earlierPart(data: FormData, key: string, received: string) {
  const field = (name: string) => value(data, key + '-' + name);
  const gross = BigInt(toCents(field('net'))) + BigInt(toCents(field('tax')));
  const split = field('split') === 'on';
  const offset = split ? BigInt(toCents(field('offset'))) : 0n;
  const amount = split ? BigInt(toCents(field('portion'))) : gross;
  const kind = field('kind'),
    status = field('status');
  return parseEarlierPart(
    {
      invoice: field('invoice'),
      line: field('line'),
      kind,
      description: field('description'),
      chargedOn: field('chargedOn'),
      dueOn: field('dueOn') || null,
      netCents: toCents(field('net')),
      taxCents: toCents(field('tax')),
      discountCents: kind === 'tip' ? '0' : toCents(field('discount')),
      taxBasis: field('taxBasis'),
      jurisdiction: field('jurisdiction'),
      firstCent: (offset + 1n).toString(),
      lastCent: (offset + amount).toString(),
      status,
      closedOn: field('closedOn') || null,
      history: field('history') || null,
    },
    received,
  );
}
export function formInput(entry: Entry, data: FormData): LegacyInput {
  const field = (name: string) => value(data, name);
  const yes = (name: string) => field(name) === 'on';
  const evidence = (name: string) => readEvidence(data, yes(name + '-same') ? 'schedule' : name);
  const effectiveOn = field('date'),
    cents = toCents(field('amount'));
  const common = {
    effectiveOn,
    cents,
    kind: entry.kind,
    caseReference: field('caseReference'),
    reason: field('reason'),
    evidence: evidence('schedule'),
    approval: evidence('approval'),
    confirmed: yes('verified'),
  };
  if (entry.kind === 'register') {
    if (effectiveOn >= entry.cutoverOn) throw Error('LEGACY_CUTOVER_REQUIRED');
    const keys = data.getAll('part');
    if (
      keys.length < 1 ||
      keys.length > 200 ||
      keys.some((k) => typeof k !== 'string') ||
      new Set(keys).size !== keys.length
    )
      throw Error('LEGACY_PART_REQUIRED');
    const parts = keys.map((k) => {
      try {
        return earlierPart(data, String(k), effectiveOn);
      } catch {
        throw Error('LEGACY_PART_REQUIRED');
      }
    });
    try {
      verifyParts(parts, cents, entry.cutoverOn);
    } catch {
      throw Error('LEGACY_TOTAL_REQUIRED');
    }
    return parseLegacyInput({
      ...common,
      money: null,
      feeCents: '0',
      feeIdentity: null,
      detail: {
        customerId: entry.customerId,
        cutoverId: entry.cutoverId,
        source: field('source'),
        receipt: field('receipt'),
        parts,
        bridgeVerified: yes('bridge'),
      },
    });
  }
  if (effectiveOn < entry.earliest) throw Error('LEGACY_DEPENDENCY_REQUIRED');
  if (BigInt(cents) > BigInt(entry.limitCents)) throw Error('LEGACY_RANGE_REQUIRED');
  const direction = movementDirection(entry.kind);
  const feeCents = direction === 'in' && yes('fee') ? toCents(field('feeAmount')) : '0';
  if (yes('fee') && (feeCents === '0' || BigInt(feeCents) >= BigInt(cents)))
    throw Error('LEGACY_FEE_AMOUNT');
  return parseLegacyInput({
    ...common,
    money: direction
      ? {
          channelId: field('channelId'),
          idNamespace: field('namespace'),
          externalId: field('externalId'),
          rawReference: field('reference'),
          confirmed: yes('confirmed'),
        }
      : null,
    feeCents,
    feeIdentity:
      feeCents === '0'
        ? null
        : { namespace: field('feeSource'), id: field('feeId'), evidence: evidence('feeRecord') },
    detail: {
      rootId: entry.rootId,
      part: entry.part,
      targetId: entry.targetId,
      enforceable: yes('debt'),
      originalTaxVerified: yes('taxVerified'),
    },
  });
}
