import { afterEach, expect, it, vi } from 'vitest';
import { financeResponseLimit, postFinance } from '../../src/client/finance-transport';
import { financeReports } from '../../src/client/finance-reports';
import { financeAccounts } from '../../src/client/finance-accounts';
import { readInvoicePreparation } from '../../src/client/invoice-preparation';
import { bookPendingKey } from '../../src/client/reviewed-book-pending';

const signal = () => new AbortController().signal;
const proof = () => ({ csrfToken: 'a'.repeat(43), expiresAt: Date.now() + 60000 });
const reply = (text: string) =>
  new Response(text, {
    headers: {
      'content-type': 'application/json',
      'cache-control': 'private, no-store',
      'x-crest-edit-binding': 'b'.repeat(43),
    },
  });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('keeps the report-only client and accounting workspace on the same verified reader', async () => {
  expect(financeReports.context).toBe(financeAccounts.context);
  expect(financeReports.readOwnerActivity).toBe(financeAccounts.readOwnerActivity);
  expect(financeReports.authorizeReportPdfDownload).toBe(financeAccounts.authorizeReportPdfDownload);
  const profile = {
    businessId: crypto.randomUUID(),
    writeState: 'ready',
    recoveryEpoch: crypto.randomUUID(),
  };
  const response = reply(JSON.stringify(profile));
  for (const field of [
    'finance-money-channels',
    'statement-staging',
    'statement-csv',
    'statement-match-review',
    'statement-match-drafts',
  ])
    response.headers.set('x-crest-' + field, '1');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => response),
  );
  expect(await financeReports.context(signal(), proof())).toMatchObject({
    ...profile,
    moneyChannels: true,
    statementStaging: true,
    statementCsv: true,
    statementMatchReview: true,
    statementMatchDrafts: true,
  });
});

it('binds completed work to the same business, job and session as the accounting reader', async () => {
  expect(financeAccounts.invoicePreparation).toBe(readInvoicePreparation);
  const jobId = crypto.randomUUID();
  const profile = { businessId: crypto.randomUUID(), writeState: 'ready', recoveryEpoch: crypto.randomUUID() };
  const contextReply = reply(JSON.stringify(profile));
  contextReply.headers.set('x-crest-invoice-preparation', '1');
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(contextReply);
  vi.stubGlobal('fetch', fetch);
  const context = await financeReports.context(signal(), proof());
  const disabled = { ...context, invoicePreparation: false };
  await expect(readInvoicePreparation(disabled, jobId, signal())).rejects.toThrow();
  await expect(readInvoicePreparation(context, 'invalid', signal())).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(1);

  const session = JSON.stringify({ csrfToken: 'a'.repeat(42) + 'A', expiresAt: Date.now() + 60000 });
  function read(value: unknown) {
    fetch.mockResolvedValueOnce(reply(session)).mockResolvedValueOnce(reply(JSON.stringify(value)));
    return readInvoicePreparation(context, jobId, signal());
  }
  const incomplete = { state: 'work_not_completed' };
  await expect(read(incomplete)).resolves.toEqual(incomplete);
  expect(fetch).toHaveBeenLastCalledWith(
    '/api/business/finance-accounts/invoice-preparation',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ jobId }),
      headers: expect.objectContaining({ 'x-crest-edit-binding': context.binding }),
    }),
  );

  const completed = {
    schemaVersion: 1,
    state: 'ready',
    businessId: profile.businessId,
    jobId,
    customerId: crypto.randomUUID(),
    completionOutcome: 'full',
    completedAt: '2026-11-19T14:30:00.000000Z',
    lines: [
      {
        outcomeId: crypto.randomUUID(),
        completionPartId: crypto.randomUUID(),
        partitionId: crypto.randomUUID(),
        agreementId: crypto.randomUUID(),
        entitlementVersionId: crypto.randomUUID(),
        quoteItemId: crypto.randomUUID(),
        vehicleId: null,
        serviceId: null,
        serviceVersionId: null,
        description: 'Synthetic wash',
        grossInclusiveCents: '12000',
        discountInclusiveCents: '1500',
        inclusiveCents: '10500',
      },
    ],
  };
  await expect(read(completed)).resolves.toMatchObject({ lines: completed.lines });
  for (const key of ['jobId', 'businessId']) {
    const mismatched = { ...completed, [key]: crypto.randomUUID() };
    await expect(read(mismatched)).rejects.toThrow('INVOICE_PREPARATION_REVIEW_REQUIRED');
  }
});

