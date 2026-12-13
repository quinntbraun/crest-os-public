import { partIdentity, type EarlierPart, type LegacyInput } from './legacy-input.ts';
import { checkOriginal, type LegacyReceipt } from './legacy-review.ts';

export function assertHistory(valid: unknown): asserts valid {
  if (!valid) throw Error('LEGACY_HISTORY_REQUIRED');
}
export const lotCreation = (kind: string) =>
  ['service_credit', 'tip_to_funds', 'fund_recovery', 'payout_failed'].includes(kind);
export const lotUse = (kind: string) =>
  ['payout', 'fund_failure', 'credit_reversal', 'tip_restoration'].includes(kind);
export type Span = { first: bigint; last: bigint };
type Interval = Span & { on: string };
export function bounds(row: { firstCent: string; lastCent: string }): Span {
  return { first: BigInt(row.firstCent), last: BigInt(row.lastCent) };
}
export function disjoint(spans: Span[]) {
  spans.sort((a, b) => (a.first === b.first ? 0 : a.first < b.first ? -1 : 1));
  for (let i = 1; i < spans.length; i++) assertHistory(spans[i - 1]!.last < spans[i]!.first);
}
export const originKey = (...fields: string[]) => JSON.stringify(fields.map((f) => f.toLowerCase()));
export class HistoricalCharges {
  private readonly lines = new Map<string, { facts: string; owner: string; spans: Span[] }>();
  readonly receipts = new Set<string>();
  readonly cases = new Set<string>();
  readonly evidence = new Set<string>();
  readonly invoices = new Set<string>();
  add(input: LegacyInput) {
    const ref = input.caseReference.toLowerCase();
    assertHistory(!this.cases.has(ref));
    this.cases.add(ref);
    if (input.kind !== 'register') return;
    const { source, receipt, customerId, parts } = input.detail;
    const key = originKey(source, receipt);
    assertHistory(!this.receipts.has(key));
    this.receipts.add(key);
    this.evidence.add(input.evidence.sha256);
    for (const p of parts) this.line(source, customerId, p);
  }
  private line(source: string, owner: string, p: EarlierPart) {
    this.invoices.add(originKey(owner, p.invoice));
    const id = originKey(source, p.invoice, p.line);
    const facts = partIdentity(p);
    const line = this.lines.get(id) ?? { owner, facts, spans: [] };
    assertHistory(line.owner === owner && line.facts === facts);
    line.spans.push(bounds(p));
    this.lines.set(id, line);
  }
  finish() {
    for (const line of this.lines.values()) disjoint(line.spans);
  }
}

// Reconstruct two separate balances. The original charge can become
// refundable again only on an explicit reversal. Using or returning the
// resulting funds consumes a different, individually identified lot.
export function verifySettlementRanges(records: ReadonlyMap<string, LegacyReceipt>) {
  const roots = new Map<string, Interval[]>(),
    children = new Map<string, Span[]>();
  const history = [...records.values()].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  let last = '';
  for (const d of history) {
    assertHistory(d.recordedAt > last);
    last = d.recordedAt;
    const x = d.review;
    if (x.rootId === null) {
      assertHistory(d.input.kind === 'register');
      const parts = d.input.detail.parts;
      for (const [i, slot] of x.schedule.entries())
        if (parts[i]!.status === 'settled') {
          roots.set(d.id + '/' + (i + 1), [{ ...bounds(slot), on: x.cutoverOn }]);
        }
      continue;
    }
    const root = records.get(x.rootId),
      target = x.targetId ? records.get(x.targetId) : undefined;
    assertHistory(root && (!x.targetId || target));
    checkOriginal(root, d, target);
    const span = bounds(x);
    if (target) {
      const uses = children.get(target.id) ?? [];
      uses.push(span);
      children.set(target.id, uses);
      for (const l of x.lines) {
        if (l.purpose === 'legacy_money' || l.purpose === 'legacy_fee') continue;
        const prior = target.review.lines.find((p) => p.purpose === l.purpose);
        if (prior) assertHistory(l.accountId === prior.accountId && l.mappingId === prior.mappingId);
      }
      if (!['credit_reversal', 'tip_restoration', 'charge_recovery', 'tip_recovery'].includes(d.input.kind))
        continue;
    }
    const available = roots.get(x.rootId + '/' + x.part);
    assertHistory(available);
    if (target) {
      const at = available.findIndex((s) => s.first > span.last),
        i = at < 0 ? available.length : at;
      assertHistory(!i || available[i - 1]!.last < span.first);
      available.splice(i, 0, { ...span, on: d.input.effectiveOn });
    } else {
      // A contiguous slice may cross adjacent releases. No holes or future
      // effective dates can be used, even if the eventual total is sufficient.
      let next = span.first;
      while (next <= span.last) {
        const gap = available[0];
        assertHistory(gap && gap.first === next && gap.on <= d.input.effectiveOn);
        if (span.last < gap.last) {
          gap.first = span.last + 1n;
          break;
        }
        next = gap.last + 1n;
        available.shift();
      }
    }
  }
  for (const spans of children.values()) disjoint(spans);
}
