import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { fingerprintPostedEvents, verifyPostedEvents } from '../../src/tooling/recovery-event-state.ts';
import type { RecoveryBackupSnapshot } from '../../src/tooling/recovery-backup-lease.ts';

function reader(pages: unknown[][], mismatch = false) {
  const calls: { sql: string; values: unknown[] }[] = [];
  let open = false;
  const snapshot = {
    async query(sql: string, values: unknown[] = []) {
      calls.push({ sql, values });
      if (sql.startsWith('DECLARE ')) {
        expect(open).toBe(false);
        open = true;
      }
      if (sql.startsWith('CLOSE ')) {
        expect(open).toBe(true);
        open = false;
      }
      if (sql.startsWith('FETCH ')) {
        expect(open).toBe(true);
        return { rows: pages.shift() ?? [] };
      }
      if (sql.includes('verify_finance_event_posting')) {
        expect(calls.at(-2)).toEqual({
          sql: "SELECT set_config('crest.business_id',$1,true)",
          values: [values[0]],
        });
        const ids = values[1] as string[];
        return { rows: ids.map((id) => ({ id: mismatch ? 'wrong' : id })) };
      }
      return { rows: [] };
    },
  } as unknown as RecoveryBackupSnapshot;
  return { snapshot, calls, closed: () => !open };
}
function entry(s: string) {
  return { hash: createHash('sha256').update(s).digest() };
}
const businesses = [
  { businessId: 'A', eventCount: '2' },
  { businessId: 'B', eventCount: '1' },
];
const signal = new AbortController().signal;
describe('isolated posting checks on restored events', () => {
  it('reproduces the global fingerprint under separate tenant scopes and counts duplicates', async () => {
    const a = entry('a'),
      b = entry('b');
    const scoped = reader([[a], [b], [], [a], []]);
    const expected = {
      rowCount: '3',
      rowMultisetSha256: createHash('sha256')
        .update(
          [a, b, a]
            .map((e) => e.hash.toString('hex'))
            .sort()
            .join(''),
        )
        .digest('hex'),
    };
    expect(await fingerprintPostedEvents(scoped.snapshot, signal, businesses)).toEqual(expected);
    expect(scoped.calls.filter((c) => c.sql.startsWith('DECLARE')).map((c) => c.values)).toEqual([
      ['A'],
      ['B'],
    ]);
    expect(await fingerprintPostedEvents(reader([[a, a], [b]]).snapshot, signal)).toEqual(expected);
  });
  it.each([[[entry('1')], [], [entry('2'), entry('3')]], [[{ hash: Buffer.alloc(31) }]]])(
    'refuses cross-tenant count drift and malformed hashes',
    async (...pages) => {
      const target = reader(pages);
      await expect(fingerprintPostedEvents(target.snapshot, signal, businesses)).rejects.toThrow();
      expect(target.closed()).toBe(true);
    },
  );
  it('never reuses a business scope across boundaries or pages', async () => {
    const row = (business_id: string, id: string) => ({ business_id, id });
    const target = reader([[row('A', '1'), row('A', '2'), row('B', '3')], [row('B', '4')]]);
    expect(await verifyPostedEvents(target.snapshot, signal)).toBe(4);
    expect(
      target.calls.filter((c) => c.sql.includes('verify_finance_event_posting')).map((c) => c.values),
    ).toEqual([
      ['A', ['1', '2']],
      ['B', ['3']],
      ['B', ['4']],
    ]);
    expect(target.closed()).toBe(true);
  });
  it('rejects an equal number of different events', async () => {
    const target = reader([[{ business_id: 'A', id: '1' }]], true);
    await expect(verifyPostedEvents(target.snapshot, signal)).rejects.toThrow();
    expect(target.closed()).toBe(true);
  });
  it('cancels without leaving either cursor open', async () => {
    const cancelled = AbortSignal.abort(),
      target = reader([]);
    await expect(verifyPostedEvents(target.snapshot, cancelled)).rejects.toThrow();
    expect(target.closed()).toBe(true);
    await expect(fingerprintPostedEvents(target.snapshot, cancelled, businesses)).rejects.toThrow();
    expect(target.closed()).toBe(true);
  });
});
