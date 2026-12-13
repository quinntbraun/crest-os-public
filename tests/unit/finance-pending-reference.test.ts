import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as finance from '../../src/client/finance-accounts';

const id = (value: number) => '10000000-0000-4000-8000-' + String(value).padStart(12, '0');
const original = { operationId: id(2), recoveryEpoch: id(3) };
const ready: finance.FinanceAccountContext = {
  businessId: id(1),
  binding: 'A'.repeat(43),
  writeState: 'ready',
  recoveryEpoch: original.recoveryEpoch,
  fixedMappings: true,
  taxProfiles: true,
  categoryMappings: true,
  moneyChannels: true,
  invoicePreparation: true,
  invoiceDrafts: true,
  invoiceIssueTaxReview: true,
};
const location = id(4);
const paymentId = id(5);
const draftId = id(6);
const entries = new Map<string, string>();
const setItem = vi.fn((key: string, raw: string) => {
  entries.set(key, raw);
});

beforeEach(() => {
  entries.clear();
  setItem.mockClear();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem,
    removeItem: (key: string) => entries.delete(key),
  });
});

afterEach(() => vi.unstubAllGlobals());

type Attempt = {
  name: string;
  save: (context: finance.FinanceAccountContext, reference: typeof original) => unknown;
  read: () => unknown;
};

const attempts: Attempt[] = [
  {
    name: 'mapping',
    save: (ctx, ref) =>
      finance.retainPendingFinanceMapping(ctx, { ...ref, purpose: 'cash', expectedVersion: '0' }),
    read: finance.readPendingFinanceMapping,
  },
  {
    name: 'tax',
    save: (ctx, ref) => finance.retainPendingFinanceTax(ctx, { ...ref, expectedVersion: '1' }),
    read: finance.readPendingFinanceTax,
  },
  {
    name: 'channel',
    save: (ctx, ref) =>
      finance.retainPendingMoneyChannel(ctx, { ...ref, channelId: id(7), expectedVersion: '1' }),
    read: finance.readPendingMoneyChannel,
  },
  {
    name: 'draft',
    save: (ctx, ref) =>
      finance.retainPendingInvoiceDraft(ctx, { ...ref, draftId, jobId: id(7), expectedRevision: '0' }),
    read: finance.readPendingInvoiceDraft,
  },
  {
    name: 'issue',
    save: (ctx, ref) => finance.retainPendingInvoiceIssue(ctx, { ...ref, draftId, revision: '1' }),
    read: finance.readPendingInvoiceIssue,
  },
  {
    name: 'receipt',
    save: (ctx, ref) =>
      finance.retainPendingDirectReceipt(ctx, { customerId: location }, { ...ref, paymentId }),
    read: finance.readPendingDirectReceipt,
  },
  {
    name: 'expense',
    save: (ctx, ref) =>
      finance.retainPendingSameDayExpense(ctx, location, { ...ref, postedExpenseId: id(7) }),
    read: finance.readPendingSameDayExpense,
  },
  {
    name: 'payment correction',
    save: (ctx, ref) =>
      finance.retainPendingPaymentCorrection(ctx, location, { ...ref, unapplicationId: id(7) }),
    read: finance.readPendingPaymentCorrection,
  },
  {
    name: 'fund application',
    save: (ctx, ref) =>
      finance.retainPendingFundApplication(ctx, location, { ...ref, fundApplicationId: id(7) }),
    read: finance.readPendingFundApplication,
  },
  {
    name: 'excess return',
    save: (ctx, ref) => finance.retainPendingExcessReturn(ctx, location, { ...ref, excessReturnId: id(7) }),
    read: finance.readPendingExcessReturn,
  },
  {
    name: 'tip return',
    save: (ctx, ref) => finance.retainPendingTipReturn(ctx, location, { ...ref, tipReturnId: id(7) }),
    read: finance.readPendingTipReturn,
  },
  {
    name: 'collection failure',
    save: (ctx, ref) =>
      finance.retainPendingCollectionFailure(ctx, location, paymentId, {
        ...ref,
        collectionFailureId: id(7),
      }),
    read: finance.readPendingCollectionFailure,
  },
  {
    name: 'refund transfer',
    save: (ctx, ref) =>
      finance.retainPendingRefundTransfer(ctx, location, { ...ref, refundTransferAdjustmentId: id(7) }),
    read: finance.readPendingRefundTransfer,
  },
  {
    name: 'service refund',
    save: (ctx, ref) => finance.retainPendingServiceRefund(ctx, location, { ...ref, serviceRefundId: id(7) }),
    read: finance.readPendingServiceRefund,
  },
  {
    name: 'paid invoice credit',
    save: (ctx, ref) =>
      finance.retainPendingPaidInvoiceCredit(ctx, location, {
        ...ref,
        invoiceCreditId: id(7),
        unapplicationId: id(8),
      }),
    read: finance.readPendingPaidInvoiceCredit,
  },
  {
    name: 'invoice credit',
    save: (ctx, ref) => finance.retainPendingInvoiceCredit(ctx, location, { ...ref, invoiceCreditId: id(7) }),
    read: finance.readPendingInvoiceCredit,
  },
  {
    name: 'held tip',
    save: (ctx, ref) => finance.retainPendingHeldTip(ctx, location, { ...ref, tipRealizationId: id(7) }),
    read: finance.readPendingHeldTip,
  },
  {
    name: 'collection recredit',
    save: (ctx, ref) =>
      finance.retainPendingCollectionFailureRecredit(ctx, location, { ...ref, recreditId: id(7) }),
    read: finance.readPendingCollectionFailureRecredit,
  },
  {
    name: 'grouped recredit',
    save: (ctx, ref) => finance.retainPendingGroupedRecredit(ctx, location, { ...ref, settlementId: id(7) }),
    read: finance.readPendingGroupedRecredit,
  },
];

