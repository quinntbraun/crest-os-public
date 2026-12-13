import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, it } from 'vitest';
import { recoveryRowFingerprint } from '../../src/tooling/recovery-row-fingerprint';
import { recoveryLedgerEntries } from '../../src/tooling/recovery-ledger-entries';
import type { RecoveryBackupSnapshot } from '../../src/tooling/recovery-backup-lease';
import {
  checkDatabaseParts,
  restoreDatabaseParts,
  sealDatabaseParts,
  recoveryDatabasePartBytes,
  type RecoveryDatabasePart,
} from '../../src/tooling/recovery-database-volumes';
import { parseArchiveMetadata178, parseRecoveryJson } from '../../src/tooling/recovery-json';

const hash = (input: string | Uint8Array) => createHash('sha256').update(input).digest('hex');
const signal = () => new AbortController().signal;

it('orders every byte and retains duplicates across allocation boundaries like a C-collated PG17 multiset', () => {
  const record = recoveryRowFingerprint();
  const rows = Array.from({ length: 17024 }, (_, i) => hash(String((i * 77) % 13311)));
  rows.push(
    '8'.repeat(63) + '1',
    '8'.repeat(64),
    '8'.repeat(63) + '3',
    '8'.repeat(63) + '3',
    'f'.repeat(64),
    '0'.repeat(64),
  );
  for (const row of rows) record.append(Buffer.from(row, 'hex'));
  expect(record.finish(signal())).toBe(hash(rows.sort().join('')));
  expect(() => record.finish(signal())).toThrow();
  expect(() => record.append(Buffer.alloc(32))).toThrow();
  expect(() => recoveryRowFingerprint().append(Buffer.alloc(31))).toThrow();
  expect(recoveryRowFingerprint().finish(signal())).toBe(hash(''));
  const cancelled = AbortSignal.abort();
  expect(() => recoveryRowFingerprint().finish(cancelled)).toThrow();
});
const current = '0180baad-594c-4f4c-914a-88509fc04016';
async function ledger(n: number, version: number, modify?: (i: number, row: Record<string, string>) => void) {
  let index = 0,
    closed = false;
  const query = (async (sql: string) => {
    const rows: Record<string, string>[] = [];
    if (sql.startsWith('FETCH')) {
      for (let i = 0; i < 2048 && index < n; i++, index++) {
        const row = {
          business_id: current,
          entry_id: '00000000-0000-4000-a000-' + String(index).padStart(12, '0'),
          line_count: '2',
          debit: '99999999999999999',
          credit: '99999999999999999',
        };
        modify?.(index, row);
        rows.push(row);
      }
    } else if (sql.startsWith('CLOSE')) closed = true;
    return { rows };
  }) as RecoveryBackupSnapshot['query'];
  try {
    return await recoveryLedgerEntries(query, version);
  } finally {
    expect(closed).toBe(true);
  }
}
it('reduces a large ledger to a deterministic, cent-exact control and preserves legacy inline data', async () => {
  const a = await ledger(4145, 178);
  expect(a.totalDebit).toBe(99999999999999999n * 4145n);
  expect(a.totalCredit).toBe(a.totalDebit);
  expect(a.entries).toMatchObject({
    entryCount: '4145',
    lineCount: '8290',
    sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
  expect(await ledger(4145, 178)).toEqual(a);
  expect((await ledger(4145, 177)).entries).toHaveLength(4145);
  const changed = await ledger(4145, 178, (i, row) => {
    if (i === 4100) row.line_count = '3';
  });
  expect(changed.entries).not.toEqual(a.entries);
});
it('closes a streamed ledger on imbalance, duplicate, invalid or out-of-order entries', async () => {
  for (const key of ['credit', 'debit', 'line_count', 'business_id', 'entry_id'])
    await expect(
      ledger(4200, 178, (i, row) => {
        if (i === 4097) row[key] = '0';
      }),
    ).rejects.toThrow();
  await expect(
    ledger(4200, 178, (i, row) => {
      if (i === 4097) row.entry_id = '00000000-0000-4000-a000-000000004096';
    }),
  ).rejects.toThrow();
});
function fixture(content: Buffer, offset = 0): RecoveryDatabasePart {
  const plaintext = { sha256: hash(content), byteSize: content.length };
  return {
    offset,
    plaintext,
    artifact: {
      key: randomUUID(),
      versionId: randomUUID(),
      retainUntil: '2029-01-01T00:00:00.000Z',
      byteSize: plaintext.byteSize + 300,
      sha256: hash('encrypted'),
    },
  };
}
it('reassembles verified private parts and discards incomplete or substituted restoration files', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'database-parts-'));
  try {
    const bytes = Buffer.from('PGDMP fictional data'),
      part = fixture(bytes);
    const source = async (data: Buffer) => {
      const path = join(workspace, randomUUID());
      await writeFile(path, data, { mode: 0o600, flag: 'wx' });
      return path;
    };
    for (const [file, expected, data] of [
      [part, part.plaintext, Buffer.alloc(bytes.length)],
      [part, part.plaintext, Buffer.from('PGDMP')],
      [part, { ...part.plaintext, sha256: hash('other') }, bytes],
      [fixture(Buffer.from('OTHER')), fixture(Buffer.from('OTHER')).plaintext, Buffer.from('OTHER')],
    ] as const) {
      await expect(
        restoreDatabaseParts([file], expected, workspace, () => source(data), signal()),
      ).rejects.toThrow();
      expect(await readdir(workspace)).toEqual([]);
    }
    const output = await restoreDatabaseParts(
      [part],
      part.plaintext,
      workspace,
      () => source(bytes),
      signal(),
    );
    expect(await readFile(output)).toEqual(bytes);
    expect(await readdir(workspace)).toHaveLength(1);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});
