import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { beforeEach, it, expect, vi } from 'vitest';
import { quoteFixture } from '../support/quote-fixture';
import { createQuoteEditorController } from '../../src/client/quote-editor-controller';
import { quoteDraftFromContent, draftFromQuote } from '../../src/client/quote-draft';
import { createPendingQuoteStore, pendingQuote } from '../../src/client/pending-quote-edit';
import { quotes, QuoteClientError } from '../../src/client/quotes';
import { customers } from '../../src/client/customers';
import { leads } from '../../src/client/leads';
import { vehicles } from '../../src/client/vehicles';
import { services } from '../../src/client/services';
import { addresses } from '../../src/client/customer-addresses';
import { customerFixture } from '../support/customer-fixture';
import { leadFixture } from '../support/lead-fixture';
import { addressFixture } from '../support/customer-address-fixture';
import { vehicleFixture } from '../support/vehicle-fixture';
import { serviceStorageFixture } from '../support/service-storage-fixture';
import { parseQuoteDirectoryPage, parseQuoteHistoryPage } from '../../src/commercial/quote-storage-contract';
import { prepareQuoteContent } from '../../src/commercial/quote-content';
import { prepareQuoteReviewContent } from '../../src/commercial/quote-review-content';
import type { QuoteReviewCommitted } from '../../src/commercial/quote-review-contract';
import { quoteDraftAuditBytes, quoteDraftAuditLimit } from '../../src/commercial/quote-draft-budget';
import { parseQuoteCancellationEditCommitted } from '../../src/commercial/quote-cancellation-edit-contract';
const api = {
    context: vi.fn<typeof quotes.context>(),
    list: vi.fn<typeof quotes.list>(),
    history: vi.fn<typeof quotes.history>(),
    save: vi.fn<typeof quotes.save>(),
    lookup: vi.fn<typeof quotes.lookup>(),
  },
  session = vi.fn(),
  id = vi.fn();
let f: ReturnType<typeof quoteFixture>,
  memory: Map<string, string>,
  store: ReturnType<typeof createPendingQuoteStore>;
const binding = randomBytes(32).toString('base64url');
const context = () => ({
  context: {
    schemaVersion: 1 as const,
    businessId: f.business,
    writeState: 'ready' as const,
    recoveryEpoch: f.recovery,
  },
  binding,
});
const reference = () =>
  pendingQuote({
    schemaVersion: 1,
    businessId: f.business,
    binding,
    reference: {
      operationId: f.operation,
      recoveryEpoch: f.recovery,
      familyId: f.family.id,
      revisionId: f.revision.id,
      expectedFamilyVersion: '0',
      expectedRevisionVersion: '0',
    },
  });
const history = () => ({
  schemaVersion: 1,
  businessId: f.business,
  family: f.family,
  revision: f.revision,
  items: f.items,
  history: [
    {
      eventId: f.committed.receipt.revisionAuditEventId,
      revision: '1',
      action: 'create',
      at: f.revision.updated_at,
      actorId: f.actor,
      operationId: f.operation,
      before: null,
      after: f.revision,
    },
  ],
  hasMore: false,
});
const controller = () =>
  createQuoteEditorController({ store, change: vi.fn(), api, session, id, timezone: () => f.input.timezone });
