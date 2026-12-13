import { fileDigest } from '../export/portability-zip.ts';
import type { createVolumeWriter } from '../export/portability-zip.ts';
import { formatClosingBaseCsvRows } from './current-business-source-csv.ts';
import type { BusinessBatch, BusinessStreamRow } from './business-source-stream.ts';

type Writer = ReturnType<typeof createVolumeWriter>;
export type PortablePiece = Readonly<{
  name: string;
  bytes: number;
  sha256: string;
  members: readonly string[];
}>;
export type CsvRange = Readonly<{
  firstRow: number;
  records: number;
  data: PortablePiece;
  escapes: PortablePiece | null;
}>;
export type VolumeTable = Readonly<{
  source: string;
  columns: readonly string[];
  types: Readonly<Record<string, string>>;
  primaryKey: readonly string[];
  records: number;
  files: readonly CsvRange[];
}>;

const pieceBytes = 6 * 1024 * 1024;
export const volumeJson = (value: unknown) => Buffer.from(JSON.stringify(value) + '\n');
function check(value: unknown): asserts value {
  if (!value) throw Error('SOURCE_EXPORT_TABLE_REQUIRED');
}

export async function writePortablePiece(
  writer: Writer,
  name: string,
  bytes: Uint8Array,
): Promise<PortablePiece> {
  check(bytes.length > 0 && bytes.length <= 134217728);
  const members: string[] = [];
  for (let start = 0; start < bytes.length; start += pieceBytes) {
    const memberName =
      bytes.length <= pieceBytes ? name : name + '.part' + String(members.length + 1).padStart(3, '0');
    const member = await writer.add(memberName, bytes.subarray(start, start + pieceBytes));
    members.push(member.name);
  }
  return Object.freeze({
    name,
    bytes: bytes.length,
    sha256: fileDigest(bytes),
    members: Object.freeze(members),
  });
}

// A CSV part always contains its own header. Rows never span CSV files, even
// for large closing payloads. Byte fragments are rejoined and verified first.
export function createVolumeRecords(writer: Writer) {
  const dictionary: VolumeTable[] = [];
  let source: string | undefined;
  let pending: BusinessStreamRow[] = [],
    files: CsvRange[] = [];
  let length = 0,
    written = 0,
    total = 0;
  async function flush(columns: readonly string[]) {
    check(source);
    const base = source.replace('.', '_') + '_' + String(files.length + 1).padStart(6, '0');
    const { bytes, escapes } = formatClosingBaseCsvRows(columns, pending);
    try {
      const data = await writePortablePiece(writer, base + '.csv', bytes);
      const map = escapes.length
        ? await writePortablePiece(writer, base + '_escapes.json', volumeJson(escapes))
        : null;
      files.push(Object.freeze({ firstRow: written + 1, records: pending.length, data, escapes: map }));
      written += pending.length;
      length = 0;
      pending = [];
    } finally {
      bytes.fill(0);
    }
  }
  return Object.freeze({
    async append({ table, offset, rows, complete }: BusinessBatch) {
      source ??= table.source;
      check(source === table.source && offset === written + pending.length);
      for (const row of rows) {
        let size = 3 * table.columns.length;
        for (const column of table.columns) size += row[column]?.length ?? 2;
        if (pending.length && (length + size > 2_600_000 || pending.length >= 10000))
          await flush(table.columns);
        length += size;
        pending.push(row);
      }
      if (!complete) return;
      if (pending.length || !files.length) await flush(table.columns);
      check(written === Number(table.recordCount));
      dictionary.push(
        Object.freeze({
          source,
          columns: table.columns,
          types: table.types,
          primaryKey: table.primaryKey,
          records: written,
          files: Object.freeze(files),
        }),
      );
      total += written;
      check(Number.isSafeInteger(total));
      source = undefined;
      written = 0;
      files = [];
    },
    finish() {
      check(!source && dictionary.length > 0);
      return Object.freeze({ tables: Object.freeze(dictionary), records: total });
    },
  });
}
