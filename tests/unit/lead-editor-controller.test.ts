import { customerFixture } from '../support/customer-fixture';
import { customers } from '../../src/client/customers';
const conversionRead = vi.fn<() => unknown>(() => null);
import { createPendingLeadAddressStore } from '../../src/client/pending-lead-address-edit';
import { createPendingLeadVehicleStore } from '../../src/client/pending-lead-vehicle-edit';
import { pendingLeadVehicle } from '../../src/client/pending-lead-vehicle-edit';
import { randomBytes, randomUUID } from 'node:crypto';
import { beforeEach, it, expect, vi } from 'vitest';
import type { Mock } from 'vitest';
import { createLeadEditorController, emptyLeadDraft } from '../../src/client/lead-editor-controller';
import { createPendingLeadStore, pendingLeadKey, pendingLead } from '../../src/client/pending-lead-edit';
import { createPendingLeadStateStore } from '../../src/client/pending-lead-state-edit';
import { LeadClientError } from '../../src/client/leads';
import type { leads, LeadSave } from '../../src/client/leads';
import type { authentication } from '../../src/client/authentication';
import { leadFixture } from '../support/lead-fixture';
import { leadBusiness } from '../support/lead-fixture';

const epoch = randomUUID(),
  binding = randomBytes(32).toString('base64url'),
  operationId = randomUUID(),
  newLeadId = randomUUID();
const context = () => ({
  context: {
    schemaVersion: 1 as const,
    businessId: leadBusiness,
    writeState: 'ready' as const,
    recoveryEpoch: epoch,
  },
  binding,
});
const command = (): LeadSave => ({
  schemaVersion: 1,
  operationId,
  leadId: newLeadId,
  expectedVersion: '0',
  recoveryEpoch: epoch,
  draft: {
    ...emptyLeadDraft,
    label: 'Synthetic lead draft',
    phone: '(001) raw phone',
    notes: 'first\r\nsecond',
  },
});
const result = (c = command()) => ({
  state: 'committed' as const,
  operationId: c.operationId,
  recoveryEpoch: c.recoveryEpoch,
  receipt: {
    schemaVersion: 1 as const,
    businessId: leadBusiness,
    leadId: c.leadId,
    leadVersion: String(BigInt(c.expectedVersion) + 1n),
    auditEventId: randomUUID(),
  },
});
const reference = () =>
  pendingLead({
    schemaVersion: 1,
    businessId: leadBusiness,
    binding,
    reference: { operationId, leadId: newLeadId, expectedVersion: '0', recoveryEpoch: epoch },
  });
let memory: Map<string, string>,
  storage: {
    getItem: Mock<(key: string) => string | null>;
    setItem: Mock<(key: string, value: string) => void>;
    removeItem: Mock<(key: string) => void>;
  },
  store: ReturnType<typeof createPendingLeadStore>,
  api: { [K in keyof typeof leads]: Mock<(typeof leads)[K]> },
  session: Mock<typeof authentication.session>,
  id: Mock<() => string>;
const controller = () =>
  createLeadEditorController({
    conversionStore: { read: conversionRead },
    addressStore: createPendingLeadAddressStore(storage),
    vehicleStore: createPendingLeadVehicleStore(storage),
    store,
    statusStore: createPendingLeadStateStore(storage),
    api,
    session,
    id,
    change: vi.fn(),
  });