it('opens a clean unsaved quote from the exact current customer and copies only recipient fields', async () => {
  const customer = customerFixture({
    id: f.input.recipient.customerId!,
    business_id: f.business,
    display_name: 'Current synthetic customer',
    phone_raw: '(317) 555-0101',
    email_raw: 'customer@example.test',
    notes: 'PRIVATE customer notes',
  });
  const customerApi = {
    ...customers,
    history: vi
      .fn<typeof customers.history>()
      .mockResolvedValue({ state: 'found', customer, history: [], hasMore: false }),
  };
  api.context.mockResolvedValue({ ...context(), reviewAvailable: true });
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    customerApi,
    timezone: () => f.input.timezone,
  });
  await c.load(customer.id);
  expect(customerApi.history.mock.calls[0]!.slice(0, 2)).toEqual([
    f.business,
    { customerId: customer.id, afterVersion: '0', pageSize: 1 },
  ]);
  expect(c.view()).toMatchObject({
    phase: 'ready',
    dirty: false,
    canSave: false,
    draft: {
      contentSchemaVersion: 2,
      customerId: customer.id,
      leadId: null,
      recipientName: customer.display_name,
      phone: customer.phone_raw,
      email: customer.email_raw,
      title: '',
      workLocation: '',
      internalNotes: '',
      lines: [],
    },
  });
  expect(JSON.stringify(c.view().draft)).not.toContain(customer.notes);
  expect(api.context).toHaveBeenCalledTimes(2);
  expect(api.save).not.toHaveBeenCalled();
  expect(store.read()).toBeNull();
  const draft = c.view().draft!;
  c.edit({ ...draft, title: 'Changed quote' });
  expect(c.view().dirty).toBe(true);
  c.edit(draft);
  expect(c.view().dirty).toBe(false);
  c.suspend();
  expect(c.view()).toMatchObject({ draft: null, dirty: false });
});
it.each(['wrong record', 'wrong business', 'archived', 'missing', 'changed authority'] as const)(
  'does not seed a quote from %s',
  async (scenario) => {
    const customerId = randomUUID(),
      customer = customerFixture({
        id: scenario === 'wrong record' ? randomUUID() : customerId,
        business_id: scenario === 'wrong business' ? randomUUID() : f.business,
        archived_at: scenario === 'archived' ? '2026-10-24T01:02:03.123456Z' : null,
      });
    const customerApi = {
      ...customers,
      history: vi
        .fn<typeof customers.history>()
        .mockResolvedValue(
          scenario === 'missing'
            ? { state: 'absent' }
            : { state: 'found', customer, history: [], hasMore: false },
        ),
    };
    if (scenario === 'changed authority')
      api.context
        .mockResolvedValueOnce(context())
        .mockResolvedValueOnce({ ...context(), binding: randomBytes(32).toString('base64url') });
    const c = createQuoteEditorController({ store, change: vi.fn(), api, session, id, customerApi });
    await c.load(customerId);
    expect(c.view()).toMatchObject({
      phase: scenario === 'changed authority' ? 'unavailable' : 'ready',
      draft: null,
      dirty: false,
      canSave: false,
    });
    expect(api.save).not.toHaveBeenCalled();
  },
);
it.each(['pending save', 'pending action', 'paused', 'invalid id'] as const)(
  'skips the shortcut lookup for %s',
  async (scenario) => {
    const customerApi = { ...customers, history: vi.fn<typeof customers.history>() };
    if (scenario === 'pending save') store.write(reference());
    if (scenario === 'paused')
      api.context.mockResolvedValue({
        ...context(),
        context: { schemaVersion: 1, businessId: f.business, writeState: 'paused', recoveryEpoch: null },
      });
    const c = createQuoteEditorController({
      store,
      change: vi.fn(),
      api,
      session,
      id,
      customerApi,
      blocked: () => scenario === 'pending action',
    });
    await c.load(scenario === 'invalid id' ? 'untrusted' : randomUUID());
    expect(c.view()).toMatchObject({
      phase: scenario === 'pending save' ? 'pending' : 'ready',
      draft: null,
      dirty: false,
    });
    expect(customerApi.history).not.toHaveBeenCalled();
    expect(api.save).not.toHaveBeenCalled();
  },
);
it('keeps a cancellation edit original for Save review instead of treating receipt4 as an initial quote save', async () => {
  const pinned = pendingQuote({
    ...reference(),
    reference: { ...reference().reference, expectedFamilyVersion: '1', expectedRevisionVersion: '1' },
  });
  store.write(pinned);
  api.lookup.mockResolvedValue(
    parseQuoteCancellationEditCommitted(
      {
        ...f.committed,
        receipt: {
          ...f.committed.receipt,
          schemaVersion: 4,
          familyVersion: '2',
          revisionVersion: '2',
          contentVersion: '2',
          itemAuditEventIds: [],
          assessmentAuditEventIds: [],
        },
      },
      f.business,
      f.operation,
    ),
  );
  const c = controller();
  await c.load();
  await c.check();
  expect(store.read()).toEqual(pinned);
  expect(c.view()).toMatchObject({ phase: 'pending', canRetry: false });
  expect(c.view().message).toContain('cancellation edit');
  expect(api.save).not.toHaveBeenCalled();
});
it('reopens an acknowledged review against its receipt instead of the stale directory, including original reconciliation after reload', async () => {
  const prepared = prepareQuoteReviewContent({
      ...f.input,
      schemaVersion: 2,
      lines: f.input.lines.map((line) => ({
        ...line,
        category: null,
        assessment: null,
        categoryOverrideNote: null,
      })),
    }),
    hash = createHash('sha256').update(prepared.canonical).digest('hex'),
    operation = randomUUID();
  const first = {
      ...f.revision,
      customer_safe_snapshot: prepared.customer,
      internal_snapshot: prepared.internal,
      canonical_content: prepared.canonical,
      content_hash: hash,
    },
    second = { ...first, state: 'Ready for Review' as const, version: '2', operation_id: operation },
    family = { ...f.family, version: '2', operation_id: operation };
  const items = f.items.map((item, index) => ({
      ...item,
      customer_snapshot: prepared.customer.lines[index]!,
      assessment_id: null,
      category_override_note: null,
    })),
    created = {
      eventId: f.committed.receipt.revisionAuditEventId,
      revision: '1',
      action: 'create',
      at: first.updated_at,
      actorId: f.actor,
      operationId: f.operation,
      before: null,
      after: first,
    };
  const original = parseQuoteHistoryPage(
    {
      schemaVersion: 1,
      businessId: f.business,
      family: f.family,
      revision: first,
      items,
      history: [created],
      hasMore: false,
    },
    {
      businessId: f.business,
      familyId: f.family.id,
      revisionId: f.revision.id,
      afterVersion: '0',
      pageSize: 5,
    },
  );
  const updated = parseQuoteHistoryPage(
    {
      schemaVersion: 1,
      businessId: f.business,
      family,
      revision: second,
      items,
      history: [
        created,
        {
          eventId: randomUUID(),
          revision: '2',
          action: 'submit',
          at: second.updated_at,
          actorId: f.actor,
          operationId: operation,
          before: first,
          after: second,
        },
      ],
      hasMore: false,
    },
    {
      businessId: f.business,
      familyId: f.family.id,
      revisionId: f.revision.id,
      afterVersion: '0',
      pageSize: 5,
    },
  );
  const receipt: QuoteReviewCommitted = {
    state: 'committed',
    operationId: operation,
    recoveryEpoch: f.recovery,
    receipt: {
      schemaVersion: 1,
      action: 'submit',
      businessId: f.business,
      familyId: f.family.id,
      familyVersion: '2',
      revisionId: f.revision.id,
      revisionVersion: '2',
      contentVersion: '1',
      contentHash: hash,
      familyAuditEventId: randomUUID(),
      revisionAuditEventId: randomUUID(),
      approvalId: null,
      approvalAuditEventId: null,
      presentationHash: null,
    },
  };
  api.list.mockResolvedValue(
    parseQuoteDirectoryPage(
      {
        schemaVersion: 1,
        businessId: f.business,
        quotes: [{ family: f.family, revision: first }],
        hasMore: false,
      },
      { businessId: f.business, search: '', afterId: null, pageSize: 25 },
    ),
  );
  api.history.mockResolvedValueOnce(original).mockResolvedValue(updated);
  const c = controller();
  await c.load();
  await c.open(f.family.id);
  await c.openAfterReview(receipt);
  expect(c.view().selected?.revision.version).toBe('2');
  expect(c.view().rows[0]!.revision.version).toBe('2');
  expect(c.view().selected?.revision.content_version).toBe('1');
  await c.openAfterReview(receipt);
  expect(c.view().selected?.revision.version).toBe('2');
  await c.openAfterReview({ ...receipt, recoveryEpoch: randomUUID() });
  expect(c.view().selected?.revision.version).toBe('2');
  expect(api.save).not.toHaveBeenCalled();
  if ('state' in updated) throw Error();
  api.history.mockResolvedValue({ ...updated, revision: { ...updated.revision, version: '3' } });
  await c.openAfterReview(receipt);
  expect(c.view().selected).toBeNull();
  expect(c.view().message).toContain('current quote could not be reverified');
});
async function prepared() {
  const c = controller();
  await c.load();
  c.create();
  c.edit(quoteDraftFromContent(f.input));
  return c;
}
beforeEach(() => {
  vi.resetAllMocks();
  f = quoteFixture();
  memory = new Map();
  store = createPendingQuoteStore({
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value);
    },
    removeItem: (key) => {
      memory.delete(key);
    },
  });
  session.mockResolvedValue({
    csrfToken: randomBytes(32).toString('base64url'),
    expiresAt: Date.now() + 60000,
  });
  api.context.mockResolvedValue(context());
  api.list.mockResolvedValue(
    parseQuoteDirectoryPage(
      {
        schemaVersion: 1,
        businessId: f.business,
        quotes: [{ family: f.family, revision: f.revision }],
        hasMore: false,
      },
      { businessId: f.business, search: '', afterId: null, pageSize: 25 },
    ),
  );
  api.history.mockResolvedValue(
    parseQuoteHistoryPage(history(), {
      businessId: f.business,
      familyId: f.family.id,
      revisionId: f.revision.id,
      afterVersion: '0',
      pageSize: 5,
    }),
  );
  api.save.mockResolvedValue(f.committed);
  api.lookup.mockResolvedValue({ state: 'absent' });
  id.mockReturnValueOnce(f.operation).mockReturnValueOnce(f.family.id).mockReturnValueOnce(f.revision.id);
});
it('requires fresh session/binding and an acknowledged opaque reference before the sole save dispatch', async () => {
  const c = await prepared();
  api.save.mockImplementation(async (command) => {
    expect(store.read()).toEqual(reference());
    expect(command.content).toEqual(f.input);
    expect(command).toMatchObject({
      familyId: f.family.id,
      revisionId: f.revision.id,
      expectedFamilyVersion: '0',
      expectedRevisionVersion: '0',
    });
    return f.committed;
  });
  await c.save();
  expect(session).toHaveBeenCalledTimes(2);
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(store.read()).toBeNull();
  expect(c.view()).toMatchObject({ phase: 'review', draft: null });
  expect(c.view().message).toContain('draft saved');
});
it('reopens only the current history/version pair and does not mint an operation for an unchanged draft', async () => {
  const c = controller();
  await c.load();
  await c.open(f.family.id);
  expect(c.view().draft).toEqual(draftFromQuote(f.revision));
  expect(c.view().canSave).toBe(false);
  await c.save();
  expect(id).not.toHaveBeenCalled();
  expect(api.save).not.toHaveBeenCalled();
});
it('refuses directory/history races and IDs absent from the current directory', async () => {
  const c = controller();
  await c.load();
  await c.open(randomUUID());
  expect(api.history).not.toHaveBeenCalled();
  api.history.mockResolvedValue({
    ...parseQuoteHistoryPage(history(), {
      businessId: f.business,
      familyId: f.family.id,
      revisionId: f.revision.id,
      afterVersion: '0',
      pageSize: 5,
    }),
    family: { ...f.family, version: '2' },
  });
  await c.open(f.family.id);
  expect(c.view()).toMatchObject({ selected: null, draft: null, canSave: false });
  expect(c.view().message).toContain('changed since');
});
it.each(['binding', 'epoch', 'business', 'paused'])(
  'refuses changed %s before creating save IDs or references',
  async (kind) => {
    const c = await prepared(),
      next = context();
    if (kind === 'binding') next.binding = randomBytes(32).toString('base64url');
    if (kind === 'epoch') next.context.recoveryEpoch = randomUUID();
    if (kind === 'business') next.context.businessId = randomUUID();
    api.context.mockResolvedValue(
      kind === 'paused'
        ? { ...next, context: { ...next.context, writeState: 'paused', recoveryEpoch: null } }
        : next,
    );
    await c.save();
    expect(id).not.toHaveBeenCalled();
    expect(api.save).not.toHaveBeenCalled();
    expect(store.read()).toBeNull();
  },
);
it('never automatically retries an uncertain save; explicit retry reuses the complete sealed original', async () => {
  const c = await prepared();
  api.save.mockRejectedValueOnce(new QuoteClientError('unknown'));
  await c.save();
  expect(c.view()).toMatchObject({ phase: 'pending', draft: null, canRetry: false });
  const pending = store.read();
  await c.check();
  expect(c.view().canRetry).toBe(true);
  expect(api.save).toHaveBeenCalledTimes(1);
  await c.retry();
  expect(api.save.mock.calls[1]![0]).toEqual(api.save.mock.calls[0]![0]);
  expect(pending).toEqual(reference());
  expect(store.read()).toBeNull();
});
it('does not invent a replacement after the in-memory draft is lost, or retry after the binding changes', async () => {
  store.write(reference());
  const lost = controller();
  await lost.load();
  await lost.check();
  await lost.retry();
  expect(lost.view()).toMatchObject({ phase: 'pending', canRetry: false });
  expect(api.save).not.toHaveBeenCalled();
  store.clear(reference());
  const c = await prepared();
  api.save.mockRejectedValue(new QuoteClientError('unknown'));
  await c.save();
  api.context.mockResolvedValue({ ...context(), binding: randomBytes(32).toString('base64url') });
  await c.check();
  await c.retry();
  expect(c.view().canRetry).toBe(false);
  expect(api.save).toHaveBeenCalledTimes(1);
});
it('reconciles a confirmed original without another save and retains an unconfirmed clear', async () => {
  store.write(reference());
  api.lookup.mockResolvedValue(f.committed);
  const c = controller();
  await c.load();
  await c.check();
  expect(store.read()).toBeNull();
  expect(api.save).not.toHaveBeenCalled();
  const blocked = createQuoteEditorController({
    store: {
      ...store,
      clear() {
        throw Error('blocked');
      },
    },
    change: vi.fn(),
    api,
    session,
    id,
  });
  await blocked.load();
  blocked.create();
  blocked.edit(quoteDraftFromContent(f.input));
  await blocked.save();
  expect(blocked.view().phase).toBe('pending');
  expect(store.read()).not.toBeNull();
});
it('keeps a receipt-free unchanged result for explicit review and refuses a second concurrent save', async () => {
  const c = await prepared();
  api.save.mockResolvedValue({
    state: 'unchanged',
    familyId: f.family.id,
    familyVersion: '1',
    revisionId: f.revision.id,
    revisionVersion: '1',
    contentHash: f.revision.content_hash,
  });
  const saving = c.save();
  await c.save();
  await saving;
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(c.view()).toMatchObject({ phase: 'pending', canRetry: false });
  expect(store.read()).toEqual(reference());
});
it('clears private content on suspend and prevents a late completion reviving it', async () => {
  const c = await prepared();
  let complete: (value: typeof f.committed) => void = () => {};
  api.save.mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  const saving = c.save();
  await vi.waitFor(() => expect(api.save).toHaveBeenCalled());
  c.suspend();
  complete(f.committed);
  await saving;
  expect(c.view()).toMatchObject({
    phase: 'review',
    draft: null,
    rows: [],
    history: null,
    customerRows: [],
    vehicleRows: [],
    serviceRows: [],
  });
  expect(store.read()).toEqual(reference());
  await c.load();
  await c.check();
  expect(c.view().canRetry).toBe(false);
});
it('keeps family recipient identity fixed on edit and blocks invalid or oversized drafts before dispatch', async () => {
  const c = controller();
  await c.load();
  await c.open(f.family.id);
  const original = c.view().draft!;
  c.edit({ ...original, customerId: randomUUID(), recipientName: 'Unrelated' });
  expect(c.view().draft).toEqual(original);
  c.create();
  for (const patch of [
    { lines: [{ ...original.lines[0]!, scope: 'unselected' as const }] },
    { lines: [{ ...original.lines[0]!, amount: '1e3' }] },
    {
      lines: Array.from({ length: 20 }, () => ({
        ...original.lines[0]!,
        id: randomUUID(),
        inclusions: '😀'.repeat(4000),
      })),
    },
  ]) {
    c.edit({ ...original, ...patch });
    expect(c.view().canSave).toBe(false);
    await c.save();
  }
  expect(api.save).not.toHaveBeenCalled();
  expect(id).not.toHaveBeenCalled();
});
it('keeps paused drafts readable while preventing save and leaves a failed pre-dispatch reference intact', async () => {
  api.context.mockResolvedValue({
    context: { schemaVersion: 1, businessId: f.business, writeState: 'paused', recoveryEpoch: null },
    binding,
  });
  const c = await prepared();
  expect(c.view()).toMatchObject({ phase: 'ready', writesPaused: true, canSave: false });
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
});
it('does not dispatch when the pending reference cannot be secured, and keeps the stored reference for review', async () => {
  const blockedStore = {
    ...store,
    write(value: ReturnType<typeof pendingQuote>) {
      store.write(value);
      throw Error('confirmation unavailable');
    },
  };
  const c = createQuoteEditorController({
    store: blockedStore,
    change: vi.fn(),
    api,
    session,
    id,
    timezone: () => f.input.timezone,
  });
  await c.load();
  c.create();
  c.edit(quoteDraftFromContent(f.input));
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
  expect(store.read()).toEqual(reference());
  expect(c.view()).toMatchObject({ phase: 'blocked', draft: null });
});
it('does not rebase an uncertain request after recovery advances or silently retry a typed conflict', async () => {
  const c = await prepared();
  api.save.mockRejectedValue(new QuoteClientError('recovery'));
  await c.save();
  const original = store.read();
  api.context.mockResolvedValue({
    ...context(),
    context: { ...context().context, recoveryEpoch: randomUUID() },
  });
  await c.check();
  await c.retry();
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(store.read()).toEqual(original);
  expect(c.view().canRetry).toBe(false);
});
it('requires an explicit reload after a typed version conflict without a replacement command', async () => {
  const c = await prepared();
  api.save.mockResolvedValue({
    state: 'conflict',
    reason: 'version',
    currentFamilyVersion: '2',
    currentRevisionVersion: '2',
  });
  await c.save();
  expect(c.view()).toMatchObject({ phase: 'review', draft: null });
  expect(store.read()).toBeNull();
  await c.save();
  expect(api.save).toHaveBeenCalledTimes(1);
});
it('copies an explicitly selected saved customer address without assuming the first result or modifying address history', async () => {
  const customer = customerFixture({
      id: f.input.recipient.customerId!,
      business_id: f.business,
      display_name: 'Saved synthetic recipient',
      phone_raw: '(317) 555-0101',
    }),
    address = addressFixture({
      business_id: f.business,
      customer_id: customer.id,
      line1: 'Saved synthetic street',
      city: 'Synthetic city',
      postal_code: '00123',
      instructions: 'Private instructions must stay out',
    });
  const customerApi = {
      ...customers,
      list: vi.fn<typeof customers.list>().mockResolvedValue({ customers: [customer], hasMore: false }),
    },
    addressApi = {
      ...addresses,
      list: vi.fn<typeof addresses.list>().mockResolvedValue({ addresses: [address], hasMore: false }),
      save: vi.fn<typeof addresses.save>(),
    };
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    customerApi,
    addressApi,
    timezone: () => f.input.timezone,
  });
  await c.load();
  c.create();
  c.edit({ ...quoteDraftFromContent(f.input), customerId: null, recipientName: '' });
  await c.findCustomers('Saved');
  expect(customerApi.list.mock.calls[0]!.slice(0, 2)).toEqual([
    f.business,
    { search: 'Saved', afterId: null, includeArchived: false, pageSize: 25 },
  ]);
  c.chooseCustomer(customer.id);
  expect(c.view().draft).toMatchObject({
    customerId: customer.id,
    recipientName: customer.display_name,
    phone: customer.phone_raw,
  });
  const before = c.view().draft!.workLocation;
  await c.loadAddresses();
  expect(c.view().draft!.workLocation).toBe(before);
  expect(addressApi.list.mock.calls[0]!.slice(0, 2)).toEqual([
    f.business,
    { customerId: customer.id, search: '', afterId: null, includeArchived: false, pageSize: 25 },
  ]);
  c.chooseAddress(address.id);
  expect(c.view().draft!.workLocation).toBe('Saved synthetic street\nSynthetic city, 00123');
  expect(c.view().draft!.workLocation).not.toContain('Private instructions');
  addressApi.list.mockResolvedValue({
    addresses: [{ ...address, line1: 'Later changed address' }],
    hasMore: false,
  });
  await c.loadAddresses();
  expect(c.view().draft!.workLocation).toBe('Saved synthetic street\nSynthetic city, 00123');
  expect(addressApi.save).not.toHaveBeenCalled();
  c.suspend();
  expect(c.view().addressRows).toEqual([]);
});
it('copies current service/vehicle scope once while retaining the owner-entered amount and excluding private guidance', async () => {
  const vehicle = vehicleFixture({ business_id: f.business, label: 'Saved synthetic SUV' }),
    s = serviceStorageFixture(),
    service = {
      service: { ...s.service, business_id: f.business },
      content: {
        ...s.content,
        business_id: f.business,
        inclusions: 'Copied exact scope',
        internal_guidance: 'PRIVATE catalog guidance',
      },
    };
  const vehicleApi = {
      ...vehicles,
      list: vi.fn<typeof vehicles.list>().mockResolvedValue({ vehicles: [vehicle], hasMore: false }),
    },
    serviceApi = {
      ...services,
      list: vi
        .fn<typeof services.list>()
        .mockResolvedValue({ schemaVersion: 1, businessId: f.business, services: [service], hasMore: false }),
    };
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    vehicleApi,
    serviceApi,
    timezone: () => f.input.timezone,
  });
  await c.load();
  c.create();
  c.edit(quoteDraftFromContent(f.input));
  const lineId = f.input.lines[0]!.id;
  await c.findVehicles('SUV');
  c.chooseVehicle(lineId, vehicle.id);
  await c.findServices('Interior');
  c.copyService(lineId, s.service.id);
  expect(c.view().draft!.lines[0]).toMatchObject({
    id: lineId,
    scope: 'vehicle',
    vehicleId: vehicle.id,
    vehicleLabel: vehicle.label,
    serviceVersionId: s.content.id,
    inclusions: 'Copied exact scope',
    amount: '250.00',
  });
  expect(JSON.stringify(c.view().draft)).not.toContain('PRIVATE catalog guidance');
  serviceApi.list.mockResolvedValue({
    schemaVersion: 1,
    businessId: f.business,
    services: [{ ...service, content: { ...service.content, inclusions: 'Later edited catalog' } }],
    hasMore: false,
  });
  await c.findServices('Interior');
  expect(c.view().draft!.lines[0]!.inclusions).toBe('Copied exact scope');
});
it('a changed sign-in binding blocks a source lookup before any customer data request', async () => {
  const customerApi = { ...customers, list: vi.fn<typeof customers.list>() };
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    customerApi,
    timezone: () => f.input.timezone,
  });
  await c.load();
  c.create();
  api.context.mockResolvedValue({ ...context(), binding: randomBytes(32).toString('base64url') });
  await c.findCustomers('Synthetic');
  expect(customerApi.list).not.toHaveBeenCalled();
  expect(c.view()).toMatchObject({ phase: 'review', draft: null, customerRows: [], addressRows: [] });
});

