import { customerDate } from '../customer/customer-contract';
import { csvRows } from '../customer/legacy-contact-import-preview';
import { moneyChannelCents } from '../bookkeeping/finance-money-channel-contract';
import { statementDraftRowLimit } from '../bookkeeping/statement-staging-contract';
import {
  csvActive,
  csvEntryStates,
  parseCsvEvidence,
  parseCsvInput,
  parseCsvMapping,
  validCsvReference,
} from '../bookkeeping/statement-csv-contract';
import type {
  CsvInput,
  CsvMapping,
  CsvEntry,
  CsvEntryState,
  CsvEvidence,
  CsvReview,
} from '../bookkeeping/statement-csv-contract';

export const statementByteLimit = 10_485_760;
export type StatementFile = { fileSha256: string; headers: string[]; records: string[][] };
export type CsvIssue = { record: number; reason: string };
export class StatementFileError extends Error {
  readonly issues: CsvIssue[];
  constructor(message: string, issues: CsvIssue[] = []) {
    super(message);
    this.issues = issues;
  }
}
function fail(message: string): never {
  throw new StatementFileError(message);
}
export async function statementFileDigest(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export async function readStatementFile(bytes: ArrayBuffer): Promise<StatementFile> {
  if (!bytes.byteLength || bytes.byteLength > statementByteLimit)
    fail('Choose a nonempty UTF-8 CSV up to 10 MB.');
  const records: string[][] = [];
  try {
    const { headers, rows } = csvRows(new Uint8Array(bytes));
    if (
      headers.length > 100 ||
      headers.some((h) => h.length > 120 || /[\p{Cc}\p{Cf}]/u.test(h)) ||
      new Set(headers.map((h) => h.trim().toLowerCase())).size !== headers.length
    )
      fail('Use up to 100 distinct column headings without hidden characters.');
    for (const row of rows) {
      if (records.length === statementDraftRowLimit)
        fail(
          'This file exceeds ' +
            statementDraftRowLimit +
            ' records. Use complete, non-overlapping statements with separate balances.',
        );
      records.push(row);
    }
    if (!records.length)
      fail('The file contains headings only. For a quiet period, use manual entry with no activity.');
    return { fileSha256: await statementFileDigest(bytes), headers, records };
  } catch (error) {
    if (error instanceof StatementFileError) throw error;
    throw new StatementFileError(
      'Use a UTF-8 CSV with distinct headings, balanced quotes and the same number of fields in every record.',
      [{ record: records.length + 2, reason: 'The file structure or encoding could not be read.' }],
    );
  }
}
function statementDate(text: string, order: CsvMapping['order']) {
  let result = text.trim();
  if (order !== 'iso') {
    const parts = /^([0-9]{1,2})\/([0-9]{1,2})\/([0-9]{4})$/.exec(result);
    if (!parts) fail('Use slashes and a four-digit year, or choose ISO dates.');
    const month = order === 'mdy' ? 1 : 2,
      day = order === 'mdy' ? 2 : 1;
    result = parts[3] + '-' + parts[month]!.padStart(2, '0') + '-' + parts[day]!.padStart(2, '0');
  }
  if (!customerDate(result)) fail('Check the date and selected date order.');
  return result;
}
function amount(text: string, split = false) {
  let value = text.trim();
  if (!value && split) return 0n;
  const parens = value.startsWith('(') && value.endsWith(')');
  if (parens) value = value.slice(1, -1);
  const parts = /^([+-]?)\$?([0-9]{1,17}|[0-9]{1,3}(?:,[0-9]{3}){1,5})(?:\.([0-9]{1,2}))?$/.exec(value);
  if (!parts || (parens && parts[1]))
    fail('Use USD amounts with at most two decimal places and a single sign.');
  if (split && (parts[1] === '-' || parens))
    fail('Use unsigned amounts for separate debit and credit columns.');
  const cents = BigInt(parts[2]!.replaceAll(',', '')) * 100n + BigInt((parts[3] ?? '').padEnd(2, '0'));
  const result = parens || parts[1] === '-' ? -cents : cents;
  if (!moneyChannelCents(String(result))) fail('This amount is outside the supported range.');
  return result;
}
function mapRecord(row: string[], mapping: CsvMapping, repeatOf: number | null): CsvEntry {
  const cell = (index: number) => row[index - 1]!;
  const statementOn = statementDate(cell(mapping.date), mapping.order);
  const state: CsvEntryState | undefined =
    mapping.status === null
      ? 'booked'
      : csvEntryStates.find((key) => mapping[key] === cell(mapping.status!).trim());
  if (!state) fail('Map this status to an explicit provider value.');
  const externalId = mapping.external === null ? null : cell(mapping.external) || null;
  if (externalId !== null && !validCsvReference(externalId))
    fail('Use the exact non-sensitive transaction ID without spaces or card details.');
  let cents: bigint;
  if (mapping.mode === 'separate') {
    const debit = amount(cell(mapping.amount), true),
      credit = amount(cell(mapping.credit!), true);
    if (debit && credit) fail('Both debit and credit have a value.');
    cents = credit - debit;
  } else cents = amount(cell(mapping.amount)) * (mapping.mode === 'inverted' ? -1n : 1n);
  if ((state === 'metadata') !== (cents === 0n))
    fail('Only provider information with no movement can have a zero amount.');
  if (!moneyChannelCents(String(cents))) fail('Check the amount and sign.');
  return { id: crypto.randomUUID(), statementOn, signedCents: String(cents), state, externalId, repeatOf };
}
export type MappedStatement = {
  input: CsvInput;
  possibleDuplicates: Map<number, number[]>;
  issues: CsvIssue[];
};
export function mapStatementFile(
  file: StatementFile,
  provider: string,
  mapping: CsvMapping,
): MappedStatement {
  if (!/^[a-z][a-z0-9._-]{0,47}$/.test(provider))
    fail(
      'Give the source a name starting with a lowercase letter. Use letters, digits, dots, underscores or hyphens.',
    );
  try {
    parseCsvMapping(mapping);
  } catch {
    fail(
      'Use a different column for each field. Enter unique status labels, including one for booked activity.',
    );
  }
  if (mapping.columns !== file.headers.length) fail('The headings changed. Review the column choices.');
  const entries: CsvEntry[] = [],
    issues: CsvIssue[] = [];
  file.records.forEach((row, i) => {
    try {
      entries.push(mapRecord(row, mapping, null));
    } catch (error) {
      issues.push({
        record: i + 2,
        reason: error instanceof StatementFileError ? error.message : 'Check the mapped columns.',
      });
    }
  });
  if (issues.length)
    throw new StatementFileError('Correct the rejected records or review the mapping.', issues);
  return chooseStatementRepeats({ provider, mapping, entries }, new Map());
}
// Source record numbers include the heading. Once a line is excluded it can no
// longer serve as the original for another line. Never create an alias chain.
export function chooseStatementRepeats(
  input: CsvInput,
  choices: ReadonlyMap<number, number | null>,
): MappedStatement {
  const groups = new Map<string, number[]>(),
    references = new Map<string, number>();
  const possibleDuplicates = new Map<number, number[]>(),
    issues: CsvIssue[] = [];
  const entries = input.entries.map((source, i) => {
    const record = i + 2;
    const { statementOn, signedCents, state, externalId } = source;
    const key = JSON.stringify([statementOn, signedCents, state, externalId]);
    const previous = groups.get(key) ?? [];
    const chosen = choices.get(record);
    const repeatOf = chosen !== undefined && chosen !== null && previous.includes(chosen) ? chosen : null;
    const entry = { ...source, repeatOf };
    if (previous.length) possibleDuplicates.set(record, previous.slice());
    // Reconsider a previous decision if changing an earlier choice removed its target.
    const earlier = externalId !== null && csvActive(entry) ? references.get(externalId) : undefined;
    if (earlier !== undefined) {
      issues.push({
        record,
        reason: previous.includes(earlier)
          ? 'Confirm the repeated line from record ' + earlier + '.'
          : 'Conflicting transaction ID from record ' + earlier + '.',
      });
    } else if (previous.length && (chosen === undefined || chosen !== repeatOf)) {
      issues.push({ record, reason: 'Choose a separate entry or an identical earlier record.' });
    }
    if (repeatOf === null) {
      previous.push(record);
      groups.set(key, previous);
      if (csvActive(entry) && externalId !== null && !earlier) references.set(externalId, record);
    }
    return entry;
  });
  const result = { ...input, entries };
  if (!issues.length) parseCsvInput(result);
  return { input: result, possibleDuplicates, issues };
}

export type StatementFileReview = { fileSha256: string; evidence: CsvEvidence };
export function reviewedStatement(
  input: CsvInput,
  review: CsvReview,
  decisions: ReadonlyMap<number, string>,
): CsvEvidence {
  if (review.retainedStatementId) fail('This file is already saved for this account.');
  const seen = new Set<string>();
  const links = review.matches.map(({ record, kind, options, total }) => {
    if (kind === 'conflict')
      fail('Record ' + record + ' conflicts with a saved transaction. Verify its source.');
    if (total > options.length)
      fail('Too many matches for record ' + record + '. Use an export with transaction IDs.');
    const decision = decisions.get(record);
    if (kind === 'check' && decision === 'distinct') return { record, id: null, statementId: null };
    const target = kind === 'same' ? options[0] : options.find(({ id }) => id === decision);
    if (!target) fail('Decide whether record ' + record + ' is a separate entry or a saved transaction.');
    if (seen.has(target.id)) fail('Record ' + record + ' uses a saved transaction that is already linked.');
    seen.add(target.id);
    return { record, id: target.id, statementId: target.statementId };
  });
  return parseCsvEvidence({ input, links, reviewSha256: review.reviewSha256 });
}
