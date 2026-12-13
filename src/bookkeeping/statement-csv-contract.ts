import { customerDate, customerUuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { moneyChannelCents } from './finance-money-channel-contract.ts';
import { parseStatementDraft, statementDraftRowLimit } from './statement-staging-contract.ts';

export const csvEntryStates = ['booked', 'pending', 'reversed', 'metadata'] as const;
export type CsvEntryState = (typeof csvEntryStates)[number];
export type CsvMapping = {
  version: 1;
  columns: number;
  date: number;
  order: 'iso' | 'mdy' | 'dmy';
  mode: 'signed' | 'inverted' | 'separate';
  amount: number;
  credit: number | null;
  external: number | null;
  status: number | null;
} & Record<CsvEntryState, string | null>;
export type CsvEntry = {
  id: string;
  statementOn: string;
  signedCents: string;
  state: CsvEntryState;
  externalId: string | null;
  repeatOf: number | null;
};
export type CsvInput = { provider: string; mapping: CsvMapping; entries: CsvEntry[] };
export type CsvTarget = { statementId: string; id: string; sourceRow: number | null };
export type CsvMatch = {
  record: number;
  kind: 'same' | 'conflict' | 'check';
  total: number;
  options: CsvTarget[];
};
export type CsvReview = {
  schemaVersion: 1;
  businessId: string;
  channelId: string;
  accountId: string;
  retainedStatementId: string | null;
  matches: CsvMatch[];
  reviewSha256: string;
};
export type CsvLink = { record: number; statementId: string | null; id: string | null };
export type CsvEvidence = { input: CsvInput; reviewSha256: string; links: CsvLink[] };

function check(value: unknown): asserts value {
  if (!value) throw Error('STATEMENT_IMPORT_INPUT_REQUIRED');
}
const sha256 = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
const state = (s: unknown): s is CsvEntryState => csvEntryStates.some((k) => k === s);
export function validCsvReference(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:/+-]{0,95}$/.test(v) && !/[0-9]{13,19}/.test(v);
}
export function parseCsvMapping(m: unknown): CsvMapping {
  check(
    exact(m, [
      'version',
      'columns',
      'date',
      'order',
      'mode',
      'amount',
      'credit',
      'external',
      'status',
      ...csvEntryStates,
    ]) &&
      m.version === 1 &&
      integer(m.columns, 1, 100) &&
      (m.order === 'iso' || m.order === 'mdy' || m.order === 'dmy') &&
      (m.mode === 'signed' || m.mode === 'inverted' || m.mode === 'separate') &&
      (m.mode === 'separate') === (m.credit !== null) &&
      m.date !== null &&
      m.amount !== null,
  );
  const positions = [m.date, m.amount, m.credit, m.external, m.status].filter((n) => n !== null);
  const count = m.columns;
  check(positions.every((n) => integer(n, 1, count)) && new Set(positions).size === positions.length);
  const labels = csvEntryStates.map((k) => m[k]).filter((label) => label !== null);
  check(
    m.status === null
      ? !labels.length
      : m.booked !== null &&
          labels.every(
            (l) => typeof l === 'string' && /^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,39}$/.test(l) && l.trim() === l,
          ) &&
          new Set(labels).size === labels.length,
  );
  return m as CsvMapping;
}
export function csvActive(e: CsvEntry) {
  return e.repeatOf === null && (e.state === 'booked' || e.state === 'reversed');
}
export function csvSameFacts(a: CsvEntry, b: CsvEntry) {
  return (
    a.statementOn === b.statementOn &&
    a.signedCents === b.signedCents &&
    a.state === b.state &&
    a.externalId === b.externalId
  );
}
export function parseCsvInput(value: unknown): CsvInput {
  check(
    exact(value, ['provider', 'mapping', 'entries']) &&
      typeof value.provider === 'string' &&
      /^[a-z][a-z0-9._-]{0,47}$/.test(value.provider) &&
      Array.isArray(value.entries) &&
      integer(value.entries.length, 1, statementDraftRowLimit),
  );
  const mapping = parseCsvMapping(value.mapping);
  const entries: CsvEntry[] = [];
  const ids = new Set<string>(),
    references = new Set<string>();
  for (const row of value.entries as unknown[]) {
    check(
      exact(row, ['id', 'statementOn', 'signedCents', 'state', 'externalId', 'repeatOf']) &&
        customerUuid(row.id) &&
        !ids.has(row.id) &&
        customerDate(row.statementOn) &&
        moneyChannelCents(row.signedCents) &&
        state(row.state) &&
        (row.state === 'booked' || mapping[row.state] !== null) &&
        (row.state === 'metadata') === (row.signedCents === '0') &&
        (row.externalId === null || (mapping.external !== null && validCsvReference(row.externalId))),
    );
    ids.add(row.id);
    const entry = row as CsvEntry;
    if (entry.repeatOf !== null) {
      check(integer(entry.repeatOf, 2, entries.length + 1));
      const earlier = entries[entry.repeatOf - 2]!;
      check(earlier.repeatOf === null && csvSameFacts(earlier, entry));
    } else if (csvActive(entry) && entry.externalId !== null) {
      check(!references.has(entry.externalId));
      references.add(entry.externalId);
    }
    entries.push(entry);
  }
  return { provider: value.provider, mapping, entries };
}
export function parseCsvEvidence(v: unknown): CsvEvidence {
  check(exact(v, ['input', 'reviewSha256', 'links']) && sha256(v.reviewSha256) && Array.isArray(v.links));
  const input = parseCsvInput(v.input);
  const links: CsvLink[] = [];
  let last = 1;
  const seen = new Set<string>();
  for (const l of v.links as unknown[]) {
    check(
      exact(l, ['record', 'statementId', 'id']) &&
        integer(l.record, last + 1, input.entries.length + 1) &&
        csvActive(input.entries[l.record - 2]!) &&
        ((l.id === null && l.statementId === null) ||
          (customerUuid(l.id) && customerUuid(l.statementId) && !seen.has(l.id))),
    );
    if (l.id !== null) seen.add(l.id);
    links.push({ record: l.record, statementId: l.statementId, id: l.id });
    last = l.record;
  }
  return { input, reviewSha256: v.reviewSha256, links };
}
export function csvBookRows(input: CsvInput) {
  return input.entries
    .filter(csvActive)
    .map(({ id, statementOn, signedCents }) => ({ id, statementOn, signedCents }));
}
// A mapped save never accepts a second, independently editable copy of the bank rows.
export function parseStagingEnvelope(draft: unknown, enabled: boolean) {
  if (enabled && draft && typeof draft === 'object' && 'rows' in draft && !Array.isArray(draft.rows)) {
    const csv = parseCsvEvidence(draft.rows);
    return { draft: parseStatementDraft({ ...draft, rows: csvBookRows(csv.input) }), csv };
  }
  return { draft: parseStatementDraft(draft), csv: null };
}
export function parseCsvReview(
  v: unknown,
  businessId: string,
  channelId: string,
  input: CsvInput,
): CsvReview {
  check(
    exact(v, [
      'schemaVersion',
      'businessId',
      'channelId',
      'accountId',
      'retainedStatementId',
      'matches',
      'reviewSha256',
    ]) &&
      v.schemaVersion === 1 &&
      v.businessId === businessId &&
      v.channelId === channelId &&
      customerUuid(v.accountId) &&
      (v.retainedStatementId === null || customerUuid(v.retainedStatementId)) &&
      Array.isArray(v.matches) &&
      sha256(v.reviewSha256),
  );
  let last = 1;
  for (const m of v.matches as unknown[]) {
    check(
      exact(m, ['record', 'kind', 'total', 'options']) &&
        integer(m.record, last + 1, input.entries.length + 1) &&
        csvActive(input.entries[m.record - 2]!) &&
        (m.kind === 'same' || m.kind === 'check' || m.kind === 'conflict') &&
        integer(m.total, 1, Number.MAX_SAFE_INTEGER) &&
        (m.kind === 'check' || m.total === 1) &&
        Array.isArray(m.options) &&
        m.options.length === Math.min(m.total, 20),
    );
    const targets = new Set<string>();
    for (const t of m.options as unknown[]) {
      check(
        exact(t, ['statementId', 'id', 'sourceRow']) &&
          customerUuid(t.statementId) &&
          customerUuid(t.id) &&
          (t.sourceRow === null || integer(t.sourceRow, 2, 251)) &&
          !targets.has(t.statementId + t.id),
      );
      targets.add(t.statementId + t.id);
    }
    last = m.record;
  }
  return v as CsvReview;
}
export function parseCsvSource(v: unknown, businessId: string, statementId: string) {
  check(
    exact(v, ['schemaVersion', 'businessId', 'statementId', 'fileSha256', 'csv']) &&
      v.schemaVersion === 1 &&
      v.businessId === businessId &&
      v.statementId === statementId,
  );
  if (v.csv === null) {
    check(v.fileSha256 === null);
    return null;
  }
  check(sha256(v.fileSha256));
  return { fileSha256: v.fileSha256, csv: parseCsvEvidence(v.csv) };
}