it.each([null, '11111111-1111-4111-8111-111111111111'])(
  'copies an explicitly chosen saved lead with existing customer link %j, without conversion, pricing or private-note defaults',
  async (customerId) => {
    const lead = leadFixture({
      business_id: f.business,
      customer_id: customerId,
      label: 'Synthetic prospect é 😀',
      phone_raw: '(317) 555-0182',
      email_raw: null,
      notes: 'PRIVATE lead notes',
      requested_scope: 'Unreviewed requested work',
      estimated_cents: '1',
      availability: 'Tentative lead availability',
    });
    const leadApi = {
        ...leads,
        list: vi.fn<typeof leads.list>().mockResolvedValue({ leads: [lead], hasMore: false }),
        save: vi.fn<typeof leads.save>(),
      },
      addressApi = { ...addresses, list: vi.fn<typeof addresses.list>() };
    const c = createQuoteEditorController({
      store,
      change: vi.fn(),
      api,
      session,
      id,
      leadApi,
      addressApi,
      timezone: () => f.input.timezone,
    });
    await c.load();
    c.create();
    c.edit(quoteDraftFromContent(f.input));
    const before = c.view().draft!;
    await c.findLeads('prospect');
    expect(leadApi.list.mock.calls[0]!.slice(0, 2)).toEqual([
      f.business,
      { search: 'prospect', afterId: null, includeLost: false, pageSize: 25 },
    ]);
    expect(c.view().draft).toEqual(before);
    expect(c.view()).toMatchObject({ leadRows: [lead], leadSearch: 'prospect', moreLeads: false });
    c.chooseLead(randomUUID());
    expect(c.view().draft).toEqual(before);
    c.chooseLead(lead.id);
    expect(c.view().draft).toEqual({
      ...before,
      customerId,
      leadId: lead.id,
      recipientName: lead.label,
      phone: lead.phone_raw,
      email: '',
    });
    expect(c.view().draft!.lines).toEqual(before.lines);
    expect(c.view().draft!.proposedSchedule).toBe(before.proposedSchedule);
    expect(JSON.stringify(c.view().draft)).not.toContain('PRIVATE lead notes');
    if (customerId === null) {
      await c.loadAddresses();
      expect(addressApi.list).not.toHaveBeenCalled();
    }
    await c.save();
    expect(api.save.mock.calls[0]![0].content.recipient).toEqual({
      customerId,
      leadId: lead.id,
      displayName: lead.label,
      phone: lead.phone_raw,
      email: null,
    });
    expect(leadApi.save).not.toHaveBeenCalled();
    expect(c.view()).toMatchObject({ phase: 'review', leadRows: [], leadSearch: '', moreLeads: false });
  },
);
it('pages saved leads only on explicit request and clears their private rows on suspend', async () => {
  const first = leadFixture({ business_id: f.business }),
    second = leadFixture({ business_id: f.business, id: randomUUID(), label: 'Next saved prospect' }),
    leadApi = {
      ...leads,
      list: vi
        .fn<typeof leads.list>()
        .mockResolvedValueOnce({ leads: [first], hasMore: true })
        .mockResolvedValueOnce({ leads: [second], hasMore: false }),
    };
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    leadApi,
    timezone: () => f.input.timezone,
  });
  await c.load();
  c.create();
  await c.findLeads('saved');
  await c.findLeads('different', true);
  expect(leadApi.list).toHaveBeenCalledTimes(1);
  await c.findLeads('saved', true);
  expect(leadApi.list.mock.calls[1]!.slice(0, 2)).toEqual([
    f.business,
    { search: 'saved', afterId: first.id, includeLost: false, pageSize: 25 },
  ]);
  expect(c.view().leadRows).toEqual([second]);
  await c.findLeads('saved', true);
  expect(leadApi.list).toHaveBeenCalledTimes(2);
  c.suspend();
  expect(c.view()).toMatchObject({ leadRows: [], leadSearch: '', moreLeads: false, draft: null });
});
it('does not change an existing quote family identity through customer or lead selectors', async () => {
  const lead = leadFixture({ business_id: f.business }),
    leadApi = {
      ...leads,
      list: vi.fn<typeof leads.list>().mockResolvedValue({ leads: [lead], hasMore: false }),
    };
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    leadApi,
    timezone: () => f.input.timezone,
  });
  await c.load();
  await c.open(f.family.id);
  const before = c.view().draft!;
  await c.findLeads('saved');
  c.chooseLead(lead.id);
  c.chooseCustomer(randomUUID());
  c.edit({ ...before, leadId: lead.id });
  expect(c.view().draft).toEqual(before);
  expect(c.view().canSave).toBe(false);
});
it('rejects lost or foreign-business leads even if a selection dependency returns them', async () => {
  const lost = leadFixture({ business_id: f.business, state: 'lost', lost_reason: 'Owner recorded' }),
    foreign = leadFixture({ business_id: randomUUID(), id: randomUUID() }),
    leadApi = {
      ...leads,
      list: vi.fn<typeof leads.list>().mockResolvedValue({ leads: [lost, foreign], hasMore: false }),
    };
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    leadApi,
    timezone: () => f.input.timezone,
  });
  await c.load();
  c.create();
  const before = c.view().draft;
  await c.findLeads('saved');
  c.chooseLead(lost.id);
  c.chooseLead(foreign.id);
  expect(c.view().draft).toEqual(before);
  expect(api.save).not.toHaveBeenCalled();
});
it('blocks a lead lookup after the genuine context changes before sending the lead request', async () => {
  const leadApi = { ...leads, list: vi.fn<typeof leads.list>() };
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    leadApi,
    timezone: () => f.input.timezone,
  });
  await c.load();
  c.create();
  api.context.mockResolvedValue({ ...context(), binding: randomBytes(32).toString('base64url') });
  await c.findLeads('private prospect');
  expect(leadApi.list).not.toHaveBeenCalled();
  expect(c.view()).toMatchObject({ phase: 'review', draft: null, leadRows: [], leadSearch: '' });
});
it('replacing a customer with a lead clears selectable customer addresses without changing the entered work site', async () => {
  const customer = customerFixture({ business_id: f.business }),
    address = addressFixture({ business_id: f.business, customer_id: customer.id }),
    lead = leadFixture({ business_id: f.business }),
    customerApi = {
      ...customers,
      list: vi.fn<typeof customers.list>().mockResolvedValue({ customers: [customer], hasMore: false }),
    },
    addressApi = {
      ...addresses,
      list: vi.fn<typeof addresses.list>().mockResolvedValue({ addresses: [address], hasMore: false }),
    },
    leadApi = {
      ...leads,
      list: vi.fn<typeof leads.list>().mockResolvedValue({ leads: [lead], hasMore: false }),
    };
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    leadApi,
    customerApi,
    addressApi,
    timezone: () => f.input.timezone,
  });
  await c.load();
  c.create();
  await c.findCustomers('saved');
  c.chooseCustomer(customer.id);
  await c.loadAddresses();
  const before = c.view().draft!.workLocation;
  await c.findLeads('saved');
  c.chooseLead(lead.id);
  expect(c.view()).toMatchObject({ addressRows: [], addressesLoaded: false, moreAddresses: false });
  c.chooseAddress(address.id);
  expect(c.view().draft!.workLocation).toBe(before);
});