it('does not process unrelated capability headers on every ledger page', async () => {
  const response = reply('{"value":"data"}');
  const get = vi.spyOn(response.headers, 'get');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => response),
  );
  const result = await postFinance('owner-batch', {}, signal(), 'b'.repeat(43), proof());
  expect(result.value).toEqual({ value: 'data' });
  expect(get.mock.calls.flat()).toEqual(['cache-control', 'content-type']);
});

it('keeps reads available while an unresolved posting blocks other writes', async () => {
  const getItem = vi.fn((key: string) => (key === bookPendingKey ? 'pending' : null));
  vi.stubGlobal('window', { sessionStorage: { getItem } });
  const fetch = vi.fn(async () => reply('{}'));
  vi.stubGlobal('fetch', fetch);
  await expect(postFinance('invoice-issue', {}, signal(), undefined, proof())).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
  getItem.mockClear();
  await postFinance('context', {}, signal(), undefined, proof());
  expect(getItem).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledOnce();
});

it('preserves the byte ceilings for distinct request families', () => {
  const MiB = 1024 * 1024;
  const limits: [number, string[]][] = [
    [192 * 1024, ['context', 'owner-today', 'any-new-command']],
    [
      MiB,
      [
        'physical-money-read',
        'opening-report-journal',
        'owner-money-history',
        'money-account-fee-options',
        'statement-staging-csv-source',
      ],
    ],
    [
      2 * MiB,
      [
        'trial-balance',
        'statement-match-review',
        'opening-worksheet-funds-read',
        'owner-external-evidence-save',
        'close-work-review-save',
      ],
    ],
    [2162688, ['opening-worksheet-payables-read']],
    [3 * MiB, ['opening-journal-save', 'statement-reconciliation-review']],
    [4 * MiB, ['owner-external-match-save', 'fee-attribution-context']],
    [4325376, ['opening-worksheet-allocations-save', 'opening-balance-details-read']],
    [
      6 * MiB,
      [
        'statement-reconciliation-workspace',
        'custody-interval-review-save',
        'owner-external-alias-workspace',
      ],
    ],
    [
      8 * MiB,
      [
        'period-closing-save',
        'unclassified-outflow-save',
        'earlier-payments-read',
        'owner-batch',
        'reviewed-books-post',
        'period-reopening-save',
      ],
    ],
    [16 * MiB, ['period-close-controls']],
  ];
  for (const [limit, routes] of limits)
    for (const route of routes) expect(financeResponseLimit(route), route).toBe(limit);
});
it('counts encoded bytes, rejects invalid UTF-8 and does not consume an expired reply', async () => {
  const max = financeResponseLimit('context');
  const valid = '"' + 'x'.repeat(max - 2) + '"';
  const responses = [
    reply(valid),
    reply(valid.replace('x', '£')),
    new Response(new Uint8Array([34, 255, 34]), { headers: reply('{}').headers }),
    reply('{}'),
  ];
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => responses.shift()),
  );
  const fetchWith = (s: AbortSignal) => postFinance('context', {}, s, undefined, proof());
  expect((await fetchWith(signal())).value).toHaveLength(max - 2);
  await expect(fetchWith(signal())).rejects.toThrow();
  await expect(fetchWith(signal())).rejects.toThrow();
  const controller = new AbortController();
  const late = fetchWith(controller.signal);
  controller.abort();
  await expect(late).rejects.toThrow();
});
