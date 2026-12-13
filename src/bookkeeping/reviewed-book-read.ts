import { customerUuid as uuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { financeAccountCode, financeAccountReviewReason as printable } from './finance-account-contract.ts';
import { isFinanceCents as cents } from './finance-inclusive-charge.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { reviewedPurpose } from './reviewed-book-journal.ts';
import {
  bookDay,
  bookDocument,
  bookHash,
  bookKind,
  bookPositive,
  bookRecord,
  bookTemplate,
  requireBook as check,
  shortText,
  type BookDocument,
  type BookInput,
  type BookKind,
} from './reviewed-book-input.ts';

export type BookLine = Readonly<{
  accountId: string;
  version: string;
  code: string;
  name: string;
  mappingId: string | null;
  purpose: string;
  debitCents: string;
  creditCents: string;
}>;
export type BookReview = Readonly<{
  businessId: string;
  recoveryEpoch: string;
  businessOn: string;
  timeZone: string;
  generation: string;
  template: string;
  inputSha256: string;
  sha256: string;
  lines: readonly BookLine[];
  sourceLabel: string | null;
  moneyLabel: string | null;
  basisCents: string | null;
  carryingCents: string | null;
  availableCents: string | null;
  ledgerCents: string | null;
  differenceCents: string | null;
}>;
const validTemplate = (kind: BookKind, t: unknown): t is string =>
  typeof t === 'string' && bookTemplate[kind].split(' ').includes(t);
const signed = (x: unknown): x is string => typeof x === 'string' && /^(0|-?[1-9][0-9]{0,29})$/.test(x);
const optional = (value: unknown, valid: (v: unknown) => boolean) => value === null || valid(value);

export function parseBookLines(input: unknown, template: string) {
  return parseMappedLines(input, template, reviewedPurpose);
}

export function parseMappedLines(
  input: unknown,
  template: string,
  supports: (template: string, purpose: string) => boolean,
): readonly BookLine[] {
  check(Array.isArray(input) && input.length >= 2 && input.length <= 42);
  let net = 0n;
  const lines = input.map((row: unknown) => {
    check(
      exact(row, [
        'accountId',
        'version',
        'code',
        'name',
        'mappingId',
        'purpose',
        'debitCents',
        'creditCents',
      ]) &&
        uuid(row.accountId) &&
        financeAccountCode(row.code) &&
        bookPositive(row.version) &&
        printable(row.name) &&
        optional(row.mappingId, uuid) &&
        typeof row.purpose === 'string' &&
        supports(template, row.purpose) &&
        cents(row.debitCents) &&
        cents(row.creditCents) &&
        (row.debitCents === '0') !== (row.creditCents === '0'),
    );
    net += BigInt(row.debitCents) - BigInt(row.creditCents);
    return row as BookLine;
  });
  check(net === 0n);
  return lines;
}
export function parseBookReview(
  value: unknown,
  input: BookInput,
  business: string,
  epoch: string,
): BookReview {
  check(
    exact(value, [
      'businessId',
      'recoveryEpoch',
      'businessOn',
      'timeZone',
      'generation',
      'template',
      'inputSha256',
      'sha256',
      'lines',
      'sourceLabel',
      'moneyLabel',
      'basisCents',
      'carryingCents',
      'availableCents',
      'ledgerCents',
      'differenceCents',
    ]) &&
      value.businessId === business &&
      value.recoveryEpoch === epoch &&
      bookDay(value.businessOn) &&
      value.businessOn >= input.effectiveOn &&
      shortText(value.timeZone, 80) &&
      cents(value.generation) &&
      BigInt(value.generation) % 2n === 0n &&
      validTemplate(input.kind, value.template) &&
      bookHash(value.inputSha256) &&
      bookHash(value.sha256) &&
      optional(value.sourceLabel, printable) &&
      optional(value.moneyLabel, printable) &&
      optional(value.ledgerCents, signed) &&
      [value.basisCents, value.carryingCents, value.availableCents].every((x) => optional(x, cents)) &&
      optional(value.differenceCents, signed),
  );
  const lines = parseBookLines(value.lines, value.template);
  return { ...value, lines } as BookReview;
}
export const bookSections = [
  'history',
  'register',
  'expenses',
  'costs',
  'categories',
  'debts',
  'claims',
  'taxes',
  'channels',
  'recovery',
  'shortages',
  'overages',
  'drafts',
  'bills',
] as const;
export type BookSection = (typeof bookSections)[number];
export type BookQuery = Readonly<{
  section: BookSection;
  filter: string;
  effectiveOn: string;
  offset: number;
}>;
export type BookChoice = Readonly<{
  id: string;
  label: string;
  capacityCents: string | null;
  effectiveOn: string | null;
  kind?: 'cash' | 'bank' | 'wallet';
  revision?: string;
  vendor?: string | null;
  category?: string;
  mappingId?: string | null;
  receipts?: readonly string[];
}>;
export type BookRegisterRow = Readonly<{
  id: string;
  eventId: string;
  subjectId: string;
  origin: 'opening' | 'reviewed' | 'suspense';
  assetType: 'fixed_asset' | 'prepaid';
  label: string;
  startedOn: string;
  acquiredOn: string;
  lastOn: string;
  basisCents: string;
  recognizedCents: string;
  recoverableTaxCents: string;
  refundableCents: string;
  carryingCents: string;
  residualCents: string | null;
  placedInServiceOn: string | null;
  benefitStartsOn: string | null;
  benefitThroughOn: string | null;
  method: string | null;
  usefulLifeMonths: string | null;
  availableCents: string;
  reversibleCents: string;
  disposedOn: string | null;
  historySha256: string;
}>;
export type BookHistoryRow = Readonly<{
  id: string;
  eventId: string;
  kind: BookKind;
  label: string;
  effectiveOn: string;
  cents: string;
  schedule: BookDocument;
  approval: BookDocument;
  policyVersion: string;
  reason: string;
  detail: Readonly<Record<string, unknown>>;
  template: string;
  lines: readonly BookLine[];
  source: Readonly<Record<string, unknown>> | null;
  sourceSha256: string;
  reversedBy: string | null;
}>;
export type BookRow<S extends BookSection> = S extends 'history'
  ? BookHistoryRow
  : S extends 'register'
    ? BookRegisterRow
    : BookChoice;
export type BookPage<S extends BookSection = BookSection> = Readonly<{
  request: BookQuery & { section: S };
  businessId: string;
  businessOn: string;
  recoveryEpoch: string;
  total: number;
  rows: readonly BookRow<S>[];
}>;
export function parseBookQuery(query: unknown): BookQuery {
  check(
    exact(query, ['section', 'filter', 'offset', 'effectiveOn']) &&
      bookSections.some((s) => s === query.section) &&
      bookDay(query.effectiveOn) &&
      (query.filter === '' || shortText(query.filter, 160)) &&
      typeof query.offset === 'number' &&
      Number.isSafeInteger(query.offset) &&
      query.offset >= 0 &&
      query.offset <= 1_000_000 &&
      query.offset % 25 === 0,
  );
  return query as BookQuery;
}
function history(row: unknown) {
  check(
    exact(row, [
      'id',
      'eventId',
      'kind',
      'label',
      'effectiveOn',
      'cents',
      'schedule',
      'approval',
      'policyVersion',
      'reason',
      'detail',
      'template',
      'lines',
      'source',
      'sourceSha256',
      'reversedBy',
    ]) &&
      uuid(row.id) &&
      uuid(row.eventId) &&
      bookKind(row.kind) &&
      shortText(row.label) &&
      bookDay(row.effectiveOn) &&
      bookPositive(row.cents) &&
      bookDocument(row.schedule) &&
      bookDocument(row.approval) &&
      shortText(row.policyVersion, 120) &&
      printable(row.reason) &&
      bookRecord(row.detail) &&
      validTemplate(row.kind, row.template) &&
      optional(row.source, bookRecord) &&
      bookHash(row.sourceSha256) &&
      optional(row.reversedBy, uuid),
  );
  parseBookLines(row.lines, row.template);
}
function register(row: unknown) {
  check(
    exact(row, [
      'id',
      'eventId',
      'subjectId',
      'origin',
      'assetType',
      'label',
      'startedOn',
      'acquiredOn',
      'lastOn',
      'basisCents',
      'recognizedCents',
      'recoverableTaxCents',
      'refundableCents',
      'carryingCents',
      'residualCents',
      'placedInServiceOn',
      'benefitStartsOn',
      'benefitThroughOn',
      'method',
      'usefulLifeMonths',
      'availableCents',
      'reversibleCents',
      'disposedOn',
      'historySha256',
    ]) &&
      uuid(row.id) &&
      uuid(row.eventId) &&
      uuid(row.subjectId) &&
      (row.origin === 'reviewed' || row.origin === 'opening' || row.origin === 'suspense') &&
      (row.assetType === 'prepaid' || row.assetType === 'fixed_asset') &&
      printable(row.label) &&
      bookHash(row.historySha256) &&
      [row.startedOn, row.acquiredOn, row.lastOn].every(bookDay) &&
      [row.placedInServiceOn, row.benefitStartsOn, row.benefitThroughOn, row.disposedOn].every((x) =>
        optional(x, bookDay),
      ) &&
      optional(row.method, printable) &&
      optional(row.usefulLifeMonths, bookPositive) &&
      optional(row.residualCents, cents) &&
      [row.refundableCents, row.availableCents, row.reversibleCents, row.recoverableTaxCents].every(cents) &&
      cents(row.carryingCents) &&
      cents(row.basisCents) &&
      cents(row.recognizedCents) &&
      (row.disposedOn === null
        ? BigInt(row.basisCents) - BigInt(row.recognizedCents) === BigInt(row.carryingCents)
        : row.carryingCents === '0'),
  );
}
function choice(row: unknown, section: BookSection) {
  const fields =
    section === 'channels'
      ? ['kind']
      : section === 'drafts'
        ? ['revision', 'vendor', 'mappingId', 'receipts', 'category']
        : [];
  check(
    exact(row, ['id', 'label', 'effectiveOn', 'capacityCents', ...fields]) &&
      uuid(row.id) &&
      printable(row.label) &&
      optional(row.effectiveOn, bookDay) &&
      optional(row.capacityCents, section === 'channels' ? signed : cents),
  );
  if (section === 'channels') check(row.kind === 'cash' || row.kind === 'bank' || row.kind === 'wallet');
  if (section === 'drafts')
    check(
      bookPositive(row.revision) &&
        optional(row.vendor, printable) &&
        optional(row.mappingId, uuid) &&
        printable(row.category) &&
        Array.isArray(row.receipts) &&
        row.receipts.every(uuid) &&
        new Set(row.receipts).size === row.receipts.length,
    );
}
export function parseBookPage<S extends BookSection>(
  x: unknown,
  query: BookQuery & { section: S },
  business: string,
  epoch: string,
): BookPage<S> {
  check(
    exact(x, ['request', 'businessId', 'businessOn', 'recoveryEpoch', 'total', 'rows']) &&
      x.businessId === business &&
      x.recoveryEpoch === epoch &&
      bookDay(x.businessOn) &&
      query.effectiveOn <= x.businessOn &&
      postgresJsonb(parseBookQuery(x.request)) === postgresJsonb(query) &&
      typeof x.total === 'number' &&
      Number.isSafeInteger(x.total) &&
      x.total >= 0 &&
      Array.isArray(x.rows) &&
      x.rows.length === Math.max(0, Math.min(25, x.total - query.offset)),
  );
  const seen = new Set<string>();
  for (const row of x.rows as unknown[]) {
    check(bookRecord(row) && uuid(row.id) && !seen.has(row.id));
    seen.add(row.id);
    if (query.section === 'history') history(row);
    else if (query.section === 'register') register(row);
    else choice(row, query.section);
  }
  return x as BookPage<S>;
}