it('rehydrates a saved prospect-only quote and preserves its original lead identity on later edits', async () => {
  const leadId = randomUUID(),
    content = {
      ...f.input,
      recipient: { ...f.input.recipient, customerId: null, leadId, displayName: 'Saved synthetic prospect' },
    },
    preparedContent = prepareQuoteContent(content);
  f.family = { ...f.family, customer_id: null, lead_id: leadId };
  f.revision = {
    ...f.revision,
    customer_safe_snapshot: preparedContent.customer,
    internal_snapshot: preparedContent.internal,
    canonical_content: preparedContent.canonical,
    content_hash: createHash('sha256').update(preparedContent.canonical).digest('hex'),
  };
  api.list.mockResolvedValue(
    parseQuoteDirectoryPage(
      {
        schemaVersion: 1,
        businessId: f.business,
        quotes: [{ family: f.family, revision: f.revision }],
        hasMore: false,
      },
      { businessId: f.business, search: '', afterId: null, pageSize: 25 },
    ),
  );
  api.history.mockResolvedValue(
    parseQuoteHistoryPage(history(), {
      businessId: f.business,
      familyId: f.family.id,
      revisionId: f.revision.id,
      afterVersion: '0',
      pageSize: 5,
    }),
  );
  const c = controller();
  await c.load();
  await c.open(f.family.id);
  expect(c.view().draft).toMatchObject({
    customerId: null,
    leadId,
    recipientName: 'Saved synthetic prospect',
  });
  c.edit({ ...c.view().draft!, customerId: randomUUID() });
  expect(c.view().draft!.customerId).toBeNull();
  c.edit({ ...c.view().draft!, title: 'Revised prospect draft' });
  await c.save();
  expect(api.save.mock.calls[0]![0]).toMatchObject({
    familyId: f.family.id,
    revisionId: f.revision.id,
    expectedFamilyVersion: '1',
    expectedRevisionVersion: '1',
    content: { recipient: { customerId: null, leadId, displayName: 'Saved synthetic prospect' } },
  });
});

