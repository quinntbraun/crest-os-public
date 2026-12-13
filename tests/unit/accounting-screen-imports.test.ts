import { expect, it, vi } from 'vitest';

// Each tool must be able to open without pulling in all the posting and correction commands.
vi.mock('../../src/client/finance-accounts', () => {
  throw new Error('ACCOUNTING_SCREEN_LOADED_ALL_COMMANDS');
});

const screens = {
  BooksWorkspace: () => import('../../src/app/settings/accounts/books/workspace'),
  EarlierPayments: () => import('../../src/app/settings/accounts/earlier-payments/workspace'),
  ClearingWorkspace: () => import('../../src/app/settings/accounts/clearing/workspace'),
  RegisterWorkspace: () => import('../../src/app/settings/accounts/checks/workspace'),
  FinanceTaxProfilesScreen: () => import('../../src/app/settings/accounts/tax/screen'),
  FinanceMappingsScreen: () => import('../../src/app/settings/accounts/mappings/screen'),
  FinanceMappingEditor: () => import('../../src/app/settings/accounts/mappings/manage/screen'),
  MoneyChannelsScreen: () => import('../../src/app/settings/accounts/channels/screen'),
  OwnerReview: () => import('../../src/app/reports/review/owner-review'),
};

it.each(Object.entries(screens))('loads %s from its own dependencies', async (name, load) => {
  expect(await load()).toHaveProperty(name, expect.any(Function));
});
