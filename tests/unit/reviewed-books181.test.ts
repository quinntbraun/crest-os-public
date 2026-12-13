import { createHash, randomUUID } from 'node:crypto';
import { it, vi, expect } from 'vitest';
import { parseBookInput, bookKinds, bookTemplate } from '../../src/bookkeeping/reviewed-book-input';
import { dispatchBook, verifyBookReview } from '../../src/bookkeeping/reviewed-book-command';
import { postgresJsonb } from '../../src/bookkeeping/postgres-jsonb';
import { parseBookPage, parseBookQuery } from '../../src/bookkeeping/reviewed-book-read';
import { bookPending, bookPendingKey } from '../../src/client/reviewed-book-pending';

vi.mock('server-only', () => ({}));
const signed = (value: unknown) => createHash('sha256').update(postgresJsonb(value)).digest('hex');
const business = randomUUID(),
  actor = randomUUID(),
  epoch = randomUUID(),
  targetId = randomUUID();
const doc = { reference: 'Signed adviser review', sha256: 'a'.repeat(64) };
const base = {
  kind: 'prior_charge',
  cents: '9007199254740993',
  effectiveOn: '2026-05-01',
  reason: 'Synthetic prior expense change',
  schedule: doc,
  approval: doc,
  policyVersion: 'May',
  itemReference: 'Review 4',
  detail: {},
  costLineId: null,
  reversesId: null,
  targetId,
};

it('binds the entered amount to the exact account, period and approved direction even for a balanced replacement', () => {
  const input = parseBookInput(base);
  const line = { version: '1', name: 'Synthetic expense', mappingId: null };
  const charge = {
    ...line,
    code: '6100',
    accountId: targetId,
    purpose: 'book_advised',
    debitCents: input.cents,
    creditCents: '0',
  };
  const equity = {
    ...line,
    code: '3300',
    accountId: randomUUID(),
    purpose: 'book_prior',
    debitCents: '0',
    creditCents: input.cents,
  };
  const review = {
    schemaVersion: 1,
    actorId: actor,
    periodId: randomUUID(),
    businessId: business,
    recoveryEpoch: epoch,
    businessOn: '2026-05-13',
    timeZone: 'America/Indiana/Indianapolis',
    generation: '2',
    template: 'P36',
    inputSha256: signed(input),
    lines: [charge, equity],
  };
  function checked(patch: object) {
    const record = { ...review, ...patch };
    return verifyBookReview({ ...record, sha256: signed(record) }, input, business, epoch, actor);
  }
  expect(checked({}).lines).toEqual([charge, equity]);
  for (const patch of [
    { generation: '1' },
    { businessOn: '2026-04-28' },
    { actorId: randomUUID() },
    { template: 'P12' },
    { inputSha256: '0'.repeat(64) },
    { lines: [{ ...charge, accountId: randomUUID() }, equity] },
    { lines: [charge, { ...equity, code: '3100' }] },
    {
      lines: [
        { ...charge, debitCents: '9007199254740992' },
        { ...equity, creditCents: '9007199254740992' },
      ],
    },
    {
      lines: [
        { ...charge, debitCents: '0', creditCents: base.cents },
        { ...equity, debitCents: base.cents, creditCents: '0' },
      ],
    },
    { lines: [{ ...charge, debitCents: '1' }, equity] },
  ])
    expect(() => checked(patch)).toThrow();
});

it('refuses extra fields, unapproved templates, invalid dates and out-of-range cents', () => {
  expect(Object.keys(bookTemplate).sort()).toEqual(Object.keys(bookKinds).sort());
  for (const change of [
    { kind: 'constructor' },
    { kind: 'manual_journal' },
    { lines: [] },
    { effectiveOn: '2026-02-29' },
    { detail: { vendor: 'Extra' } },
    { approval: { ...doc, sha256: 'unknown' } },
    { policyVersion: '' },
    { targetId: null },
    { reversesId: randomUUID() },
    ...['0', '2.5', '1e2', '01', '-5', '9223372036854775808', 3].map((cents) => ({ cents })),
  ])
    expect(() => parseBookInput({ ...base, ...change })).toThrow();
});

