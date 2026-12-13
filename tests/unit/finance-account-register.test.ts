import { randomUUID } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import {
  clearPendingFinanceAccount,
  financeAccountRegister,
  readPendingFinanceAccount,
  retainPendingFinanceAccount,
} from '../../src/client/finance-account-register';
import { financeAccounts } from '../../src/client/finance-accounts';

function setup() {
  const store = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
  const context = {
    businessId: randomUUID(),
    binding: 'a'.repeat(43),
    writeState: 'ready',
    recoveryEpoch: randomUUID(),
  } as const;
  const reference = {
    operationId: randomUUID(),
    accountId: randomUUID(),
    recoveryEpoch: context.recoveryEpoch,
    expectedVersion: '0',
  };
  return { store, context, reference };
}

afterEach(() => vi.unstubAllGlobals());

test('the chart uses the same checked commands and context as other financial tools', () => {
  for (const name of ['context', 'list', 'history', 'lookup', 'retire', 'save'] as const)
    expect(financeAccountRegister[name]).toBe(financeAccounts[name]);
});

test('a malformed draft, paused session or different recovery epoch cannot reach storage', () => {
  const { store, context, reference } = setup();
  const leaked = { ...reference, reason: 'uncommitted reason' };
  expect(() => retainPendingFinanceAccount(context, leaked)).toThrow();
  expect(() => retainPendingFinanceAccount({ ...context, binding: 'x' }, reference)).toThrow();
  expect(() => retainPendingFinanceAccount({ ...context, writeState: 'paused' }, reference)).toThrow();
  expect(() => retainPendingFinanceAccount({ ...context, recoveryEpoch: randomUUID() }, reference)).toThrow();
  expect(store.size).toBe(0);
});

test('only a matching opaque reference can resolve an interrupted chart save', () => {
  const { store, context, reference } = setup();
  const pending = retainPendingFinanceAccount(context, reference);
  expect(JSON.parse([...store.values()][0]!)).toEqual({
    businessId: context.businessId,
    binding: context.binding,
    reference,
  });
  expect(readPendingFinanceAccount()).toEqual(pending);
  expect(() => retainPendingFinanceAccount(context, { ...reference, operationId: randomUUID() })).toThrow();
  expect(() => clearPendingFinanceAccount({ ...pending, binding: 'b'.repeat(43) })).toThrow();
  expect(readPendingFinanceAccount()).toEqual(pending);
  clearPendingFinanceAccount(pending);
  expect(readPendingFinanceAccount()).toBeNull();
});