it('retains an audit-oversized edit and blocks all save/context/provider/reference work before dispatch', async () => {
  const content = {
      ...f.input,
      documentDiscount: null,
      lines: Array.from({ length: 9 }, () => ({
        ...f.input.lines[0]!,
        id: randomUUID(),
        inclusions: 'x'.repeat(8000),
      })),
    },
    p = prepareQuoteContent(content),
    item = f.items[0]!;
  f.revision = {
    ...f.revision,
    customer_safe_snapshot: p.customer,
    internal_snapshot: p.internal,
    canonical_content: p.canonical,
    content_hash: createHash('sha256').update(p.canonical).digest('hex'),
    total_cents: p.customer.totalCents,
  };
  f.items = p.customer.lines.map((line, index) => ({
    ...item,
    id: randomUUID(),
    stable_line_key: p.internal.sources[index]!.stableLineKey,
    position: index + 1,
    gross_cents: line.grossCents,
    line_discount: line.lineDiscount,
    line_discount_cents: line.lineDiscountCents,
    allocated_discount_cents: line.allocatedDiscountCents,
    final_cents: line.finalCents,
    customer_snapshot: line,
  }));
  api.list.mockResolvedValue(
    parseQuoteDirectoryPage(
      {
        schemaVersion: 1,
        businessId: f.business,
        quotes: [{ family: f.family, revision: f.revision }],
        hasMore: false,
      },
      { businessId: f.business, search: '', afterId: null, pageSize: 25 },
    ),
  );
  api.history.mockResolvedValue(
    parseQuoteHistoryPage(history(), {
      businessId: f.business,
      familyId: f.family.id,
      revisionId: f.revision.id,
      afterVersion: '0',
      pageSize: 5,
    }),
  );
  const write = vi.fn(store.write),
    c = createQuoteEditorController({
      store: { ...store, write },
      change: vi.fn(),
      api,
      session,
      id,
      timezone: () => f.input.timezone,
    });
  await c.load();
  await c.open(f.family.id);
  c.edit({ ...c.view().draft!, title: 'Still in memory; not submitted' });
  expect(quoteDraftAuditBytes(p, null)).toBeLessThan(quoteDraftAuditLimit);
  expect(quoteDraftAuditBytes(p, f.revision)).toBeGreaterThan(quoteDraftAuditLimit);
  expect(c.view().draftIssue).toContain('retained-history size');
  expect(c.view().canSave).toBe(false);
  const sessions = session.mock.calls.length,
    contexts = api.context.mock.calls.length;
  await c.save();
  expect(session).toHaveBeenCalledTimes(sessions);
  expect(api.context).toHaveBeenCalledTimes(contexts);
  expect(write).not.toHaveBeenCalled();
  expect(id).not.toHaveBeenCalled();
  expect(api.save).not.toHaveBeenCalled();
  expect(store.read()).toBeNull();
  expect(c.view()).toMatchObject({ phase: 'ready', draft: { title: 'Still in memory; not submitted' } });
  expect(c.view().draft!.lines[0]!.inclusions).toBe('x'.repeat(8000));
  c.create();
  c.edit(quoteDraftFromContent(content));
  expect(c.view().draftIssue).toBe('');
  expect(c.view().canSave).toBe(true);
});