it('includes the private portion in the money movement and keeps its purchase tax separate', () => {
  const money = {
    confirmed: true,
    channelId: randomUUID(),
    idNamespace: 'Online',
    externalId: 'purchase-4',
    rawReference: 'Synthetic payment',
  };
  const part = { mappingId: randomUUID(), cents: '125', taxCents: '13' };
  const other = { mappingId: randomUUID(), cents: '30', taxCents: '1' };
  const detail = {
    money,
    revision: '2',
    parts: [part, other],
    personalCents: '70',
    personalTaxCents: '4',
    taxCents: '18',
    taxTreatment: 'verified_nonrecoverable',
    receiptId: null,
    missingReceiptReason: 'Damaged',
    unknownVendorReason: null,
  };
  const purchase = (patch: object) =>
    parseBookInput({ ...base, kind: 'split_purchase', cents: '225', detail: { ...detail, ...patch } });
  const input = purchase({});
  expect(input.detail.parts).toEqual(detail.parts);
  for (const patch of [
    { money: { ...money, confirmed: false } },
    { personalCents: '0' },
    { personalTaxCents: '5' },
    { taxCents: '19' },
    { parts: [part, { ...other, mappingId: part.mappingId }] },
    { receiptId: randomUUID() },
    { missingReceiptReason: null },
  ])
    expect(() => purchase(patch)).toThrow();
  part.cents = '1';
  expect(input.detail.parts).not.toEqual(detail.parts);
});

it('requires an exact match to read or clear an unresolved save, with no ledger contents in storage', () => {
  const storage = new Map<string, string>();
  const pending = bookPending({
    getItem: (key) => storage.get(key) ?? null,
    setItem: (k, v) => {
      storage.set(k, v);
    },
    removeItem: (key) => {
      storage.delete(key);
    },
  });
  const attempt = { businessId: business, operationId: randomUUID(), id: randomUUID(), recoveryEpoch: epoch };
  const saved = pending.write({ binding: 'b'.repeat(43), attempt });
  expect(pending.read()).toEqual(saved);
  const raw = storage.get(bookPendingKey)!;
  expect(raw).toBe(JSON.stringify(saved));
  expect(() => pending.write(saved)).toThrow();
  expect(() => pending.clear({ ...saved, binding: 'c'.repeat(43) })).toThrow();
  for (const value of [
    raw + ' ',
    raw.replace('{', '{"binding":"other",'),
    '{',
    JSON.stringify({ ...saved, amount: '300' }),
  ]) {
    storage.set(bookPendingKey, value);
    expect(() => pending.read()).toThrow();
    expect(() => pending.clear(saved)).toThrow();
    expect(storage.get(bookPendingKey)).toBe(value);
  }
  storage.set(bookPendingKey, raw);
  pending.clear(saved);
  expect(pending.read()).toBeNull();
});
it('rejects cross-workspace and stale submits before the command can claim an operation', async () => {
  const query = vi.fn(),
    submitted = vi.fn();
  const args = [null, randomUUID(), actor, 'synthetic', randomUUID(), randomUUID(), new Date(), business];
  const attempt = { businessId: business, operationId: randomUUID(), id: randomUUID(), recoveryEpoch: epoch };
  for (const patch of [
    { businessId: randomUUID() },
    { recoveryEpoch: randomUUID() },
    { operationId: attempt.id },
  ]) {
    const request = {
      reviewEpoch: epoch,
      intent: 'post',
      payload: { attempt: { ...attempt, ...patch }, input: base, reviewSha256: 'b'.repeat(64) },
    };
    await expect(
      dispatchBook('reviewed-books-save', query, args, business, epoch, request, submitted),
    ).rejects.toThrow();
  }
  expect(query).not.toHaveBeenCalled();
  expect(submitted).not.toHaveBeenCalled();
});

it('rejects partial and substituted directory pages', () => {
  const query = parseBookQuery({ section: 'history', effectiveOn: '2026-04-15', offset: 0, filter: '' });
  const page = {
    businessId: business,
    businessOn: '2026-04-17',
    recoveryEpoch: epoch,
    rows: [],
    total: 0,
    request: query,
  };
  expect(parseBookPage(page, query, business, epoch).total).toBe(0);
  for (const patch of [
    { total: 1 },
    { businessId: randomUUID() },
    { recoveryEpoch: randomUUID() },
    { request: { ...query, filter: 'A' } },
  ])
    expect(() => parseBookPage({ ...page, ...patch }, query, business, epoch)).toThrow();
});