it('rejects holes, repeated vault keys, reordered parts and implausible ciphertext before retrieval', () => {
  const fixturePart = fixture(Buffer.from('PGDMP'));
  const first = {
    ...fixturePart,
    plaintext: { ...fixturePart.plaintext, byteSize: recoveryDatabasePartBytes },
    artifact: { ...fixturePart.artifact, byteSize: recoveryDatabasePartBytes + 500 },
  };
  const last = fixture(Buffer.from('last'), recoveryDatabasePartBytes);
  const target = { byteSize: recoveryDatabasePartBytes + 4, sha256: hash('aggregate') };
  checkDatabaseParts([first, last], target);
  for (const parts of [
    [],
    [first],
    [last, first],
    [first, { ...last, offset: last.offset - 1 }],
    [first, { ...last, artifact: { ...last.artifact, key: first.artifact.key } }],
    [first, { ...last, artifact: { ...last.artifact, byteSize: 1024 * 1024 } }],
  ]) {
    expect(() => checkDatabaseParts(parts, target)).toThrow();
  }
});
it('validates PGDMP across stream chunks and releases the staging buffer on all exits', async () => {
  const bytes = Buffer.from('PGDMP multi-chunk');
  async function* chunks() {
    yield bytes.subarray(0, 1);
    yield bytes.subarray(1);
  }
  let staged: Buffer | undefined;
  const result = await sealDatabaseParts(
    chunks(),
    async (part) => {
      staged = part;
      return {
        path: 'synthetic',
        plaintext: { byteSize: part.length, sha256: hash(part) },
        ciphertext: { byteSize: part.length + 200, sha256: hash('age') },
      };
    },
    signal(),
  );
  expect(result.plaintext).toEqual({ byteSize: bytes.length, sha256: hash(bytes) });
  expect(result.parts).toHaveLength(1);
  expect(staged).toEqual(Buffer.alloc(bytes.length));
  async function* bad() {
    yield Buffer.from('plain');
  }
  await expect(
    sealDatabaseParts(
      bad(),
      async () => {
        throw Error('unexpected transfer');
      },
      signal(),
    ),
  ).rejects.toThrow('RECOVERY_DATABASE_VOLUMES_REQUIRED');
});
it('grants the private index parser its own bounded size without weakening ordinary metadata', () => {
  const text = JSON.stringify({ data: 'x'.repeat(8388608) });
  expect(() => parseRecoveryJson(text)).toThrow();
  expect(parseArchiveMetadata178(text)).toHaveProperty('data');
  for (const invalid of [
    '{"count":7,"count":8}',
    '[9007199254740993]',
    '{"__proto__":{},"__proto__":null}',
    '[]{}',
    '[1.5]',
  ])
    expect(() => parseArchiveMetadata178(invalid)).toThrow();
});