function historyResponse() {
  let resolve!: (value: Awaited<ReturnType<typeof leads.history>>) => void;
  const promise = new Promise<Awaited<ReturnType<typeof leads.history>>>((done) => {
    resolve = done;
  });
  return { resolve, promise };
}
it.each(['statusChanged', 'conversionChanged'] as const)(
  'retains the same child receipt identity during %s and clears on refresh failure',
  async (method) => {
    const c = controller(),
      lead = leadFixture();
    await c.load();
    await c.open(lead.id);
    const response = historyResponse();
    api.history.mockImplementationOnce(() => response.promise);
    const refresh = c[method](lead.id);
    await vi.waitFor(() => expect(api.history).toHaveBeenCalledTimes(2));
    expect(c.view()).toMatchObject({ busy: true, selected: { id: lead.id }, canSave: false });
    response.resolve({ state: 'found', lead: leadFixture({ version: '2' }), history: [], hasMore: false });
    await refresh;
    expect(c.view()).toMatchObject({ busy: false, selected: { id: lead.id, version: '2' } });
    api.history.mockResolvedValueOnce({ state: 'absent' });
    await c[method](lead.id);
    expect(c.view()).toMatchObject({ selected: null, draft: null, history: null, canSave: false });
    await c.open(lead.id);
    api.history.mockRejectedValueOnce(new LeadClientError('unavailable'));
    await c[method](lead.id);
    expect(c.view()).toMatchObject({
      phase: 'unavailable',
      selected: null,
      draft: null,
      history: null,
      rows: [],
      canSave: false,
    });
  },
);
it('suspension during a confirmed child refresh removes private data and ignores the late result', async () => {
  const c = controller(),
    lead = leadFixture();
  await c.load();
  await c.open(lead.id);
  const response = historyResponse();
  api.history.mockImplementationOnce(() => response.promise);
  const refresh = c.conversionChanged(lead.id);
  await vi.waitFor(() => expect(api.history).toHaveBeenCalledTimes(2));
  c.suspend();
  response.resolve({ state: 'found', lead, history: [], hasMore: false });
  await refresh;
  expect(c.view()).toMatchObject({
    phase: 'review',
    selected: null,
    draft: null,
    history: null,
    rows: [],
    canSave: false,
  });
});
it('clears the directory and queue when the follow-up cursor belongs to a prior sign-in binding', async () => {
  const lead = leadFixture();
  api.followUps.mockResolvedValue({
    schemaVersion: 1,
    businessId: leadBusiness,
    observedAt: '2026-11-01T02:00:00.000000Z',
    hasMore: false,
    followUps: [
      { id: lead.id, label: lead.label, state: lead.state, followUpAt: '2026-11-01T01:00:00.000000Z' },
    ],
  });
  const c = controller();
  await c.load();
  expect(c.view().followUps?.page?.followUps).toHaveLength(1);
  api.context.mockResolvedValueOnce({ ...context(), binding: randomBytes(32).toString('base64url') });
  await c.pageFollowUps();
  expect(c.view()).toMatchObject({ phase: 'unavailable', rows: [], followUps: null });
  expect(api.followUps).toHaveBeenCalledTimes(1);
});
it('a vehicle report reference appearing during fresh intake authority blocks a new operation and also blocks uncertain retry', async () => {
  const vehicle = createPendingLeadVehicleStore(storage),
    value = pendingLeadVehicle({
      schemaVersion: 1,
      businessId: leadBusiness,
      binding,
      reference: {
        operationId: randomUUID(),
        leadId: newLeadId,
        leadVehicleId: randomUUID(),
        expectedVersion: '0',
        recoveryEpoch: epoch,
      },
    }),
    c = await prepared();
  api.context.mockImplementation(async () => {
    vehicle.write(value);
    return context();
  });
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
  expect(id).not.toHaveBeenCalled();
  expect(c.view().phase).toBe('blocked');
  vehicle.clear(value);
  api.context.mockResolvedValue(context());
  const uncertain = await prepared();
  api.save.mockRejectedValue(new LeadClientError('unknown'));
  await uncertain.save();
  vehicle.write(value);
  await uncertain.check();
  expect(uncertain.view().canRetry).toBe(false);
  await uncertain.retry();
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(store.read()).toEqual(reference());
});
it('maximum complete Unicode intake and exact estimate/follow-up fit without field truncation', async () => {
  const c = await prepared(),
    draft = {
      ...command().draft,
      label: '😀'.repeat(200),
      phone: '😀'.repeat(512),
      email: '😀'.repeat(512),
      referralText: '😀'.repeat(2000),
      requestedScope: '😀'.repeat(4000),
      availability: '😀'.repeat(4000),
      notes: '😀'.repeat(4000),
      estimatedCents: '9223372036854775807',
      followUpAt: '2026-10-25T14:30:01.123456Z',
    };
  c.edit(draft);
  expect(c.view()).toMatchObject({ canSave: true, draftIssue: '' });
  await c.save();
  expect(api.save.mock.calls[0]![1].draft).toEqual(draft);
  expect(JSON.stringify([...memory.values()])).not.toContain(draft.label);
});
it('unknown versus zero and malformed estimates/times remain explicit before creating any operation', async () => {
  const c = await prepared();
  for (const patch of [
    { estimatedCents: '1.001' },
    { estimatedCents: '9223372036854775808' },
    { followUpAt: '2026-02-30T14:30:00.000000Z' },
  ]) {
    c.edit({ ...command().draft, ...patch });
    expect(c.view().canSave).toBe(false);
    await c.save();
  }
  expect(id).not.toHaveBeenCalled();
  c.edit({ ...command().draft, estimatedCents: '0', followUpAt: null });
  await c.save();
  expect(api.save.mock.calls[0]![1].draft).toMatchObject({
    estimatedCents: '0',
    followUpAt: null,
    email: null,
  });
});
it('parent conflicts require an explicit new selection and leave no losing pending reference', async () => {
  const c = await prepared();
  api.save.mockResolvedValue({ state: 'conflict', reason: 'parent' });
  await c.save();
  expect(c.view().message).toContain('selected customer or source');
  expect(c.view().phase).toBe('review');
  expect(store.read()).toBeNull();
  expect(api.save).toHaveBeenCalledTimes(1);
});
it('converted customer rejection clears the definite failed save and blocks automatic retry', async () => {
  const c = await prepared();
  api.save.mockResolvedValue({ state: 'conflict', reason: 'converted' });
  await c.save();
  expect(c.view().message).toContain('cannot be replaced or cleared');
  expect(c.view().phase).toBe('review');
  expect(c.view().canRetry).toBe(false);
  expect(store.read()).toBeNull();
  expect(api.save).toHaveBeenCalledTimes(1);
});
async function prepared() {
  const c = controller();
  await c.load();
  c.create();
  c.edit(command().draft);
  return c;
}
beforeEach(() => {
  conversionRead.mockReset().mockReturnValue(null);
  memory = new Map();
  storage = {
    getItem: vi.fn((k) => memory.get(k) ?? null),
    setItem: vi.fn((k, v) => {
      memory.set(k, v);
    }),
    removeItem: vi.fn((k) => {
      memory.delete(k);
    }),
  };
  store = createPendingLeadStore(storage);
  api = {
    context: vi.fn<typeof leads.context>().mockResolvedValue(context()),
    followUps: vi.fn<typeof leads.followUps>().mockResolvedValue(null),
    list: vi.fn<typeof leads.list>().mockResolvedValue({ leads: [leadFixture()], hasMore: false }),
    history: vi
      .fn<typeof leads.history>()
      .mockResolvedValue({ state: 'found', lead: leadFixture(), history: [], hasMore: false }),
    lookup: vi.fn<typeof leads.lookup>().mockResolvedValue({ state: 'absent' }),
    save: vi.fn<typeof leads.save>().mockResolvedValue(result()),
  };
  session = vi
    .fn<typeof authentication.session>()
    .mockResolvedValue({ csrfToken: randomBytes(32).toString('base64url'), expiresAt: Date.now() + 60000 });
  id = vi.fn<() => string>().mockReturnValueOnce(operationId).mockReturnValue(newLeadId);
});
it('loads a bounded active directory only after fresh verified session/context, with no lead storage', async () => {
  const c = controller();
  await c.load();
  expect(c.view()).toMatchObject({ phase: 'ready', rows: [leadFixture()], canSave: false });
  expect(session.mock.invocationCallOrder[0]).toBeLessThan(api.context.mock.invocationCallOrder[0]!);
  expect(api.context.mock.invocationCallOrder[0]).toBeLessThan(api.list.mock.invocationCallOrder[0]!);
  expect(api.list.mock.calls[0]![1]).toEqual({ search: '', afterId: null, includeLost: false, pageSize: 10 });
  expect(memory.size).toBe(0);
  expect(JSON.stringify(c.view())).not.toContain('csrfToken');
});
it('persists only opaque original metadata before dispatch and preserves raw/null/empty draft values in memory', async () => {
  const c = await prepared();
  api.save.mockImplementation(async (_, input) => {
    expect(store.read()).toEqual(reference());
    expect(JSON.stringify([...memory.values()])).not.toContain('Synthetic lead draft');
    expect(JSON.stringify([...memory.values()])).not.toContain('raw phone');
    expect(c.view().draft).toBeNull();
    expect(input).toEqual(command());
    expect(Object.isFrozen(input.draft)).toBe(true);
    return result();
  });
  await c.save();
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(store.read()).toBeNull();
  expect(c.view()).toMatchObject({ phase: 'review', rows: [], draft: null, canSave: false });
  expect(c.view().message).toContain('Lead saved');
});
it('copies mutable edits before dispatch and prevents double clicks or concurrent reads', async () => {
  const c = await prepared();
  let release: (value: ReturnType<typeof result>) => void = () => {};
  api.save.mockImplementation(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const work = c.save();
  c.edit({ ...emptyLeadDraft, label: 'replacement' });
  await c.save();
  await c.check();
  await c.query('other', true);
  await vi.waitFor(() => expect(api.save).toHaveBeenCalledTimes(1));
  expect(api.lookup).not.toHaveBeenCalled();
  expect(api.save.mock.calls[0]![1]).toEqual(command());
  release(result());
  await work;
});
it('requires current source/history before editing an existing lead and retains its exact bigint version', async () => {
  const row = leadFixture({ version: '9007199254740993' });
  api.history.mockResolvedValue({ state: 'found', lead: row, history: [], hasMore: false });
  const c = controller();
  await c.load();
  await c.open(row.id);
  expect(c.view().canSave).toBe(false);
  c.edit({ ...c.view().draft!, label: 'Edited' });
  api.save.mockImplementation(async (_, input) => result(input));
  await c.save();
  expect(api.save.mock.calls[0]![1]).toMatchObject({
    leadId: row.id,
    expectedVersion: row.version,
    operationId,
  });
  expect(id).toHaveBeenCalledTimes(1);
});
it('unknown outcomes require explicit lookup, then fresh context before an unchanged manual retry', async () => {
  const c = await prepared();
  api.save.mockRejectedValueOnce(new LeadClientError('unknown'));
  await c.save();
  await c.retry();
  expect(api.save).toHaveBeenCalledTimes(1);
  await c.check();
  expect(c.view().canRetry).toBe(true);
  expect(c.view().message).toContain('does not prove');
  await c.retry();
  expect(api.save).toHaveBeenCalledTimes(2);
  expect(api.save.mock.calls[1]![1]).toEqual(api.save.mock.calls[0]![1]);
  expect(session).toHaveBeenCalledTimes(4);
  expect(store.read()).toBeNull();
  expect(id).toHaveBeenCalledTimes(2);
});
it('reload keeps a reference but cannot reconstruct or retry the lost private draft', async () => {
  const c = await prepared();
  api.save.mockRejectedValue(new LeadClientError('unknown'));
  await c.save();
  c.dispose();
  const next = controller();
  await next.load();
  expect(api.lookup).not.toHaveBeenCalled();
  expect(next.view().reference).toBe(operationId);
  await next.check();
  await next.retry();
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(next.view().canRetry).toBe(false);
  expect(next.view().message).toContain('no longer in memory');
  expect(store.read()).toEqual(reference());
});
it('a committed lookup resolves an old reference under a new sign-in and paused writes', async () => {
  store.write(reference());
  api.context.mockResolvedValue({
    context: { schemaVersion: 1, businessId: leadBusiness, writeState: 'paused', recoveryEpoch: null },
    binding: randomBytes(32).toString('base64url'),
  });
  api.lookup.mockResolvedValue(result());
  const c = controller();
  await c.load();
  await c.check();
  expect(store.read()).toBeNull();
  expect(c.view().message).toContain('original save is confirmed');
  expect(api.save).not.toHaveBeenCalled();
});
it.each(['binding', 'epoch', 'paused'])(
  'refuses retry when %s changes after absence, without substituting authority',
  async (kind) => {
    const c = await prepared();
    api.save.mockRejectedValue(new LeadClientError('unknown'));
    await c.save();
    await c.check();
    const next = context();
    if (kind === 'binding') next.binding = randomBytes(32).toString('base64url');
    if (kind === 'epoch') next.context.recoveryEpoch = randomUUID();
    api.context.mockResolvedValue(
      kind === 'paused'
        ? { ...next, context: { ...next.context, writeState: 'paused', recoveryEpoch: null } }
        : next,
    );
    await c.retry();
    expect(api.save).toHaveBeenCalledTimes(1);
    expect(c.view().canRetry).toBe(false);
    expect(store.read()).toEqual(reference());
  },
);
it('an overwritten reference can never pair a checked operation with another in-memory payload', async () => {
  const c = await prepared();
  api.save.mockRejectedValue(new LeadClientError('unknown'));
  await c.save();
  const changed = pendingLead({
    ...reference(),
    reference: { ...reference().reference, operationId: randomUUID() },
  });
  memory.set(pendingLeadKey, JSON.stringify(changed));
  await c.check();
  await c.retry();
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(c.view().canRetry).toBe(false);
  expect(store.read()).toEqual(changed);
});
it.each(['input', 'not_submitted', 'denied'] as const)(
  'clears a first definite %s failure but retains any earlier uncertain attempt',
  async (kind) => {
    const c = await prepared();
    api.save.mockRejectedValue(new LeadClientError(kind));
    await c.save();
    expect(store.read()).toBeNull();
    expect(c.view().phase).toBe('review');
    const next = await prepared();
    api.save.mockRejectedValueOnce(new LeadClientError('unknown'));
    await next.save();
    await next.check();
    api.save.mockRejectedValue(new LeadClientError(kind));
    await next.retry();
    expect(store.read()).not.toBeNull();
    expect(next.view().phase).toBe('pending');
  },
);
it.each(['operation', 'lead', 'version'] as const)(
  'treats %s conflicts explicitly, with no auto merge or replacement',
  async (reason) => {
    const c = await prepared();
    api.save.mockResolvedValue(
      reason === 'version'
        ? { state: 'conflict', reason, currentVersion: '2' }
        : { state: 'conflict', reason },
    );
    await c.save();
    expect(api.save).toHaveBeenCalledTimes(1);
    expect(store.read() === null).toBe(reason !== 'operation');
    expect(c.view().phase).toBe(reason === 'operation' ? 'pending' : 'review');
    expect(c.view().canSave).toBe(false);
  },
);
it('storage refusal prevents dispatch and failed removal of a confirmed result blocks new work', async () => {
  const c = await prepared();
  storage.setItem.mockImplementation(() => {
    throw new Error('quota');
  });
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
  expect(c.view().phase).toBe('blocked');
  storage.setItem.mockImplementation((k, v) => {
    memory.set(k, v);
  });
  const next = await prepared();
  storage.removeItem.mockImplementation(() => {});
  await next.save();
  expect(next.view().message).toContain('Save confirmed');
  expect(next.view().canSave).toBe(false);
  expect(store.read()).not.toBeNull();
});
it('a different business never receives the old lookup or draft', async () => {
  store.write(reference());
  api.context.mockResolvedValue({ context: { ...context().context, businessId: randomUUID() }, binding });
  const c = controller();
  await c.load();
  await c.check();
  expect(c.view().phase).toBe('blocked');
  expect(api.lookup).not.toHaveBeenCalled();
  expect(api.save).not.toHaveBeenCalled();
  expect(store.read()).toEqual(reference());
});
it('backgrounding clears private state, cancels in-flight work and ignores a late committed response', async () => {
  const c = await prepared();
  let release: (value: ReturnType<typeof result>) => void = () => {};
  api.save.mockImplementation(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const work = c.save();
  await vi.waitFor(() => expect(api.save).toHaveBeenCalledTimes(1));
  const signal = api.save.mock.calls[0]![3];
  c.suspend();
  expect(signal.aborted).toBe(true);
  expect(c.view()).toMatchObject({ phase: 'review', rows: [], draft: null, history: null, canSave: false });
  release(result());
  await work;
  expect(c.view().phase).toBe('review');
  expect(store.read()).toEqual(reference());
  await c.load();
  await c.check();
  expect(c.view().canRetry).toBe(false);
});
it('suspension during load prevents a late private directory response from reopening the screen', async () => {
  let release: (value: { leads: ReturnType<typeof leadFixture>[]; hasMore: boolean }) => void = () => {};
  api.list.mockImplementation(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const c = controller(),
    work = c.load();
  await vi.waitFor(() => expect(api.list).toHaveBeenCalledTimes(1));
  c.suspend();
  release({ leads: [leadFixture()], hasMore: false });
  await work;
  expect(c.view()).toMatchObject({ phase: 'review', rows: [], draft: null });
});
it('fresh access failure clears private content and preserves any unresolved reference', async () => {
  store.write(reference());
  session.mockRejectedValue(new Error('offline'));
  const c = controller();
  await c.load();
  expect(c.view()).toMatchObject({ phase: 'unavailable', rows: [], draft: null });
  expect(store.read()).toEqual(reference());
  expect(api.context).not.toHaveBeenCalled();
});
it('searches literal raw text with explicit archive inclusion and advances only the current UUID page', async () => {
  const c = controller();
  await c.load();
  api.list.mockResolvedValue({ leads: [leadFixture()], hasMore: true });
  await c.query('001 %_ shared', true);
  expect(api.list.mock.calls.at(-1)![1]).toEqual({
    search: '001 %_ shared',
    includeLost: true,
    afterId: null,
    pageSize: 10,
  });
  api.list.mockResolvedValue({ leads: [], hasMore: false });
  await c.query('001 %_ shared', true, true);
  expect(api.list.mock.calls.at(-1)![1]).toEqual({
    search: '001 %_ shared',
    includeLost: true,
    afterId: leadFixture().id,
    pageSize: 10,
  });
  expect(c.view()).toMatchObject({ rows: [], hasMore: false, search: '001 %_ shared', includeLost: true });
  const n = api.list.mock.calls.length;
  await c.query('other', false, true);
  expect(api.list).toHaveBeenCalledTimes(n);
});
it('history paging retains exact versions and clears the editor if the current source changes between pages', async () => {
  const c = controller();
  await c.load();
  const source = leadFixture({ version: '9007199254740993' });
  api.history.mockResolvedValue({
    state: 'found',
    lead: source,
    history: [
      {
        version: '20',
        eventId: randomUUID(),
        actorId: source.updated_by,
        operationId: source.operation_id,
        at: source.updated_at,
        action: 'edit',
        before: leadFixture({ version: '19' }),
        after: leadFixture({ version: '20' }),
      },
    ],
    hasMore: true,
  });
  await c.open(source.id);
  api.history.mockResolvedValue({
    state: 'found',
    lead: { ...source, version: '9007199254740994' },
    history: [],
    hasMore: false,
  });
  await c.moreHistory();
  expect(api.history.mock.calls.at(-1)![1]).toEqual({ leadId: source.id, afterVersion: '20', pageSize: 5 });
  expect(c.view()).toMatchObject({ selected: null, draft: null, history: null, canSave: false });
  expect(c.view().message).toContain('lead changed');
});
it.each(['binding', 'epoch', 'business', 'paused'])(
  'reverifies %s before a first save, without claiming an uncertain operation or rewriting its context',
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
    expect(api.save).not.toHaveBeenCalled();
    expect(id).not.toHaveBeenCalled();
    expect(memory.size).toBe(0);
    expect(c.view()).toMatchObject({ phase: 'review', draft: null, rows: [], canSave: false });
    expect(c.view().message).toContain('No change was sent');
  },
);
it('a failed first-save proof refresh creates no pending reference and a successful refresh uses the new proof', async () => {
  const c = await prepared();
  session.mockRejectedValueOnce(new Error('expired'));
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
  expect(store.read()).toBeNull();
  expect(c.view()).toMatchObject({ phase: 'unavailable', draft: null });
  const next = await prepared(),
    fresh = { csrfToken: randomBytes(32).toString('base64url'), expiresAt: Date.now() + 60000 };
  session.mockResolvedValue(fresh);
  await next.save();
  expect(api.save.mock.calls.at(-1)![2]).toEqual(fresh);
});

it('an unresolved status reference blocks intake submission and never overwrites either slot', async () => {
  const c = await prepared(),
    statuses = createPendingLeadStateStore(storage),
    value = {
      schemaVersion: 1 as const,
      businessId: leadBusiness,
      binding,
      reference: {
        operationId: randomUUID(),
        leadId: leadFixture().id,
        expectedVersion: '1',
        recoveryEpoch: epoch,
      },
    };
  statuses.write(value);
  expect(c.view().canSave).toBe(false);
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
  expect(store.read()).toBeNull();
  expect(statuses.read()).toEqual(value);
});
it('a status reference arriving during fresh intake verification prevents dispatch before IDs are created', async () => {
  const c = await prepared(),
    statuses = createPendingLeadStateStore(storage);
  api.context.mockImplementation(async () => {
    statuses.write({
      schemaVersion: 1,
      businessId: leadBusiness,
      binding,
      reference: {
        operationId: randomUUID(),
        leadId: leadFixture().id,
        expectedVersion: '1',
        recoveryEpoch: epoch,
      },
    });
    return context();
  });
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
  expect(id).not.toHaveBeenCalled();
  expect(c.view().message).toContain('status change needs review');
});

it('confirmed status change refreshes selected source/version and list before another intake edit', async () => {
  const c = controller();
  await c.load();
  await c.open(leadFixture().id);
  const fresh = leadFixture({ version: '2', state: 'lost', lost_reason: 'Original status reason' });
  api.history.mockResolvedValue({ state: 'found', lead: fresh, history: [], hasMore: false });
  await c.statusChanged(fresh.id);
  expect(c.view()).toMatchObject({ selected: fresh, rows: [fresh], canSave: false });
  expect(c.view().message).toContain('Status change confirmed');
  expect(session).toHaveBeenCalledTimes(2);
  expect(api.context).toHaveBeenCalledTimes(2);
});
it('confirmed conversion refresh uses a new proof after child searches and retains Lost evidence and the current customer', async () => {
  const previous = leadFixture({ state: 'lost', lost_reason: 'Original Lost evidence' });
  api.history.mockResolvedValueOnce({ state: 'found', lead: previous, history: [], hasMore: false });
  const c = controller();
  await c.load();
  await c.open(previous.id);
  const proof = { csrfToken: randomBytes(32).toString('base64url'), expiresAt: Date.now() + 60000 },
    current = leadFixture({
      version: '2',
      state: 'lost',
      lost_reason: previous.lost_reason,
      customer_id: randomUUID(),
    });
  session.mockResolvedValueOnce(proof);
  api.history.mockImplementation(async (_business, _input, authorization) => {
    expect(authorization).toEqual(proof);
    return { state: 'found', lead: current, history: [], hasMore: false };
  });
  await c.conversionChanged(previous.id);
  expect(c.view()).toMatchObject({
    phase: 'ready',
    selected: current,
    rows: [current],
    canSave: false,
    draft: { customerId: current.customer_id },
  });
  expect(c.view().message).toContain('Conversion confirmed.');
  expect(c.view().message).not.toContain('Status change');
  expect(session).toHaveBeenCalledTimes(2);
  expect(api.save).not.toHaveBeenCalled();
  expect(id).not.toHaveBeenCalled();
});
it.each(['business', 'binding', 'epoch', 'paused'] as const)(
  'a changed %s during post-conversion refresh clears old details without fetching or rebasing them',
  async (kind) => {
    const c = controller();
    await c.load();
    await c.open(leadFixture().id);
    const next =
      kind === 'business'
        ? { ...context(), context: { ...context().context, businessId: randomUUID() } }
        : kind === 'binding'
          ? { ...context(), binding: randomBytes(32).toString('base64url') }
          : kind === 'epoch'
            ? { ...context(), context: { ...context().context, recoveryEpoch: randomUUID() } }
            : {
                binding,
                context: {
                  schemaVersion: 1 as const,
                  businessId: leadBusiness,
                  writeState: 'paused' as const,
                  recoveryEpoch: null,
                },
              };
    api.context.mockResolvedValueOnce(next);
    await c.conversionChanged(leadFixture().id);
    expect(api.history).toHaveBeenCalledTimes(1);
    expect(c.view()).toMatchObject({
      phase: 'unavailable',
      selected: null,
      draft: null,
      rows: [],
      canSave: false,
    });
    expect(api.save).not.toHaveBeenCalled();
    expect(id).not.toHaveBeenCalled();
  },
);

it('an intake retry rechecks a pending status reference without replacing either original', async () => {
  const c = await prepared();
  api.save.mockRejectedValue(new LeadClientError('unknown'));
  await c.save();
  const original = store.read(),
    statuses = createPendingLeadStateStore(storage);
  statuses.write({
    schemaVersion: 1,
    businessId: leadBusiness,
    binding,
    reference: {
      operationId: randomUUID(),
      leadId: leadFixture().id,
      expectedVersion: '1',
      recoveryEpoch: epoch,
    },
  });
  await c.check();
  expect(c.view().canRetry).toBe(false);
  await c.retry();
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(store.read()).toEqual(original);
  expect(statuses.read()).not.toBeNull();
});

it('a retained or unreadable address reference blocks new work without replacing either slot', async () => {
  const addresses = createPendingLeadAddressStore(storage),
    value = {
      schemaVersion: 1 as const,
      businessId: leadBusiness,
      binding,
      reference: {
        operationId: randomUUID(),
        leadId: newLeadId,
        leadAddressId: randomUUID(),
        expectedVersion: '0',
        recoveryEpoch: epoch,
      },
    };
  addresses.write(value);
  const c = controller();
  await c.load();
  expect(c.view().canSave).toBe(false);
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
  expect(id).not.toHaveBeenCalled();
  expect(addresses.read()).toEqual(value);
  expect(store.read()).toBeNull();
  addresses.clear(value);
  storage.getItem.mockImplementation((k) =>
    k === 'crest.lead-address.pending-reference.v1' ? '{' : (memory.get(k) ?? null),
  );
  await c.load();
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
  expect(id).not.toHaveBeenCalled();
});
it('an address reference arriving during authority blocks dispatch before IDs; original committed lookup stays available', async () => {
  const c = await prepared(),
    addresses = createPendingLeadAddressStore(storage),
    value = {
      schemaVersion: 1 as const,
      businessId: leadBusiness,
      binding,
      reference: {
        operationId: randomUUID(),
        leadId: newLeadId,
        leadAddressId: randomUUID(),
        expectedVersion: '0',
        recoveryEpoch: epoch,
      },
    };
  api.context.mockImplementation(async () => {
    addresses.write(value);
    return context();
  });
  await c.save();
  expect(api.save).not.toHaveBeenCalled();
  expect(id).not.toHaveBeenCalled();
  expect(store.read()).toBeNull();
  api.context.mockResolvedValue(context());
  store.write(reference());
  api.lookup.mockResolvedValue(result());
  await c.load();
  await c.check();
  expect(store.read()).toBeNull();
  expect(addresses.read()).toEqual(value);
  expect(api.save).not.toHaveBeenCalled();
});
it('a new address reference blocks uncertain retry while retaining the original save reference', async () => {
  const c = await prepared();
  api.save.mockRejectedValue(new LeadClientError('unknown'));
  await c.save();
  const addresses = createPendingLeadAddressStore(storage),
    value = {
      schemaVersion: 1 as const,
      businessId: leadBusiness,
      binding,
      reference: {
        operationId: randomUUID(),
        leadId: newLeadId,
        leadAddressId: randomUUID(),
        expectedVersion: '0',
        recoveryEpoch: epoch,
      },
    };
  addresses.write(value);
  await c.check();
  expect(c.view().canRetry).toBe(false);
  await c.retry();
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(store.read()).toEqual(reference());
  expect(addresses.read()).toEqual(value);
});

it.each(['pending', 'unreadable'] as const)(
  'blocks a %s conversion reference before sibling mutation',
  async (which) => {
    const c = await prepared();
    conversionRead.mockImplementation(() => {
      if (which === 'unreadable') throw new Error('reference unavailable');
      return { original: 'conversion pending' };
    });
    await c.save();
    expect(c.view().canSave).toBe(false);
    expect(api.save).not.toHaveBeenCalled();
  },
);

it('restores only the explicit directory inclusion scope after private clearing', async () => {
  const c = controller();
  await c.load(true);
  expect(api.list.mock.calls.at(-1)![1]).toMatchObject({ includeLost: true, search: '', afterId: null });
  expect(c.view()).toMatchObject({ phase: 'ready', includeLost: true, selected: null, draft: null });
  c.suspend();
  await c.load(true);
  expect(c.view()).toMatchObject({ phase: 'ready', includeLost: true });
  expect(api.save).not.toHaveBeenCalled();
});
it('does not let a restored directory flag bypass an unresolved original save', async () => {
  const c = await prepared();
  api.save.mockRejectedValue(Error('network'));
  await c.save();
  const retained = store.read(),
    reads = api.list.mock.calls.length;
  expect(retained).not.toBeNull();
  await c.load(true);
  expect(c.view()).toMatchObject({ phase: 'pending', canSave: false });
  expect(store.read()).toEqual(retained);
  expect(api.list).toHaveBeenCalledTimes(reads);
  expect(api.lookup).not.toHaveBeenCalled();
});

it.each([
  'active',
  'archived',
  'missing',
  'wrong business',
  'different record',
  'context',
  'sign-in',
  'pending',
])('opens a customer-linked inquiry with %s contact facts', async (state) => {
  const customerId = randomUUID();
  const customer = customerFixture({
    id: state === 'different record' ? randomUUID() : customerId,
    business_id: state === 'wrong business' ? randomUUID() : leadBusiness,
    archived_at: state === 'archived' ? new Date().toISOString() : null,
    phone_raw: '+12025550123',
    email_raw: 'example@example.test',
    notes: 'Do not copy private notes',
    outreach_opt_out: true,
  });
  const customerHistory = vi
    .fn<typeof customers.history>()
    .mockResolvedValue(
      state === 'missing' ? { state: 'absent' } : { state: 'found', customer, history: [], hasMore: false },
    );
  if (state === 'pending') store.write(reference());
  if (state === 'context' || state === 'sign-in') {
    const next = context();
    if (state === 'context') next.context.recoveryEpoch = randomUUID();
    else next.binding = randomBytes(32).toString('base64url');
    api.context.mockResolvedValueOnce(context()).mockResolvedValueOnce(next);
  }
  const c = createLeadEditorController({
    conversionStore: { read: conversionRead },
    addressStore: createPendingLeadAddressStore(storage),
    vehicleStore: createPendingLeadVehicleStore(storage),
    store,
    statusStore: createPendingLeadStateStore(storage),
    api,
    session,
    id,
    change: vi.fn(),
    customerHistory,
  });
  await c.load(false, customerId);
  if (state === 'active') {
    expect(c.view().draft).toEqual({
      ...emptyLeadDraft,
      label: customer.display_name,
      phone: customer.phone_raw,
      email: customer.email_raw,
      customerId,
    });
    expect(c.view().message).toContain('opted out');
    expect(c.view().selected).toBeNull();
    expect(c.view().canSave).toBe(true);
  } else expect(c.view().draft).toBeNull();
  if (state === 'pending') {
    expect(customerHistory).not.toHaveBeenCalled();
    expect(store.read()).toEqual(reference());
  }
  expect(api.save).not.toHaveBeenCalled();
});
