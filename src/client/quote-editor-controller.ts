import { authentication } from './authentication';
import type { Proof } from './authentication';
import { quotes, QuoteClientError } from './quotes';
import { customers } from './customers';
import { customerUuid } from '../customer/customer-contract';
import type { Customer } from '../customer/customer-contract';
import { leads } from './leads';
import { vehicles } from './vehicles';
import { services } from './services';
import { addresses } from './customer-addresses';
import type {
  QuoteSave,
  QuoteCommitted,
  StoredQuoteFamily,
  StoredQuoteRevision,
} from '../commercial/quote-storage-contract';
import { quoteId, quoteBodyLimit, parseQuoteCommitted } from '../commercial/quote-storage-contract';
import { prepareVersionedQuoteContent as prepareQuoteContent } from '../commercial/quote-review-content';
import { parseQuoteReviewCommitted } from '../commercial/quote-review-contract';
import type { QuoteReviewCommitted } from '../commercial/quote-review-contract';
import { parseQuoteCommercialCommitted } from '../commercial/quote-commercial-contract';
import type { QuoteCommercialCommitted } from '../commercial/quote-commercial-contract';
import { quoteDraftAuditBytes, quoteDraftAuditLimit } from '../commercial/quote-draft-budget';
import {
  copyQuoteDraft,
  draftFromQuote,
  emptyQuoteDraft,
  emptyQuoteLine,
  parseQuoteDraft,
  quoteDraftChanged,
  quoteDraftIssue,
  quoteLocationFromAddress,
} from './quote-draft';
import type { QuoteDraft } from './quote-draft';
import { pendingQuote, PendingQuoteError } from './pending-quote-edit';
import type { PendingQuote, createPendingQuoteStore } from './pending-quote-edit';
type Row = Readonly<{ family: StoredQuoteFamily; revision: StoredQuoteRevision }>;
type DirectoryRow = Awaited<ReturnType<typeof quotes.list>>['quotes'][number];
type Snapshot = Awaited<ReturnType<typeof quotes.context>>;
type History = Exclude<Awaited<ReturnType<typeof quotes.history>>, { state: 'absent' }>;
type AddressRows = Awaited<ReturnType<typeof addresses.list>>['addresses'];
type CustomerRows = Awaited<ReturnType<typeof customers.list>>['customers'];
type LeadRows = Awaited<ReturnType<typeof leads.list>>['leads'];
type VehicleRows = Awaited<ReturnType<typeof vehicles.list>>['vehicles'];
type ServiceRows = Awaited<ReturnType<typeof services.list>>['services'];
export type QuoteEditorView = Readonly<{
  phase: 'loading' | 'ready' | 'pending' | 'review' | 'unavailable' | 'blocked';
  message: string;
  busy: boolean;
  rows: readonly DirectoryRow[];
  hasMore: boolean;
  search: string;
  selected: Row | null;
  draft: QuoteDraft | null;
  dirty: boolean;
  draftIssue: string;
  history: History | null;
  canSave: boolean;
  canRetry: boolean;
  reference: string;
  writesPaused: boolean;
  reviewAvailable: boolean;
  commercialAvailable: boolean;
  addressRows: AddressRows;
  moreAddresses: boolean;
  addressesLoaded: boolean;
  customerRows: CustomerRows;
  leadRows: LeadRows;
  vehicleRows: VehicleRows;
  serviceRows: ServiceRows;
  customerSearch: string;
  leadSearch: string;
  vehicleSearch: string;
  serviceSearch: string;
  moreCustomers: boolean;
  moreLeads: boolean;
  moreVehicles: boolean;
  moreServices: boolean;
}>;
export const initialQuoteEditorView: QuoteEditorView = Object.freeze({
  phase: 'loading',
  message: 'Checking quote access…',
  busy: true,
  rows: Object.freeze([]),
  hasMore: false,
  search: '',
  selected: null,
  draft: null,
  dirty: false,
  draftIssue: '',
  history: null,
  canSave: false,
  canRetry: false,
  reference: '',
  writesPaused: true,
  reviewAvailable: false,
  commercialAvailable: false,
  addressRows: Object.freeze([]),
  moreAddresses: false,
  addressesLoaded: false,
  customerRows: Object.freeze([]),
  leadRows: Object.freeze([]),
  vehicleRows: Object.freeze([]),
  serviceRows: Object.freeze([]),
  customerSearch: '',
  leadSearch: '',
  vehicleSearch: '',
  serviceSearch: '',
  moreCustomers: false,
  moreLeads: false,
  moreVehicles: false,
  moreServices: false,
});
type Dependencies = {
  returnToDraft?: (businessId: string) => boolean;
  store: ReturnType<typeof createPendingQuoteStore>;
  change: (view: QuoteEditorView) => void;
  api?: Pick<typeof quotes, 'context' | 'list' | 'history' | 'save' | 'lookup'>;
  session?: typeof authentication.session;
  customerApi?: typeof customers;
  leadApi?: typeof leads;
  addressApi?: typeof addresses;
  vehicleApi?: typeof vehicles;
  serviceApi?: typeof services;
  id?: () => string;
  timezone?: () => string;
  blocked?: () => boolean;
  readOnly?: () => boolean;
};
export function createQuoteEditorController(deps: Dependencies) {
  const api = deps.api ?? quotes,
    session = deps.session ?? authentication.session,
    customerApi = deps.customerApi ?? customers,
    leadApi = deps.leadApi ?? leads,
    addressApi = deps.addressApi ?? addresses,
    vehicleApi = deps.vehicleApi ?? vehicles,
    serviceApi = deps.serviceApi ?? services,
    id = deps.id ?? (() => crypto.randomUUID()),
    timezone = deps.timezone ?? (() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  let alive = true,
    active: AbortController | null = null,
    proof: Proof | null = null,
    snapshot: Snapshot | null = null,
    pending: PendingQuote | null = null,
    original: QuoteSave | null = null;
  let phase: QuoteEditorView['phase'] = 'loading',
    message = initialQuoteEditorView.message,
    rows: readonly DirectoryRow[] = [],
    hasMore = false,
    search = '',
    selected: Row | null = null,
    draft: QuoteDraft | null = null,
    history: History | null = null,
    canRetry = false;
  let prefilledDraft: QuoteDraft | null = null;
  let addressRows: AddressRows = [],
    moreAddresses = false,
    addressesLoaded = false;
  let leadRows: LeadRows = [],
    leadSearch = '',
    moreLeads = false;
  let customerRows: CustomerRows = [],
    vehicleRows: VehicleRows = [],
    serviceRows: ServiceRows = [],
    customerSearch = '',
    vehicleSearch = '',
    serviceSearch = '',
    moreCustomers = false,
    moreVehicles = false,
    moreServices = false;
  const clearChoices = () => {
    prefilledDraft = null;
    addressRows = [];
    moreAddresses = false;
    addressesLoaded = false;
    leadRows = [];
    leadSearch = '';
    moreLeads = false;
    customerRows = [];
    vehicleRows = [];
    serviceRows = [];
    customerSearch = '';
    vehicleSearch = '';
    serviceSearch = '';
    moreCustomers = false;
    moreVehicles = false;
    moreServices = false;
  };
  const clearPrivate = () => {
    proof = null;
    snapshot = null;
    rows = [];
    hasMore = false;
    search = '';
    selected = null;
    draft = null;
    history = null;
    original = null;
    canRetry = false;
    clearChoices();
  };
  function draftIssue() {
    if (!draft) return '';
    const issue = quoteDraftIssue(draft);
    if (issue) return issue;
    const placeholder = '00000000-0000-0000-0000-000000000000',
      body = {
        schemaVersion: 1,
        operationId: placeholder,
        familyId: placeholder,
        revisionId: placeholder,
        expectedFamilyVersion: selected?.family.version ?? '0',
        expectedRevisionVersion: selected?.revision.version ?? '0',
        recoveryEpoch: placeholder,
        content: parseQuoteDraft(draft),
      };
    if (new TextEncoder().encode(JSON.stringify(body)).byteLength > quoteBodyLimit)
      return 'This quote is too large to send. Shorten the scope or split the proposed work before saving.';
    return quoteDraftAuditBytes(prepareQuoteContent(body.content), selected?.revision ?? null) >
      quoteDraftAuditLimit
      ? 'This quote exceeds the supported retained-history size. Shorten its scope before saving; the draft remains on this page.'
      : '';
  }
  const changed = () =>
    draft !== null &&
    quoteDraftChanged(
      draft,
      selected ? draftFromQuote(selected.revision) : (prefilledDraft ?? emptyQuoteDraft(draft.timezone)),
    );
  const view = (): QuoteEditorView => {
    const dirty = phase === 'ready' && changed();
    return Object.freeze({
      phase,
      message,
      busy: !!active,
      reviewAvailable: snapshot?.reviewAvailable === true,
      commercialAvailable: snapshot?.commercialAvailable === true,
      rows: phase === 'ready' ? rows : Object.freeze([]),
      hasMore: phase === 'ready' && hasMore,
      search: phase === 'ready' ? search : '',
      selected: phase === 'ready' ? selected : null,
      draft: phase === 'ready' ? draft : null,
      dirty,
      draftIssue: phase === 'ready' ? draftIssue() : '',
      history: phase === 'ready' ? history : null,
      canSave:
        !active &&
        !deps.blocked?.() &&
        !deps.readOnly?.() &&
        phase === 'ready' &&
        snapshot?.context.writeState === 'ready' &&
        draft !== null &&
        (!selected || ['Draft', 'Ready for Review'].includes(selected.revision.state)) &&
        draftIssue() === '' &&
        (!selected || dirty),
      canRetry: !active && canRetry,
      reference:
        phase === 'pending' && snapshot?.context.businessId === pending?.businessId
          ? (pending?.reference.operationId ?? '')
          : '',
      writesPaused: snapshot?.context.writeState !== 'ready',
      addressRows: phase === 'ready' ? addressRows : [],
      moreAddresses: phase === 'ready' && moreAddresses,
      addressesLoaded: phase === 'ready' && addressesLoaded,
      customerRows: phase === 'ready' ? customerRows : [],
      leadRows: phase === 'ready' ? leadRows : [],
      vehicleRows: phase === 'ready' ? vehicleRows : [],
      serviceRows: phase === 'ready' ? serviceRows : [],
      customerSearch: phase === 'ready' ? customerSearch : '',
      leadSearch: phase === 'ready' ? leadSearch : '',
      vehicleSearch: phase === 'ready' ? vehicleSearch : '',
      serviceSearch: phase === 'ready' ? serviceSearch : '',
      moreCustomers: phase === 'ready' && moreCustomers,
      moreLeads: phase === 'ready' && moreLeads,
      moreVehicles: phase === 'ready' && moreVehicles,
      moreServices: phase === 'ready' && moreServices,
    });
  };
  const emit = () => {
      if (alive) deps.change(view());
    },
    live = (signal: AbortSignal) => {
      if (!alive || signal.aborted || active?.signal !== signal) throw Error();
    };
  async function fresh(signal: AbortSignal) {
    const nextProof = await session(signal);
    live(signal);
    const next = await api.context(nextProof, signal);
    live(signal);
    proof = nextProof;
    snapshot = next;
  }
  const sameContext = (before: Snapshot) =>
    !!snapshot &&
    snapshot.context.businessId === before.context.businessId &&
    snapshot.binding === before.binding &&
    snapshot.context.recoveryEpoch === before.context.recoveryEpoch &&
    snapshot.context.writeState === before.context.writeState;
  const retain = (value: string) => {
    phase = 'pending';
    message = value;
    canRetry = false;
    rows = [];
    hasMore = false;
    selected = null;
    draft = null;
    history = null;
    search = '';
    clearChoices();
  };
  const eligible = () =>
    !!pending &&
    !!original &&
    !!snapshot &&
    snapshot.context.businessId === pending.businessId &&
    snapshot.binding === pending.binding &&
    snapshot.context.writeState === 'ready' &&
    snapshot.context.recoveryEpoch === pending.reference.recoveryEpoch &&
    (
      [
        'operationId',
        'recoveryEpoch',
        'familyId',
        'revisionId',
        'expectedFamilyVersion',
        'expectedRevisionVersion',
      ] as const
    ).every((key) => original![key] === pending!.reference[key]);
  async function run(work: (signal: AbortSignal) => Promise<void>, failure: (error: unknown) => void) {
    if (!alive || active) return;
    const controller = new AbortController();
    active = controller;
    emit();
    try {
      await work(controller.signal);
    } catch (error) {
      if (alive && active === controller && !controller.signal.aborted) failure(error);
    } finally {
      if (active === controller) {
        active = null;
        emit();
      }
    }
  }
  function newDraft() {
    const blank = emptyQuoteDraft(timezone());
    return snapshot?.reviewAvailable ? { ...blank, contentSchemaVersion: 2 as const } : blank;
  }
  function withCustomer(value: QuoteDraft, customer: Customer): QuoteDraft {
    return {
      ...value,
      customerId: customer.id,
      leadId: null,
      recipientName: customer.display_name,
      phone: customer.phone_raw ?? '',
      email: customer.email_raw ?? '',
    };
  }
  async function prefillCustomerQuote(customerId: string, before: Snapshot, signal: AbortSignal) {
    if (deps.blocked?.()) return;
    const businessId = before.context.businessId;
    const result = await customerApi.history(
      businessId,
      { customerId, afterVersion: '0', pageSize: 1 },
      proof!,
      signal,
    );
    live(signal);
    // Recheck the quote boundary after fetching customer context.
    snapshot = await api.context(proof!, signal);
    live(signal);
    if (!sameContext(before)) throw Error('Quote context changed');
    if (deps.blocked?.()) return;
    if (
      result.state === 'absent' ||
      result.customer.id !== customerId ||
      result.customer.business_id !== businessId ||
      result.customer.archived_at !== null
    ) {
      message =
        'This customer is unavailable for a new quote. Choose a current customer from the quote editor.';
      return;
    }
    prefilledDraft = withCustomer(newDraft(), result.customer);
    draft = prefilledDraft;
    message = 'Customer details are ready. Add the work and amounts, then save your quote draft.';
  }
  const load = (customerId?: string) =>
    run(
      async (signal) => {
        clearPrivate();
        phase = 'loading';
        message = 'Checking quote access…';
        emit();
        pending = deps.store.read();
        await fresh(signal);
        const before = snapshot!;
        if (pending) {
          if (pending.businessId !== before.context.businessId) {
            phase = 'blocked';
            message =
              'A pending quote save belongs to another business. Its reference has been kept for review.';
            return;
          }
          retain('A pending quote save was found. Check its status before another edit.');
          return;
        }
        const result = await api.list(
          before.context.businessId,
          { search: '', afterId: null, pageSize: 25 },
          proof!,
          signal,
        );
        live(signal);
        rows = result.quotes;
        hasMore = result.hasMore;
        message =
          before.context.writeState === 'ready'
            ? 'Open a saved draft or start a new quote.'
            : 'Quote changes are paused. Saved drafts remain available for review.';
        if (before.context.writeState === 'ready' && customerUuid(customerId))
          await prefillCustomerQuote(customerId, before, signal);
        phase = 'ready';
      },
      (error) => {
        clearPrivate();
        phase = error instanceof PendingQuoteError ? 'blocked' : 'unavailable';
        message =
          error instanceof PendingQuoteError
            ? 'The pending quote reference cannot be read. Editing is blocked to protect it.'
            : 'Quote access could not be verified. Sign in or check again; any pending reference has been kept.';
      },
    );
  const query = (value: string, more = false) => {
    if (
      phase !== 'ready' ||
      !snapshot ||
      !proof ||
      typeof value !== 'string' ||
      [...value].length > 200 ||
      (more && (!hasMore || value !== search))
    )
      return Promise.resolve();
    const context = snapshot,
      authorization = proof,
      after = more ? (rows.at(-1)?.family.id ?? null) : null;
    return run(
      async (signal) => {
        selected = null;
        draft = null;
        history = null;
        clearChoices();
        rows = [];
        hasMore = false;
        emit();
        const result = await api.list(
          context.context.businessId,
          { search: value, afterId: after, pageSize: 25 },
          authorization,
          signal,
        );
        live(signal);
        rows = result.quotes;
        hasMore = result.hasMore;
        search = value;
        message = more ? 'Showing the next quote page.' : 'Quote search complete.';
      },
      () => {
        clearPrivate();
        phase = 'unavailable';
        message = 'Quote search could not be verified. Load saved quotes again.';
      },
    );
  };
  const open = (familyId: string) => {
    if (phase !== 'ready' || !snapshot || !proof || !quoteId(familyId)) return Promise.resolve();
    const context = snapshot,
      authorization = proof,
      entry = rows.find((row) => row.family.id === familyId);
    if (!entry) return Promise.resolve();
    if (entry.revision.kind === 'amendment') {
      selected = null;
      draft = null;
      history = null;
      message =
        'This saved amendment opens in the amendment workspace; the initial-quote editor cannot modify it.';
      emit();
      return Promise.resolve();
    }
    return run(
      async (signal) => {
        selected = null;
        draft = null;
        history = null;
        clearChoices();
        emit();
        const result = await api.history(
          context.context.businessId,
          { familyId, revisionId: entry.revision.id, afterVersion: '0', pageSize: 5 },
          authorization,
          signal,
        );
        live(signal);
        if ('state' in result) {
          message = 'This draft was not found. Reload the quote directory before editing.';
          return;
        }
        if (
          result.family.version !== entry.family.version ||
          result.revision.version !== entry.revision.version
        ) {
          message = 'This quote changed since the directory was loaded. Reload saved quotes before editing.';
          return;
        }
        selected = Object.freeze({ family: result.family, revision: result.revision });
        draft = draftFromQuote(result.revision);
        history = result;
        message = ['Draft', 'Ready for Review'].includes(result.revision.state)
          ? 'Showing the saved Draft and retained history. Saving does not send or approve it.'
          : 'Showing the retained ' +
            result.revision.state.toLowerCase() +
            ' quote and its immutable history.';
      },
      () => {
        clearPrivate();
        phase = 'unavailable';
        message = 'The quote details could not be verified. Load saved quotes again.';
      },
    );
  };
  const openRevision = (familyId: string, revisionId: string) => {
    if (phase !== 'ready' || !snapshot || !quoteId(familyId) || !quoteId(revisionId) || active)
      return Promise.resolve();
    const source =
      selected?.family.id === familyId ? selected : rows.find((row) => row.family.id === familyId);
    if (!source) return Promise.resolve();
    const before = snapshot;
    return run(
      async (signal) => {
        selected = null;
        draft = null;
        history = null;
        clearChoices();
        emit();
        await fresh(signal);
        if (!sameContext(before)) throw Error();
        const result = await api.history(
          before.context.businessId,
          { familyId, revisionId, afterVersion: '0', pageSize: 5 },
          proof!,
          signal,
        );
        live(signal);
        if (
          'state' in result ||
          result.family.id !== familyId ||
          result.revision.id !== revisionId ||
          result.family.version !== source.family.version ||
          !['Sent', 'Accepted', 'Superseded'].includes(result.revision.state)
        )
          throw Error();
        selected = Object.freeze({ family: result.family, revision: result.revision });
        draft = draftFromQuote(result.revision);
        history = result;
        message =
          'Showing the retained ' + result.revision.state.toLowerCase() + ' offer and its immutable history.';
      },
      () => {
        clearPrivate();
        phase = 'unavailable';
        message =
          'The referenced offer changed or could not be verified. Reload saved quotes before continuing.';
      },
    );
  };
  const openAfterRecordedAction = (
    input: QuoteReviewCommitted | QuoteCommercialCommitted,
    kind: 'review' | 'commercial',
  ) => {
    if (!snapshot || !selected || active || phase !== 'ready') return Promise.resolve();
    const before = snapshot,
      source = selected;
    let receipt: QuoteReviewCommitted | QuoteCommercialCommitted;
    try {
      receipt =
        kind === 'review'
          ? parseQuoteReviewCommitted(input, before.context.businessId, input.operationId)
          : parseQuoteCommercialCommitted(input, before.context.businessId, input.operationId);
      const r = receipt.receipt;
      const prior =
          BigInt(r.familyVersion) === BigInt(source.family.version) + 1n &&
          BigInt(r.revisionVersion) === BigInt(source.revision.version) + 1n,
        current = r.familyVersion === source.family.version && r.revisionVersion === source.revision.version;
      if (
        r.familyId !== source.family.id ||
        r.revisionId !== source.revision.id ||
        (!prior && !current) ||
        r.contentVersion !== source.revision.content_version ||
        r.contentHash !== source.revision.content_hash
      )
        throw Error();
    } catch {
      clearPrivate();
      phase = 'unavailable';
      message =
        kind === 'review'
          ? 'The review result did not match the selected quote. Reload before continuing.'
          : 'The sharing or acceptance result did not match this quote. Reload before continuing.';
      emit();
      return Promise.resolve();
    }
    return run(
      async (signal) => {
        selected = null;
        draft = null;
        history = null;
        clearChoices();
        emit();
        await fresh(signal);
        if (!sameContext(before)) throw Error();
        const r = receipt.receipt,
          result = await api.history(
            before.context.businessId,
            { familyId: r.familyId, revisionId: r.revisionId, afterVersion: '0', pageSize: 5 },
            proof!,
            signal,
          );
        live(signal);
        if (
          'state' in result ||
          result.family.id !== r.familyId ||
          result.revision.id !== r.revisionId ||
          result.family.version !== r.familyVersion ||
          result.revision.version !== r.revisionVersion ||
          result.revision.content_version !== r.contentVersion ||
          result.revision.content_hash !== r.contentHash ||
          (kind === 'commercial' &&
            result.revision.state !== (receipt.receipt.action === 'accept' ? 'Accepted' : 'Sent'))
        )
          throw Error();
        selected = Object.freeze({ family: result.family, revision: result.revision });
        // A valid older offer can be accepted while a newer Draft is current. Keep
        // the directory on its genuine current revision, not the historical selection.
        rows = rows.flatMap((row) =>
          row.family.id !== r.familyId
            ? [row]
            : result.family.current_revision_id === result.revision.id
              ? [selected!]
              : row.revision.id === result.family.current_revision_id
                ? [Object.freeze({ family: result.family, revision: row.revision })]
                : [],
        );
        draft = draftFromQuote(result.revision);
        history = result;
        message =
          kind === 'review'
            ? 'The review action is confirmed and the saved quote has been reloaded.'
            : 'The sharing or acceptance action is confirmed and the saved quote has been reloaded.';
      },
      () => {
        clearPrivate();
        phase = 'unavailable';
        message =
          kind === 'review'
            ? 'The review action was confirmed, but the current quote could not be reverified. Reload saved quotes before continuing.'
            : 'The sharing or acceptance action was confirmed, but current saved facts could not be reverified. Reload quotes before continuing.';
      },
    );
  };
  const openAfterReview = (input: QuoteReviewCommitted) => openAfterRecordedAction(input, 'review');
  const openAfterCommercial = (input: QuoteCommercialCommitted) =>
    openAfterRecordedAction(input, 'commercial');
  const openAfterReplacement = (input: QuoteCommitted) => {
    if (!snapshot || !selected || active || phase !== 'ready') return Promise.resolve();
    const before = snapshot,
      source = selected;
    let committed: QuoteCommitted;
    try {
      committed = parseQuoteCommitted(input, before.context.businessId, input.operationId);
      const r = committed.receipt;
      const prior =
        source.revision.state === 'Sent' &&
        source.family.current_revision_id === source.revision.id &&
        r.revisionId !== source.revision.id &&
        BigInt(r.familyVersion) === BigInt(source.family.version) + 1n;
      const current =
        source.revision.state === 'Draft' &&
        source.family.current_revision_id === r.revisionId &&
        source.revision.id === r.revisionId &&
        source.family.version === r.familyVersion &&
        source.revision.version === '1' &&
        source.revision.content_version === '1' &&
        source.revision.content_hash === r.contentHash &&
        BigInt(source.revision.sequence) > 1n;
      if (
        r.schemaVersion !== 2 ||
        r.familyId !== source.family.id ||
        r.revisionVersion !== '1' ||
        r.contentVersion !== '1' ||
        (!prior && !current)
      )
        throw Error();
    } catch {
      clearPrivate();
      phase = 'unavailable';
      message = 'The replacement result did not match the selected quote. Reload before continuing.';
      emit();
      return Promise.resolve();
    }
    return run(
      async (signal) => {
        selected = null;
        draft = null;
        history = null;
        clearChoices();
        emit();
        await fresh(signal);
        if (!sameContext(before)) throw Error();
        const r = committed.receipt,
          result = await api.history(
            before.context.businessId,
            { familyId: r.familyId, revisionId: r.revisionId, afterVersion: '0', pageSize: 5 },
            proof!,
            signal,
          );
        live(signal);
        if (
          'state' in result ||
          result.family.id !== r.familyId ||
          result.family.current_revision_id !== r.revisionId ||
          result.family.version !== r.familyVersion ||
          result.revision.id !== r.revisionId ||
          result.revision.version !== '1' ||
          result.revision.content_version !== '1' ||
          result.revision.content_hash !== r.contentHash ||
          result.revision.state !== 'Draft' ||
          BigInt(result.revision.sequence) <= 1n ||
          (source.revision.id !== r.revisionId &&
            BigInt(result.revision.sequence) !== BigInt(source.revision.sequence) + 1n)
        )
          throw Error();
        selected = Object.freeze({ family: result.family, revision: result.revision });
        rows = rows.map((row) => (row.family.id === r.familyId ? selected! : row));
        draft = draftFromQuote(result.revision);
        history = result;
        message =
          'The replacement Draft is confirmed and reloaded. The earlier shared offer remains valid until actual sharing of this replacement.';
      },
      () => {
        clearPrivate();
        phase = 'unavailable';
        message =
          'The replacement was confirmed, but its current Draft could not be reverified. Reload saved quotes before continuing.';
      },
    );
  };
  const moreHistory = () => {
    if (phase !== 'ready' || !snapshot || !proof || !selected || !history?.hasMore) return Promise.resolve();
    const context = snapshot,
      authorization = proof,
      source = selected,
      after = history.history.at(-1)?.revision;
    if (!after) return Promise.resolve();
    return run(
      async (signal) => {
        history = null;
        emit();
        const result = await api.history(
          context.context.businessId,
          { familyId: source.family.id, revisionId: source.revision.id, afterVersion: after, pageSize: 5 },
          authorization,
          signal,
        );
        live(signal);
        if (
          'state' in result ||
          result.family.version !== source.family.version ||
          result.revision.version !== source.revision.version
        ) {
          selected = null;
          draft = null;
          message = 'The quote changed while history was loading. Open its current version before editing.';
          return;
        }
        history = result;
        message = 'Showing the next retained history page.';
      },
      () => {
        clearPrivate();
        phase = 'unavailable';
        message = 'Quote history could not be verified. Load saved quotes again.';
      },
    );
  };

  // An acknowledged save and a read of the current draft are separate facts.
  // Clear the original reference only through finish(). If another device
  // edited the quote, keep the receipt confirmed without rebasing the editor.
  async function finishDraft(result: Awaited<ReturnType<typeof quotes.save>>, signal: AbortSignal) {
    const before = snapshot,
      authorization = proof;
    finish(result);
    if (
      result.state !== 'committed' ||
      pending ||
      !before ||
      !authorization ||
      !deps.returnToDraft?.(before.context.businessId)
    )
      return;
    phase = 'loading';
    message = 'Quote saved. Checking the recorded draft…';
    emit();
    try {
      const r = result.receipt,
        businessId = before.context.businessId;
      const [directory, saved] = await Promise.all([
        api.list(businessId, { search: '', afterId: null, pageSize: 25 }, authorization, signal),
        api.history(
          businessId,
          { familyId: r.familyId, revisionId: r.revisionId, afterVersion: '0', pageSize: 5 },
          authorization,
          signal,
        ),
      ]);
      live(signal);
      const verified = await api.context(authorization, signal);
      live(signal);
      const entry = directory.quotes.find((value) => value.family.id === r.familyId);
      snapshot = verified;
      if (
        !sameContext(before) ||
        !deps.returnToDraft(businessId) ||
        deps.store.read() ||
        'state' in saved ||
        saved.businessId !== businessId ||
        saved.family.id !== r.familyId ||
        saved.family.current_revision_id !== r.revisionId ||
        saved.family.version !== r.familyVersion ||
        saved.revision.id !== r.revisionId ||
        saved.revision.version !== r.revisionVersion ||
        saved.revision.content_version !== r.contentVersion ||
        saved.revision.content_hash !== r.contentHash ||
        saved.revision.state !== 'Draft' ||
        (entry &&
          (entry.family.version !== r.familyVersion ||
            entry.revision.id !== r.revisionId ||
            entry.revision.version !== r.revisionVersion ||
            entry.revision.content_hash !== r.contentHash))
      )
        throw Error('QUOTE_CHANGED');
      proof = authorization;
      selected = Object.freeze({ family: saved.family, revision: saved.revision });
      rows = directory.quotes;
      hasMore = directory.hasMore;
      draft = draftFromQuote(saved.revision);
      history = saved;
      phase = 'ready';
      message = 'Quote draft saved and verified.';
    } catch {
      live(signal);
      clearPrivate();
      phase = 'review';
      message = 'Your save is confirmed. Load saved quotes to check the latest revision.';
    }
  }
  function finish(result: Awaited<ReturnType<typeof quotes.save>>, lookup = false) {
    if (!pending) throw Error();
    if (result.state === 'unchanged') {
      original = null;
      retain(
        'The server reported no change without an operation receipt. Keep this reference for explicit interrupted-save review.',
      );
      return;
    }
    if (result.state === 'conflict' && result.reason === 'operation') {
      original = null;
      retain(
        'The quote save reference conflicts with a recorded request. Keep it for review; no replacement will be sent.',
      );
      return;
    }
    try {
      deps.store.clear(pending);
    } catch {
      retain(
        result.state === 'committed'
          ? 'The save is confirmed, but its reference could not be cleared. Check the original save before another edit.'
          : 'No change was saved, but its reference could not be cleared. Check the original save before another edit.',
      );
      return;
    }
    pending = null;
    clearPrivate();
    phase = 'review';
    message =
      result.state === 'committed'
        ? lookup
          ? 'The original quote save is confirmed. Load saved quotes to review it.'
          : 'Quote draft saved. Load saved quotes to verify the recorded result.'
        : 'The quote changed or its IDs are already in use. Reload saved quotes and review before editing again.';
  }
  const check = () =>
    run(
      async (signal) => {
        pending = deps.store.read();
        if (!pending) throw new PendingQuoteError();
        retain('Checking the original quote save…');
        emit();
        await fresh(signal);
        if (snapshot!.context.businessId !== pending.businessId) {
          original = null;
          phase = 'blocked';
          message = 'This quote reference belongs to another business. Nothing will be checked or sent here.';
          return;
        }
        const result = await api.lookup(pending.businessId, pending.reference, proof!, signal);
        live(signal);
        deps.store.require(pending);
        if (result.state === 'committed') {
          if (result.receipt.schemaVersion === 4) {
            retain(
              'This original belongs to a cancellation edit. Open Save review to reconcile it, then reload Amendments.',
            );
            return;
          }
          finish(parseQuoteCommitted(result, pending.businessId, pending.reference.operationId), true);
          return;
        }
        canRetry = eligible();
        message = canRetry
          ? 'No completed save was found. That does not prove an earlier request failed. You may explicitly retry the unchanged original draft.'
          : !original
            ? 'No completed save was found. The original draft is no longer in memory. Keep its reference for interrupted-save review; replacement is blocked.'
            : 'The sign-in or recovery context changed, or writes are paused. The original quote reference has been kept.';
      },
      () => {
        retain(
          'The quote save status could not be confirmed. Keep its reference and check again before another action.',
        );
        proof = null;
        snapshot = null;
      },
    );
  function failedWrite(error: unknown, first: boolean, dispatched: boolean) {
    if (!dispatched) {
      original = null;
      clearPrivate();
      phase = 'blocked';
      message = 'The pending quote reference could not be secured. No change was sent.';
      return;
    }
    const kind = error instanceof QuoteClientError ? error.kind : 'unknown';
    if (first && ['input', 'not_submitted', 'denied'].includes(kind) && pending) {
      try {
        deps.store.clear(pending);
        pending = null;
        clearPrivate();
        phase = 'review';
        message = 'The quote was not submitted. Reload saved quotes and review before trying again.';
        return;
      } catch {
        /* Preserve any reference whose removal is unconfirmed. */
      }
    }
    retain(
      kind === 'recovery'
        ? 'Recovery review is required. The original quote request was kept without changing its epoch.'
        : 'The quote save could not be confirmed. Check its original status before another action.',
    );
  }
  const save = () => {
    if (!view().canSave || !snapshot || !proof || !draft) return Promise.resolve();
    const context = snapshot,
      content = parseQuoteDraft(draft),
      current = selected;
    let dispatched = false,
      checkedContext = false;
    return run(
      async (signal) => {
        await fresh(signal);
        checkedContext = true;
        if (!sameContext(context) || snapshot!.context.writeState !== 'ready') {
          clearPrivate();
          phase = 'review';
          message =
            'Quote access or recovery changed. No change was sent. Reload saved quotes before editing.';
          return;
        }
        if (deps.readOnly?.()) {
          message =
            'This quote family has a retained agreement. No draft change was sent; reload its saved facts.';
          return;
        }
        const command: QuoteSave = Object.freeze({
          schemaVersion: 1,
          businessId: context.context.businessId,
          operationId: id(),
          recoveryEpoch: context.context.recoveryEpoch!,
          familyId: current?.family.id ?? id(),
          revisionId: current?.revision.id ?? id(),
          expectedFamilyVersion: current?.family.version ?? '0',
          expectedRevisionVersion: current?.revision.version ?? '0',
          content,
        });
        const record = pendingQuote({
          schemaVersion: 1,
          businessId: command.businessId,
          binding: context.binding,
          reference: {
            operationId: command.operationId,
            recoveryEpoch: command.recoveryEpoch,
            familyId: command.familyId,
            revisionId: command.revisionId,
            expectedFamilyVersion: command.expectedFamilyVersion,
            expectedRevisionVersion: command.expectedRevisionVersion,
          },
        });
        deps.store.write(record);
        pending = record;
        original = command;
        retain('Saving quote draft…');
        emit();
        dispatched = true;
        const result = await api.save(command, proof!, signal);
        live(signal);
        await finishDraft(result, signal);
      },
      (error) => {
        if (!checkedContext) {
          clearPrivate();
          phase = 'unavailable';
          message =
            'Quote access could not be reverified. No change was sent. Reload saved quotes before editing.';
        } else failedWrite(error, true, dispatched);
      },
    );
  };
  const retry = () => {
    if (!view().canRetry || !pending || !original) return Promise.resolve();
    const record = pending,
      command = original;
    let dispatched = false;
    return run(
      async (signal) => {
        retain('Rechecking before retrying the original quote…');
        emit();
        deps.store.require(record);
        await fresh(signal);
        if (!eligible()) {
          retain('The original sign-in or recovery context is no longer eligible. Nothing was retried.');
          return;
        }
        deps.store.require(record);
        dispatched = true;
        const result = await api.save(command, proof!, signal);
        live(signal);
        await finishDraft(result, signal);
      },
      (error) => {
        if (dispatched) failedWrite(error, false, true);
        else
          retain(
            'The original reference could not be verified. Check save status again; nothing was retried.',
          );
      },
    );
  };
  const find = (kind: 'customers' | 'leads' | 'vehicles' | 'services', value: string, more = false) => {
    if (
      phase !== 'ready' ||
      !snapshot ||
      !proof ||
      !draft ||
      typeof value !== 'string' ||
      [...value].length > 200
    )
      return Promise.resolve();
    const context = snapshot,
      after = more
        ? ((kind === 'customers'
            ? customerRows.at(-1)?.id
            : kind === 'leads'
              ? leadRows.at(-1)?.id
              : kind === 'vehicles'
                ? vehicleRows.at(-1)?.id
                : serviceRows.at(-1)?.service.id) ?? null)
        : null;
    if (
      more &&
      (kind === 'customers'
        ? value !== customerSearch || !moreCustomers
        : kind === 'leads'
          ? value !== leadSearch || !moreLeads
          : kind === 'vehicles'
            ? value !== vehicleSearch || !moreVehicles
            : value !== serviceSearch || !moreServices)
    )
      return Promise.resolve();
    return run(
      async (signal) => {
        await fresh(signal);
        if (!sameContext(context)) {
          clearPrivate();
          phase = 'review';
          message = 'The sign-in or recovery context changed. Reload before selecting quote details.';
          return;
        }
        const businessId = context.context.businessId;
        if (kind === 'customers') {
          const result = await customerApi.list(
            businessId,
            { search: value, afterId: after, includeArchived: false, pageSize: 25 },
            proof!,
            signal,
          );
          live(signal);
          customerRows = result.customers;
          customerSearch = value;
          moreCustomers = result.hasMore;
        } else if (kind === 'leads') {
          const result = await leadApi.list(
            businessId,
            { search: value, afterId: after, includeLost: false, pageSize: 25 },
            proof!,
            signal,
          );
          live(signal);
          leadRows = result.leads;
          leadSearch = value;
          moreLeads = result.hasMore;
        } else if (kind === 'vehicles') {
          const result = await vehicleApi.list(
            businessId,
            { search: value, afterId: after, includeArchived: false, pageSize: 25 },
            proof!,
            signal,
          );
          live(signal);
          vehicleRows = result.vehicles;
          vehicleSearch = value;
          moreVehicles = result.hasMore;
        } else {
          const result = await serviceApi.list(
            businessId,
            { search: value, afterId: after, includeInactive: false, pageSize: 25 },
            proof!,
            signal,
          );
          live(signal);
          serviceRows = result.services;
          serviceSearch = value;
          moreServices = result.hasMore;
        }
        message =
          'Saved ' +
          kind +
          ' loaded. Selecting a record copies its current details into this draft; nothing is saved.';
      },
      () => {
        clearPrivate();
        phase = 'unavailable';
        message =
          'The saved selection could not be verified. Private draft details were cleared; reload before continuing.';
      },
    );
  };
  function edit(value: QuoteDraft) {
    if (
      !alive ||
      active ||
      deps.blocked?.() ||
      deps.readOnly?.() ||
      phase !== 'ready' ||
      !draft ||
      (selected && !['Draft', 'Ready for Review'].includes(selected.revision.state))
    )
      return;
    if (selected && (value.customerId !== draft.customerId || value.leadId !== draft.leadId)) return;
    draft = copyQuoteDraft(value);
    emit();
  }
  function suspend() {
    if (!alive) return;
    active?.abort();
    active = null;
    clearPrivate();
    phase = 'review';
    message =
      'Private quote details were cleared. Reload saved quotes before continuing; any pending reference has been kept.';
    emit();
  }
  return Object.freeze({
    load,
    query,
    open,
    openRevision,
    openAfterReview,
    openAfterCommercial,
    openAfterReplacement,
    moreHistory,
    save,
    check,
    retry,
    view,
    suspend,
    edit,
    create() {
      if (!alive || active || deps.blocked?.() || phase !== 'ready') return;
      selected = null;
      history = null;
      clearChoices();
      draft = newDraft();
      message =
        'Start with a saved customer or lead, then add the work and your all-in amounts. Nothing is sent or accepted.';
      emit();
    },
    addLine() {
      if (draft && draft.lines.length < 1000 && !active && phase === 'ready')
        edit({ ...draft, lines: [...draft.lines, emptyQuoteLine(id())] });
    },
    removeLine(lineId: string) {
      if (draft && !active && phase === 'ready')
        edit({ ...draft, lines: draft.lines.filter((line) => line.id !== lineId) });
    },
    loadAddresses(more = false) {
      if (phase !== 'ready' || !snapshot || !proof || !draft?.customerId || (more && !moreAddresses))
        return Promise.resolve();
      const context = snapshot,
        customerId = draft.customerId,
        after = more ? (addressRows.at(-1)?.id ?? null) : null;
      return run(
        async (signal) => {
          await fresh(signal);
          if (!sameContext(context)) {
            clearPrivate();
            phase = 'review';
            message = 'The sign-in or recovery context changed. Reload before selecting a work location.';
            return;
          }
          const result = await addressApi.list(
            context.context.businessId,
            { customerId, search: '', afterId: after, includeArchived: false, pageSize: 25 },
            proof!,
            signal,
          );
          live(signal);
          addressRows = result.addresses;
          moreAddresses = result.hasMore;
          addressesLoaded = true;
          message =
            'Saved customer addresses loaded. Choose one explicitly or enter a different work location.';
        },
        () => {
          clearPrivate();
          phase = 'unavailable';
          message = 'The saved addresses could not be verified. Reload before continuing.';
        },
      );
    },
    chooseAddress(addressId: string) {
      if (!draft || active || phase !== 'ready') return;
      const address = addressRows.find(
        (row) =>
          row.id === addressId &&
          row.customer_id === draft!.customerId &&
          row.business_id === snapshot?.context.businessId &&
          row.archived_at === null,
      );
      if (address) {
        const workLocation = quoteLocationFromAddress(address);
        if (workLocation.length) edit({ ...draft, workLocation });
      }
    },
    findCustomers: (value: string, more = false) => find('customers', value, more),
    findLeads: (value: string, more = false) => find('leads', value, more),
    findVehicles: (value: string, more = false) => find('vehicles', value, more),
    findServices: (value: string, more = false) => find('services', value, more),
    chooseCustomer(customerId: string) {
      if (!draft || active || phase !== 'ready' || selected) return;
      const customer = customerRows.find(
        (row) =>
          row.id === customerId &&
          row.business_id === snapshot?.context.businessId &&
          row.archived_at === null,
      );
      addressRows = [];
      moreAddresses = false;
      addressesLoaded = false;
      if (customer) edit(withCustomer(draft, customer));
    },
    chooseLead(leadId: string) {
      if (!draft || active || phase !== 'ready' || selected) return;
      const lead = leadRows.find(
        (row) =>
          row.id === leadId && row.business_id === snapshot?.context.businessId && row.state !== 'lost',
      );
      if (lead) {
        addressRows = [];
        moreAddresses = false;
        addressesLoaded = false;
        edit({
          ...draft,
          customerId: lead.customer_id,
          leadId: lead.id,
          recipientName: lead.label,
          phone: lead.phone_raw ?? '',
          email: lead.email_raw ?? '',
        });
      }
    },
    chooseVehicle(lineId: string, vehicleId: string) {
      if (!draft || active || phase !== 'ready') return;
      const vehicle = vehicleRows.find(
        (row) =>
          row.id === vehicleId &&
          row.business_id === snapshot?.context.businessId &&
          row.archived_at === null,
      );
      if (vehicle)
        edit({
          ...draft,
          lines: draft.lines.map((line) =>
            line.id === lineId
              ? {
                  ...line,
                  scope: 'vehicle',
                  vehicleId: vehicle.id,
                  vehicleLabel: vehicle.label,
                  ...(draft!.contentSchemaVersion === 2 && line.vehicleId !== vehicle.id
                    ? {
                        category: null,
                        condition: '',
                        assessment: null,
                        assessmentDraft: undefined,
                        categoryOverrideNote: null,
                      }
                    : {}),
                }
              : line,
          ),
        });
    },
    copyService(lineId: string, serviceId: string) {
      if (!draft || active || phase !== 'ready') return;
      const service = serviceRows.find(
        (row) =>
          row.service.id === serviceId &&
          row.service.business_id === snapshot?.context.businessId &&
          row.service.active,
      );
      if (service)
        edit({
          ...draft,
          lines: draft.lines.map((line) =>
            line.id === lineId
              ? {
                  ...line,
                  serviceVersionId: service.content.id,
                  description: service.content.name,
                  inclusions: service.content.inclusions,
                  exclusions: service.content.exclusions,
                }
              : line,
          ),
        });
    },
    dispose() {
      alive = false;
      active?.abort();
      active = null;
      clearPrivate();
      pending = null;
    },
  });
}