it.each(attempts)('keeps unexpected $name details out of browser storage entirely', ({ save }) => {
  const invalid = { ...original, note: 'private draft text' };
  expect(() => save(ready, invalid)).toThrow();
  expect(setItem).not.toHaveBeenCalled();
});

it.each(attempts)('refuses stale or unbound $name attempts before reserving a slot', ({ save }) => {
  expect(() => save({ ...ready, binding: 'incorrect' }, original)).toThrow();
  expect(() => save({ ...ready, businessId: 'incorrect' }, original)).toThrow();
  expect(() => save({ ...ready, writeState: 'paused', recoveryEpoch: null }, original)).toThrow();
  expect(() => save(ready, { ...original, recoveryEpoch: id(9) })).toThrow();
  expect(setItem).not.toHaveBeenCalled();
});

it.each(attempts)('recovers the first valid $name attempt and refuses replacement', ({ save, read }) => {
  expect(read()).toBeNull();
  const pending = save(ready, original);
  expect(read()).toEqual(pending);
  expect(pending).toMatchObject({
    businessId: ready.businessId,
    binding: ready.binding,
    reference: original,
  });
  expect(() => save(ready, { ...original, operationId: id(9) })).toThrow();
  expect(setItem).toHaveBeenCalledTimes(1);
  expect(read()).toEqual(pending);
});

it.each(attempts)('keeps a $name reference with conflicting duplicate keys for review', ({ save, read }) => {
  save(ready, original);
  const stored = entries.entries().next();
  if (stored.done) throw new Error('Missing reference');
  const [key, raw] = stored.value;
  for (const field of ['businessId', 'operationId']) {
    const duplicate = raw.replace('"' + field + '":', '"' + field + '":"' + id(9) + '","' + field + '":');
    expect(duplicate).not.toBe(raw);
    entries.set(key, duplicate);
    expect(read).toThrow();
    expect(() => save(ready, original)).toThrow();
    expect(entries.get(key)).toBe(duplicate);
  }
  expect(setItem).toHaveBeenCalledTimes(1);
});

it('rejects a receipt location that could overwrite the original business or inject draft fields', () => {
  for (const bad of [
    { customerId: location, businessId: id(9) },
    { customerId: location, note: 'draft' },
  ]) {
    expect(() => finance.retainPendingDirectReceipt(ready, bad, { ...original, paymentId })).toThrow();
  }
  expect(setItem).not.toHaveBeenCalled();
});

it('refuses a failed or rewritten storage write and preserves unrecognized material for review', () => {
  setItem.mockImplementationOnce((key) => {
    entries.set(key, '{}');
  });
  const save = () => finance.retainPendingFinanceTax(ready, { ...original, expectedVersion: '1' });
  expect(save).toThrow();
  expect(finance.readPendingFinanceTax).toThrow();
  expect(save).toThrow();
  expect(setItem).toHaveBeenCalledTimes(1);
  expect([...entries.values()]).toEqual(['{}']);
});
