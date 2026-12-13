import { afterEach, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import {
  csvBookRows,
  parseCsvEvidence,
  parseCsvInput,
  parseCsvMapping,
  parseCsvReview,
  parseCsvSource,
  parseStagingEnvelope,
} from '../../src/bookkeeping/statement-csv-contract';
import type { CsvMapping, CsvReview } from '../../src/bookkeeping/statement-csv-contract';
import {
  readStatementPointer,
  reserveStatementPointer,
  releaseStatementPointer,
} from '../../src/client/statement-reference';
import {
  readStatementFile,
  statementByteLimit,
  mapStatementFile,
  chooseStatementRepeats,
  reviewedStatement,
  StatementFileError,
} from '../../src/client/statement-file';

const id = () => crypto.randomUUID();
const read = (csv: string) => readStatementFile(new TextEncoder().encode(csv).buffer);
const simple: CsvMapping = {
  version: 1,
  columns: 2,
  date: 1,
  order: 'iso',
  mode: 'signed',
  amount: 2,
  credit: null,
  external: null,
  status: null,
  booked: null,
  reversed: null,
  pending: null,
  metadata: null,
};
const rich: CsvMapping = {
  ...simple,
  columns: 6,
  external: 3,
  status: 4,
  order: 'mdy',
  booked: 'Posted',
  pending: 'Pending',
  reversed: 'Returned',
  metadata: 'Notice',
};
const rows = async (data: string) =>
  mapStatementFile(await read('Date,Amount\n' + data), 'main-bank', simple);
const fails = (fn: () => unknown) => expect(fn).toThrow('STATEMENT_IMPORT_INPUT_REQUIRED');
afterEach(() => vi.unstubAllGlobals());
it('hashes the complete original, retaining only chosen columns, exact IDs and actual balance changes', async () => {
  const original =
    '\ufeffDate,Amount,ID,State,Notes,Payee\r\n2/29/2024,"($1,020.7)",000AbX,Posted,"private\na",=ignore\r\n3/01/2024,100,000AbX,Pending,,\r\n3/1/2024,0,,Notice,,\r\n03/01/2024,100,000abX,Returned,,';
  const file = await read(original);
  expect(file.fileSha256).toBe(createHash('sha256').update(original).digest('hex'));
  const { input, issues } = mapStatementFile(file, 'main-bank', rich);
  expect(issues).toEqual([]);
  expect(input.entries.map((x) => x.externalId)).toEqual(['000AbX', '000AbX', null, '000abX']);
  expect(JSON.stringify(input)).not.toMatch(/private|ignore|Payee/);
  expect(csvBookRows(input)).toEqual([
    { id: expect.any(String), statementOn: '2024-02-29', signedCents: '-102070' },
    { id: expect.any(String), statementOn: '2024-03-01', signedCents: '10000' },
  ]);
});
it('handles the opposite sign and separate debit and credit fields without floating point conversion', async () => {
  const file = await read('On,Change\n2/1/2025,+$10.8\n1/1/2025,-0.01');
  expect(
    mapStatementFile(file, 'bank', { ...simple, order: 'dmy', mode: 'inverted' }).input.entries.map((x) => [
      x.statementOn,
      x.signedCents,
    ]),
  ).toEqual([
    ['2025-01-02', '-1080'],
    ['2025-01-01', '1'],
  ]);
  const split = { ...simple, mode: 'separate' as const, columns: 3, credit: 3 };
  const separate = await read('Date,Debit,Credit\n2025-02-28,,12.34\n2025-03-01,0.01,0');
  expect(mapStatementFile(separate, 'bank', split).input.entries.map((x) => x.signedCents)).toEqual([
    '1234',
    '-1',
  ]);
  for (const amounts of ['1,1', '-1,', '(1),', '0,0', ',']) {
    const bad = await read('Date,Debit,Credit\n2025-01-01,' + amounts);
    expect(() => mapStatementFile(bad, 'bank', split)).toThrow(StatementFileError);
  }
});
it.each([
  '',
  'Date,Amount\n',
  'Date, date\n1,1',
  'a,b\n1',
  'a,b\n1,2,3',
  'a,b\n"abc,4',
  'a,\u200bb\nx,y',
  'a,b\n' + '2025-01-01,1\n'.repeat(251),
])('rejects invalid or truncated files (%#)', async (value) => {
  await expect(read(value)).rejects.toThrow(StatementFileError);
});
it('enforces byte and record limits before mapping and rejects non-UTF8', async () => {
  await expect(readStatementFile(new ArrayBuffer(statementByteLimit + 1))).rejects.toThrow(
    StatementFileError,
  );
  await expect(
    readStatementFile(new Uint8Array([0xff, 0x2c, 0x62, 0x0a, 0x31, 0x2c, 0x32]).buffer),
  ).rejects.toThrow(StatementFileError);
  const mapped = await rows('2025-01-02,0.01\n'.repeat(250));
  expect(mapped.issues).toHaveLength(249);
  const choices = new Map(Array.from({ length: 249 }, (_, i) => [i + 3, 2] as const));
  const result = chooseStatementRepeats(mapped.input, choices);
  expect(result.issues).toHaveLength(0);
  expect(csvBookRows(result.input)).toHaveLength(1);
});
it('reports original record numbers even after a rejected value without echoing sensitive fields', async () => {
  const file = await read(
    'a,b,c,d,e,f\n2/29/2025,7,,Posted,,\n2/28/2025,8,0012,Posted,,\n2/28/2025,1.502,,Posted,,\n2/28/2025,2,123456789012345,Posted,,\n2/28/2025,1,,Unknown,,\n2/28/2025,0,,Pending,,',
  );
  try {
    mapStatementFile(file, 'bank', rich);
    expect.unreachable();
  } catch (error) {
    expect(error).toBeInstanceOf(StatementFileError);
    const issues = (error as StatementFileError).issues;
    expect(issues.map((x) => x.record)).toEqual([2, 4, 5, 6, 7]);
    expect(JSON.stringify(issues)).not.toContain('123456789012345');
  }
});
it('does not infer an identity from date and value or allow chained repeat links', async () => {
  const { input } = await rows('2025-01-02,1\n'.repeat(3));
  const separate = chooseStatementRepeats(
    input,
    new Map([
      [3, null],
      [4, 3],
    ]),
  );
  expect(separate.issues).toEqual([]);
  expect(csvBookRows(separate.input)).toHaveLength(2);
  const stale = chooseStatementRepeats(
    separate.input,
    new Map([
      [3, 2],
      [4, 3],
    ]),
  );
  expect(stale.issues.map((x) => x.record)).toEqual([4]);
  const chain = structuredClone(stale.input);
  chain.entries[2]!.repeatOf = 3;
  fails(() => parseCsvInput(chain));
  chain.entries[2]!.repeatOf = 2;
  chain.entries[2]!.signedCents = '10';
  fails(() => parseCsvInput(chain));
});
it('requires a repeated provider ID to describe identical facts', async () => {
  const from = async (amount: string) =>
    mapStatementFile(await read('Date,Amount,ID\n2025-01-02,1,abc\n2025-01-02,' + amount + ',abc'), 'bank', {
      ...simple,
      columns: 3,
      external: 3,
    });
  const same = await from('1');
  expect(same.issues[0]?.reason).toContain('Confirm');
  fails(() => parseCsvInput(same.input));
  expect(chooseStatementRepeats(same.input, new Map([[3, 2]])).issues).toEqual([]);
  const different = await from('2');
  expect(different.issues[0]?.reason).toContain('Conflicting');
  fails(() => parseCsvInput(different.input));
});
it('rejects guessed, duplicate, out-of-range and unknown mappings', () => {
  for (const edit of [
    { date: 2 },
    { date: 0 },
    { columns: 1 },
    { amount: 3 },
    { columns: 2.1 },
    { mode: 'separate' },
    { booked: 'yes' },
    { order: 'guess' },
    { status: 2 },
    { other: 'new' },
    { credit: 2 },
  ]) {
    fails(() => parseCsvMapping({ ...simple, ...edit }));
  }
  for (const edit of [
    { booked: null },
    { status: null },
    { pending: rich.booked },
    { reversed: '@invalid' },
    { metadata: 'x ' },
    { metadata: 'x'.repeat(41) },
  ])
    fails(() => parseCsvMapping({ ...rich, ...edit }));
});
it('binds decisions, active source rows and retained evidence to the original business and account', async () => {
  const { input } = await rows('2025-01-02,1\n2025-01-03,2');
  const channelId = id(),
    businessId = id(),
    accountId = id(),
    statementId = id();
  const target = { statementId, id: id(), sourceRow: 2 };
  const review: CsvReview = {
    schemaVersion: 1,
    businessId,
    channelId,
    accountId,
    reviewSha256: 'a'.repeat(64),
    retainedStatementId: null,
    matches: [
      { record: 2, kind: 'same', total: 1, options: [target] },
      { record: 3, kind: 'check', total: 1, options: [{ statementId, id: id(), sourceRow: null }] },
    ],
  };
  expect(parseCsvReview(review, businessId, channelId, input)).toEqual(review);
  for (const change of [
    { businessId: id() },
    { channelId: id() },
    { reviewSha256: 'bad' },
    { matches: [...review.matches].reverse() },
    { matches: [{ ...review.matches[0], total: 2 }] },
    { matches: [{ ...review.matches[0], record: 4 }] },
  ])
    fails(() => parseCsvReview({ ...review, ...change }, businessId, channelId, input));
  const decide = (current: CsvReview, value: string) =>
    reviewedStatement(input, current, new Map([[3, value]]));
  expect(() => decide(review, 'missing')).toThrow(StatementFileError);
  expect(() => decide({ ...review, retainedStatementId: id() }, 'distinct')).toThrow(StatementFileError);
  for (const edit of [{ kind: 'conflict' as const }, { total: 21 }, { options: [target] }]) {
    expect(() =>
      decide({ ...review, matches: [review.matches[0]!, { ...review.matches[1]!, ...edit }] }, target.id),
    ).toThrow(StatementFileError);
  }
  const evidence = decide(review, 'distinct');
  expect(evidence.links).toEqual([
    { record: 2, id: target.id, statementId },
    { record: 3, id: null, statementId: null },
  ]);
  const source = { businessId, statementId, schemaVersion: 1, csv: evidence, fileSha256: 'b'.repeat(64) };
  expect(parseCsvSource(source, businessId, statementId)?.csv).toEqual(evidence);
  fails(() => parseCsvSource(source, businessId, id()));
  for (const links of [
    [...evidence.links].reverse(),
    [...evidence.links, ...evidence.links],
    [{ record: 1, id: null, statementId: null }],
    [{ record: 2, id: null, statementId }],
    [{ record: 2, id: target.id, statementId, extra: 'no' }],
  ])
    fails(() => parseCsvEvidence({ ...evidence, links }));
  const draft = {
    channelId,
    channelVersion: '1',
    rows: evidence,
    fileSha256: source.fileSha256,
    startsOn: '2025-01-01',
    endsOn: '2025-01-31',
    openingCents: '0',
    closingCents: '300',
    dateConvention: 'Posted',
    completenessEvidence: 'Every entry checked',
  };
  expect(parseStagingEnvelope(draft, true).draft.rows).toEqual(csvBookRows(input));
  fails(() => parseStagingEnvelope(draft, false));
  fails(() => parseStagingEnvelope({ ...draft, rows: { ...evidence, rows: [] } }, true));
});
it('preserves another interrupted save and rejects malformed or duplicate storage fields', () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
    removeItem: (k: string) => storage.delete(k),
  });
  const ref = { statementId: id(), recoveryEpoch: id(), operationId: id() },
    other = { ...ref, operationId: id() };
  reserveStatementPointer('key', ref);
  reserveStatementPointer('key', ref);
  expect(() => reserveStatementPointer('key', other)).toThrow();
  expect(releaseStatementPointer('key', other)).toEqual(ref);
  expect(releaseStatementPointer('key', ref)).toBeNull();
  storage.set('key', '{"operationId":"' + id() + '",' + JSON.stringify(ref).slice(1));
  expect(() => readStatementPointer('key')).toThrow();
  expect(() => reserveStatementPointer('key', other)).toThrow();
  expect(storage.has('key')).toBe(true);
});
