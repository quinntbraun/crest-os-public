import { randomUUID, createHash } from 'node:crypto';
import { describe, it, expect, vi } from 'vitest';
import {
  parseLegacyInput,
  parseEarlierPart,
  verifyParts,
  allowsOrigin,
  checkOrigin,
  dependencies,
  type EarlierPart,
  type LegacyAction,
  type Registration,
} from '../../src/bookkeeping/legacy-input';
import {
  parseLegacyEntry,
  parseLegacyOutcome,
  parseLegacyPage,
  parseLegacyQuery,
} from '../../src/bookkeeping/legacy-read';
import { parseLegacyReview } from '../../src/bookkeeping/legacy-review';
import { postgresJsonb } from '../../src/bookkeeping/postgres-jsonb';
import { verifyLegacyReceipt, legacySource, dispatchLegacy } from '../../src/bookkeeping/legacy-command';
import {
  earlierPaymentPending,
  earlierPendingKey,
  bookPending,
} from '../../src/client/reviewed-book-pending';
import { financePendingInventory } from '../../src/client/finance-pending-inventory';
import { formInput, options, type Entry } from '../../src/app/settings/accounts/earlier-payments/entry';
import { createEarlierPaymentsApi, EarlierPaymentRefusal } from '../../src/client/earlier-payments-api';
import type { FinanceAccountContext } from '../../src/client/finance-accounts';

vi.mock('server-only', () => ({}));
const digest = (data: unknown) => createHash('sha256').update(postgresJsonb(data)).digest('hex');
const businessId = randomUUID(),
  actorId = randomUUID(),
  customerId = randomUUID(),
  cutoverId = randomUUID(),
  recoveryEpoch = randomUUID();
const cutoverOn = '2026-06-01',
  businessOn = '2026-06-13',
  effectiveOn = '2026-05-12';
const evidence = { reference: 'Synthetic ledger', sha256: 'a'.repeat(64) };
const p: EarlierPart = {
  kind: 'service',
  invoice: 'A12',
  line: 'A',
  description: 'Synthetic service',
  chargedOn: effectiveOn,
  dueOn: effectiveOn,
  netCents: '9000',
  taxCents: '630',
  discountCents: '200',
  taxBasis: 'inclusive',
  jurisdiction: 'Example',
  firstCent: '1',
  lastCent: '9630',
  status: 'settled',
  closedOn: null,
  history: null,
};
const input: Registration = {
  kind: 'register',
  effectiveOn,
  cents: '9630',
  caseReference: 'Case 1',
  reason: 'Supported by original records',
  evidence,
  approval: evidence,
  confirmed: true,
  detail: {
    customerId,
    cutoverId,
    receipt: 'S59',
    source: 'Earlier ledger',
    bridgeVerified: true,
    parts: [p],
  },
  money: null,
  feeCents: '0',
  feeIdentity: null,
};
const attempt = { businessId, operationId: randomUUID(), id: randomUUID(), recoveryEpoch };
const fields = {
  schemaVersion: 1,
  businessId,
  actorId,
  customerId,
  recoveryEpoch,
  approvalId: randomUUID(),
  businessOn,
  cutoverOn,
  cutoverId,
  periodId: null,
  generation: null,
  timeZone: 'America/Indiana/Indianapolis',
  firstCent: '1',
  lastCent: input.cents,
  rootId: null,
  part: null,
  targetId: null,
  caseReference: input.caseReference,
  template: null,
  money: null,
  lines: [],
  inputSha256: digest(input),
  availableCents: input.cents,
  schedule: [{ firstCent: '1', lastCent: '9630' }],
};
const review = parseLegacyReview(
  { ...fields, sha256: digest(fields) },
  input,
  businessId,
  recoveryEpoch,
  actorId,
);
const record = {
  schemaVersion: 1 as const,
  ...attempt,
  state: 'registered' as const,
  actorId,
  eventId: null,
  recordedAt: '2026-06-13T13:15:43.120000Z',
  sourceSha256: '0'.repeat(64),
  input,
  review,
};
const receipt = { ...record, sourceSha256: digest(legacySource(record)) };

