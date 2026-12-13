import { it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { closeProof, eventProofProfile, validCloseProof } from '../../src/bookkeeping/period-close-proof';
import { periodCloseBatch } from '../../src/bookkeeping/period-close-batch';
import { periodCloseSourceReaders as readers } from '../../src/bookkeeping/period-close-source-snapshot';
vi.mock('server-only', () => ({}));
const sha = (text: string) => createHash('sha256').update(text).digest('hex');
const fingerprints = Array.from(
  { length: 10001 },
  (_, i) => '2026-10-10:' + String(i).padStart(10, '0') + ':' + sha('source ' + i),
);
it.each([1, 1023, 1024, 1025, 2048, 10001])('matches ordered SQL page and root framing for %i rows', (n) => {
  const rows = fingerprints.slice(0, n);
  const pages = [];
  for (let i = 0; i < n; i += 1024) pages.push(sha(rows.slice(i, i + 1024).join('\n')));
  const actual = closeProof(eventProofProfile, rows);
  expect(actual).toStrictEqual({
    profile: eventProofProfile,
    count: String(n),
    sha256: sha(pages.join('\n')),
  });
  expect(validCloseProof(actual, eventProofProfile)).toBe(true);
  if (n > 1) expect(closeProof(eventProofProfile, rows.reverse())).not.toEqual(actual);
});
it('refuses empty or ambiguous proof material and invalid counts', () => {
  for (const rows of [[], ['a\nb'], ['a\rb'], ['']])
    expect(() => closeProof(eventProofProfile, rows)).toThrow();
  const proof = closeProof(eventProofProfile, fingerprints);
  for (const extra of [
    { count: 0 },
    { count: '1.0' },
    { count: '01' },
    { count: '0' },
    { profile: 'bad' },
    { sha256: 'X'.repeat(64) },
    { more: true },
  ]) {
    expect(validCloseProof({ ...proof, ...extra }, eventProofProfile)).toBe(false);
  }
});

const args = [
  new Uint8Array(32),
  'session',
  'actor',
  'issuer',
  'subject',
  'provider',
  'expiry',
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '0',
];
const through = '2026-10-31';
const components = Object.fromEntries(
  Object.keys(readers).map((k) => [k, k === 'balances' ? { throughOn: through, asOfOn: through } : { k }]),
);
const sql = (name: string) => 'SELECT crest_commands.' + name + '($1) AS result';
it('binds one batch to a specific principal, period, generation and transaction', async () => {
  const query = vi.fn(async () => ({ components, trialBalance: { schemaVersion: 16 } }));
  const read = periodCloseBatch(query);
  for (const [key, name] of Object.entries(readers))
    expect(await read(sql(name), args)).toEqual(components[key]);
  const trial = sql('read_fictional_trial_balance_v16');
  expect(await read(trial, [...args.slice(0, 8), through])).toEqual({ schemaVersion: 16 });
  await expect(read(trial, [...args.slice(0, 8), '2026-11-30'])).rejects.toThrow();
  for (const index of [0, 2, 7, 8, 9]) {
    const changed = args.slice();
    changed[index] = 'changed';
    await expect(read(sql(readers.costs), changed)).rejects.toThrow();
  }
  expect(query).toHaveBeenCalledTimes(1);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('read_period_close_batch183'), args);
  await read(sql('read_fictional_opening_journal_status'), args.slice(0, 8));
  await periodCloseBatch(query)(sql(readers.costs), args);
  expect(query).toHaveBeenCalledTimes(3);
});
it('will not infer a missing source or incomplete control from other results', async () => {
  const missing = { ...components };
  delete missing.balances;
  const read = periodCloseBatch(async () => ({ components: missing, trialBalance: {} }));
  await expect(read(sql(readers.costs), args)).rejects.toThrow();
});