async function returningEditor() {
  const c = createQuoteEditorController({
    store,
    change: vi.fn(),
    api,
    session,
    id,
    returnToDraft: (business) => business === f.business,
    timezone: () => f.input.timezone,
  });
  await c.load();
  c.create();
  c.edit(quoteDraftFromContent(f.input));
  return c;
}
it('returns the owner to the precise draft after receipt, history and directory agree', async () => {
  const c = await returningEditor();
  await c.save();
  expect(c.view()).toMatchObject({
    phase: 'ready',
    dirty: false,
    draft: draftFromQuote(f.revision),
    selected: { revision: f.revision },
  });
  expect(api.history).toHaveBeenCalledOnce();
  expect(api.save).toHaveBeenCalledOnce();
  expect(store.read()).toBeNull();
  expect(c.view().canSave).toBe(false);
});
it.each(['recovery', 'binding', 'write state', 'other device', 'unavailable', 'directory'])(
  'retains the acknowledged result without showing stale details after %s changed',
  async (change) => {
    const c = await returningEditor();
    const changed = context();
    if (change === 'recovery') changed.context.recoveryEpoch = randomUUID();
    if (change === 'binding') changed.binding = randomBytes(32).toString('base64url');
    const altered = { ...history(), revision: { ...f.revision, content_hash: 'a'.repeat(64) } };
    if (change === 'unavailable') api.history.mockRejectedValue(new Error());
    if (change === 'other device')
      api.history.mockResolvedValue(altered as unknown as Awaited<ReturnType<typeof quotes.history>>);
    if (change === 'directory')
      api.list.mockResolvedValue({
        schemaVersion: 1,
        businessId: f.business,
        quotes: [{ family: f.family, revision: altered.revision }],
        hasMore: false,
      });
    api.context
      .mockResolvedValueOnce(context())
      .mockResolvedValue(
        change === 'write state'
          ? { context: { ...changed.context, writeState: 'paused', recoveryEpoch: null }, binding }
          : changed,
      );
    await c.save();
    expect(store.read()).toBeNull();
    expect(c.view()).toMatchObject({ phase: 'review', selected: null, draft: null, canRetry: false });
    expect(c.view().message).toContain('save is confirmed');
    expect(api.save).toHaveBeenCalledOnce();
  },
);