describe('earlier payment evidence', () => {
  it('keeps exact inclusive offsets through the full signed 64-bit range', () => {
    const high = {
      ...p,
      netCents: '9223372036854775177',
      discountCents: '0',
      firstCent: '9223372036854775700',
      lastCent: '9223372036854775807',
    };
    expect(verifyParts([parseEarlierPart(high, effectiveOn)], '108', cutoverOn)).toBe('108');
    expect(() => parseEarlierPart({ ...high, lastCent: '9223372036854775808' }, effectiveOn)).toThrow();
  });
  it('counts every part of a receipt exactly once and excludes pre-opening consumption from future use', () => {
    const used = {
      ...p,
      status: 'refunded' as const,
      history: 'Prior refund',
      lastCent: '500',
      closedOn: '2026-05-16',
    };
    const rest = { ...p, firstCent: '501' };
    expect(verifyParts([rest, used], input.cents, cutoverOn)).toBe('9130');
    for (const wrong of [
      { ...rest, firstCent: '500' },
      { ...rest, netCents: '9200' },
      { ...rest, invoice: 'a12' },
      { ...rest, chargedOn: cutoverOn },
    ]) {
      expect(() => verifyParts([used, wrong], input.cents, cutoverOn)).toThrow();
    }
    expect(() => verifyParts([used], '500', cutoverOn)).toThrow();
    for (const changed of [{ closedOn: cutoverOn }, { history: '' }, { closedOn: '2026-05-11' }])
      expect(() =>
        verifyParts([rest, parseEarlierPart({ ...used, ...changed }, effectiveOn)], input.cents, cutoverOn),
      ).toThrow();
  });
  it('rejects invented fields, altered balances, contradictory tax, discounts on tips and missing approvals', () => {
    expect(parseLegacyInput(input)).toEqual(input);
    for (const changed of [
      { feeCents: 0 },
      { extra: true },
      { money: {} },
      { cents: '09630' },
      { confirmed: false },
      { effectiveOn: '2026-02-29' },
      { evidence: { ...evidence, sha256: 'bad' } },
      { detail: { ...input.detail, bridgeVerified: false } },
      { detail: { ...input.detail, parts: [] } },
    ]) {
      expect(() => parseLegacyInput({ ...input, ...changed })).toThrow();
    }
    for (const part of [
      { ...p, taxBasis: 'exempt' },
      { ...p, kind: 'tip', dueOn: null },
      { ...p, lastCent: '9631' },
    ])
      expect(() => parseEarlierPart(part, effectiveOn)).toThrow();
  });
  it('binds the original source, customer, review, evidence, business day and timestamp independently', () => {
    expect(verifyLegacyReceipt(receipt)).toEqual(receipt);
    expect(legacySource(receipt).created_at).toBe('2026-06-13T13:15:43.12+00:00');
    for (const changed of [
      { id: randomUUID() },
      { recordedAt: '2026-06-13T13:15:43.120001Z' },
      { input: { ...input, reason: 'Replacement' } },
      { review: { ...review, customerId: randomUUID() } },
      { review: { ...review, sha256: '2'.repeat(64) } },
    ]) {
      expect(() => verifyLegacyReceipt({ ...receipt, ...changed })).toThrow();
    }
    for (const changed of [
      { availableCents: '9629' },
      { firstCent: '2' },
      { customerId: randomUUID() },
      { cutoverId: randomUUID() },
      { cutoverOn: effectiveOn },
      { eventId: null },
      { schedule: [{ firstCent: '2', lastCent: '9631' }] },
      { periodId: randomUUID() },
      { lines: [{}] },
      { money: {} },
    ]) {
      expect(() =>
        parseLegacyReview({ ...review, ...changed }, input, businessId, recoveryEpoch, actorId),
      ).toThrow();
    }
  });
  it('shows only actions supported by the source and the available range', () => {
    const request = { section: 'entry' as const, id: record.id, effectiveOn: businessOn };
    const capacity = {
      part: '1',
      remainingCents: '550',
      nextCents: '40',
      collectableCents: null,
      alreadyPaidCents: null,
    };
    const entry = parseLegacyEntry(
      {
        businessId,
        businessOn,
        recoveryEpoch,
        request,
        customer: 'Example',
        receipt,
        original: null,
        capacity: [capacity],
      },
      request,
      businessId,
      recoveryEpoch,
    );
    const choices = options(entry, capacity);
    expect(choices.map((x) => x.kind)).toEqual(['service_credit', 'charge_failure']);
    expect(
      choices.every((x) => x.limitCents === '40' && x.earliest === cutoverOn && x.targetId === null),
    ).toBe(true);
    expect(options(entry, { ...capacity, nextCents: '0', remainingCents: '0' })).toEqual([]);
    expect(allowsOrigin('charge_failure', { ...p, dueOn: null }, 'register')).toBe(false);
    for (const k of Object.keys(dependencies) as LegacyAction[]) {
      expect(() => checkOrigin(k, { ...p, status: 'failed' }, dependencies[k][0]!)).toThrow();
      expect(allowsOrigin(k, p, 'credit_reversal')).toBe(false);
    }
    for (const changed of [
      { ...capacity, nextCents: '551' },
      { ...capacity, part: '2' },
      { ...capacity, collectableCents: '1' },
    ]) {
      expect(() =>
        parseLegacyEntry({ ...entry, capacity: [changed] }, request, businessId, recoveryEpoch),
      ).toThrow();
    }
  });
  it('rejects a page from a different lookup or session and inconsistent earlier dates', () => {
    const request = { section: 'history' as const, offset: 0, filter: 'S59', effectiveOn: businessOn };
    const row = {
      id: attempt.id,
      rootId: attempt.id,
      customerId,
      label: 'Example',
      reference: input.caseReference,
      source: 'S59',
      cents: '9630',
      kind: 'register',
      effectiveOn,
    };
    const result = {
      businessId,
      businessOn,
      cutoverId,
      cutoverOn,
      recoveryEpoch,
      request,
      total: 1,
      rows: [row],
    };
    expect(parseLegacyPage(result, request, businessId, recoveryEpoch)).toEqual(result);
    for (const changed of [
      { request: { ...request, filter: '' } },
      { recoveryEpoch: randomUUID() },
      { total: 2 },
      { rows: [{ ...row, effectiveOn: cutoverOn }] },
    ]) {
      expect(() => parseLegacyPage({ ...result, ...changed }, request, businessId, recoveryEpoch)).toThrow();
    }
    expect(() => parseLegacyQuery({ ...request, offset: 1 })).toThrow();
  });
});
describe('reviewed entry and interrupted saves', () => {
  const context = {
    businessId,
    recoveryEpoch,
    writeState: 'ready',
    earlierPayments: true,
    binding: 'm'.repeat(43),
  } as FinanceAccountContext;
  const signal = new AbortController().signal;
  it('computes the cent coordinates and defaults from amounts, never from floating point', () => {
    const form = new FormData();
    const fields = {
      caseReference: 'Case 1',
      reason: 'Synthetic check',
      verified: 'on',
      date: effectiveOn,
      amount: '90.30',
      source: 'Earlier ledger',
      receipt: 'R1',
      part: 'part8',
      bridge: 'on',
      'schedule-reference': 'Original',
      'schedule-sha256': 'A'.repeat(64),
      'approval-same': 'on',
      'part8-invoice': p.invoice,
      'part8-line': p.line,
      'part8-kind': p.kind,
      'part8-description': p.description,
      'part8-chargedOn': p.chargedOn,
      'part8-dueOn': effectiveOn,
      'part8-net': '90',
      'part8-tax': '6.30',
      'part8-discount': '2.00',
      'part8-taxBasis': p.taxBasis,
      'part8-jurisdiction': p.jurisdiction,
      'part8-status': p.status,
      'part8-split': 'on',
      'part8-offset': '6',
      'part8-portion': '90.30',
    };
    for (const [key, val] of Object.entries(fields)) form.set(key, val);
    const request: Entry = { kind: 'register', customerId, customer: 'Synthetic', cutoverOn, cutoverId };
    const data = formInput(request, form);
    expect(data.detail).toMatchObject({ parts: [{ ...p, firstCent: '601' }] });
    expect(data.evidence).toEqual(data.approval);
    form.set('amount', '90.31');
    expect(() => formInput(request, form)).toThrow('LEGACY_TOTAL_REQUIRED');
    form.append('part', 'part8');
    expect(() => formInput(request, form)).toThrow('LEGACY_PART_REQUIRED');
  });
  it('requires a matching digest before showing a preview or trusting a recovered save', async () => {
    const post = vi
      .fn()
      .mockResolvedValueOnce({ status: 200, value: review })
      .mockResolvedValueOnce({ status: 200, value: { ...review, sha256: 'f'.repeat(64) } })
      .mockResolvedValueOnce({ status: 409, value: { error: 'LEGACY_DUPLICATE_REQUIRED' } });
    const api = createEarlierPaymentsApi(post);
    await expect(api.reviewEarlierPayment(context, input, signal)).resolves.toEqual({ input, review });
    await expect(api.reviewEarlierPayment(context, input, signal)).rejects.toThrow();
    await expect(api.reviewEarlierPayment(context, input, signal)).rejects.toBeInstanceOf(
      EarlierPaymentRefusal,
    );
    expect(post).toHaveBeenCalledWith(
      'earlier-payments-read',
      { reviewEpoch: recoveryEpoch, intent: 'preview', payload: input },
      signal,
      context.binding,
      undefined,
    );
    const outcome = { state: 'registered', eventId: null, id: attempt.id, operationId: attempt.operationId };
    for (const changed of [
      { state: 'posted' },
      { id: randomUUID() },
      { eventId: attempt.id },
      { operationId: randomUUID() },
    ]) {
      expect(() => parseLegacyOutcome({ ...outcome, ...changed }, attempt)).toThrow();
    }
  });
  it('rejects a cross-business attempt and a stale approval before making any database request', async () => {
    const query = vi.fn(),
      submitted = vi.fn();
    const args = [null, randomUUID(), actorId, 'issuer', randomUUID(), randomUUID(), new Date(), businessId];
    const body = {
      reviewEpoch: recoveryEpoch,
      intent: 'post',
      payload: { attempt, input, reviewSha256: review.sha256 },
    };
    for (const changed of [
      { reviewEpoch: randomUUID() },
      { payload: { ...body.payload, attempt: { ...attempt, businessId: randomUUID() } } },
      { payload: { ...body.payload, attempt: { ...attempt, recoveryEpoch: randomUUID() } } },
    ]) {
      await expect(
        dispatchLegacy(
          'earlier-payments-save',
          query,
          args,
          businessId,
          recoveryEpoch,
          { ...body, ...changed },
          submitted,
        ),
      ).rejects.toThrow();
    }
    expect(query).not.toHaveBeenCalled();
    expect(submitted).not.toHaveBeenCalled();
  });
  it('shows only opaque references, isolates other saves and refuses replacement or malformed data', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, v: string) => {
        values.set(key, v);
      },
      removeItem: (key: string) => {
        values.delete(key);
      },
      key: (index: number) => [...values.keys()][index] ?? null,
      get length() {
        return values.size;
      },
    };
    const earlier = earlierPaymentPending(storage);
    const record = earlier.write({ attempt, binding: context.binding });
    expect(bookPending(storage).read()).toBeNull();
    expect(financePendingInventory(storage)).toMatchObject({
      state: 'checked',
      items: [{ id: 'earlier-payments', href: '/settings/accounts/earlier-payments' }],
    });
    expect(earlier.read()).toEqual(record);
    expect(() => earlier.write(record)).toThrow();
    expect(() => earlier.clear({ ...record, binding: 'x'.repeat(43) })).toThrow();
    earlier.clear(record);
    expect(values.size).toBe(0);
    storage.setItem(earlierPendingKey, JSON.stringify({ ...record, input }));
    expect(() => earlier.read()).toThrow();
    expect(values.size).toBe(1);
  });
});
