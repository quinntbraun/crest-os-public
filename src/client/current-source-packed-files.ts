import { isPackedSource } from '../security/source-export-profile.ts';
// Data-only projection into the existing v1 verifier. Shared physical bytes
// never grant authority; each selected logical file retains its original hash.
type Binding = Readonly<{
  businessId: string;
  generationId: string;
  appReleaseId: string;
  sourceSchemaVersion: number;
}>;
type Part = Readonly<{ name: string; bytes: Uint8Array }>;
const encoder = new TextEncoder(),
  hash = /^[a-f0-9]{64}$/;
function require(value: unknown): asserts value {
  if (!value) throw Error('CURRENT_SOURCE_PACKED_FILES_REVIEW_REQUIRED');
}
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  require(
    value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).length === keys.length &&
      keys.every((key) => Object.hasOwn(value, key)),
  );
  return value as Record<string, unknown>;
}
async function digest(bytes: Uint8Array) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)))]
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('');
}
export async function unpackCurrentSourceLogicalFiles(
  manifest: string,
  parts: readonly Part[],
  binding: Binding,
  signal: AbortSignal,
  selection?: readonly string[],
) {
  const output: { name: string; bytes: Uint8Array }[] = [];
  try {
    require(!signal.aborted && encoder.encode(manifest).length <= 4194304);
    const root = object(JSON.parse(manifest), [
      'formatVersion',
      'profile',
      'businessId',
      'generationId',
      'appReleaseId',
      'sourceSchemaVersion',
      'observedAt',
      'totalEncodedBytes',
      'totalDecodedBytes',
      'files',
      'completePortableExport',
      'completeBackup',
      'physicalParts',
    ]);
    require(
      JSON.stringify(root) + '\n' === manifest &&
        root.formatVersion === 2 &&
        root.profile === 'crest.current-source-logical-files.v2' &&
        isPackedSource(binding.sourceSchemaVersion) &&
        root.sourceSchemaVersion === binding.sourceSchemaVersion &&
        Object.entries(binding).every(([key, value]) => root[key] === value),
    );
    require(
      Array.isArray(root.files) &&
        root.files.length >= 1 &&
        root.files.length <= 1024 &&
        Array.isArray(root.physicalParts) &&
        root.physicalParts.length >= 1 &&
        root.physicalParts.length <= 1024 &&
        integer(root.totalEncodedBytes, 1, 67108864) &&
        root.totalEncodedBytes + encoder.encode(manifest).length <= 67108864,
    );
    const declared = new Map<
      string,
      { bytes: number; sha256: string; ranges: { start: number; end: number }[] }
    >();
    let total = 0;
    for (const raw of root.physicalParts) {
      const part = object(raw, ['name', 'bytes', 'sha256']);
      require(
        typeof part.name === 'string' &&
          /^current_file_0000_part_\d{4}\.txt$/.test(part.name) &&
          !declared.has(part.name) &&
          integer(part.bytes, 1, 4194304) &&
          typeof part.sha256 === 'string' &&
          hash.test(part.sha256),
      );
      total += part.bytes;
      declared.set(part.name, { bytes: part.bytes, sha256: part.sha256, ranges: [] });
    }
    require(total === root.totalEncodedBytes);
    const wanted = selection ? new Set(selection) : undefined;
    require(!wanted || (wanted.size === selection!.length && wanted.size <= 1024));
    const needed = new Set<string>();
    let references = 0;
    const files = root.files.map((raw) => {
      const file = object(raw, [
        'name',
        'contentType',
        'encoding',
        'bytes',
        'sha256',
        'encodedBytes',
        'encodedSha256',
        'parts',
      ]);
      require(
        typeof file.name === 'string' &&
          Array.isArray(file.parts) &&
          file.parts.length >= 1 &&
          file.parts.length <= 1024,
      );
      const selected = !wanted || wanted.has(file.name);
      const pieces = file.parts.map((rawPiece) => {
        const piece = object(rawPiece, [
          'name',
          'offsetBytes',
          'bytes',
          'sha256',
          'physicalName',
          'physicalOffsetBytes',
        ]);
        require(
          typeof piece.physicalName === 'string' &&
            integer(piece.physicalOffsetBytes, 0, 4194303) &&
            integer(piece.bytes, 1, 4194304),
        );
        const physical = declared.get(piece.physicalName);
        require(physical && piece.physicalOffsetBytes + piece.bytes <= physical.bytes);
        physical.ranges.push({
          start: piece.physicalOffsetBytes,
          end: piece.physicalOffsetBytes + piece.bytes,
        });
        require(++references <= 1024);
        if (selected) needed.add(piece.physicalName);
        return piece;
      });
      return { file, pieces, selected };
    });
    for (const physical of declared.values()) {
      let cursor = 0;
      for (const range of physical.ranges.sort((a, b) => a.start - b.start)) {
        require(range.start === cursor);
        cursor = range.end;
      }
      require(cursor === physical.bytes);
    }
    require(parts.length === needed.size);
    const supplied = new Map<string, Uint8Array>();
    for (const raw of parts) {
      require(
        !signal.aborted &&
          typeof raw.name === 'string' &&
          needed.has(raw.name) &&
          !supplied.has(raw.name) &&
          raw.bytes instanceof Uint8Array,
      );
      const expected = declared.get(raw.name)!;
      require(raw.bytes.length === expected.bytes && (await digest(raw.bytes)) === expected.sha256);
      supplied.set(raw.name, raw.bytes);
    }
    const projected = files.map(({ file, pieces, selected }) => ({
      ...file,
      parts: pieces.map((piece) => {
        const { physicalName, physicalOffsetBytes, ...original } = piece;
        if (selected) {
          const bytes = new Uint8Array(
            supplied
              .get(physicalName as string)!
              .subarray(
                physicalOffsetBytes as number,
                (physicalOffsetBytes as number) + (piece.bytes as number),
              ),
          );
          require(typeof piece.name === 'string');
          output.push({ name: piece.name, bytes });
        }
        return original;
      }),
    }));
    const originalRoot = { ...root };
    delete originalRoot.physicalParts;
    require(!signal.aborted);
    return {
      manifest:
        JSON.stringify({
          ...originalRoot,
          formatVersion: 1,
          profile: 'crest.current-source-logical-files.v1',
          files: projected,
        }) + '\n',
      parts: output,
    };
  } catch {
    for (const part of output) part.bytes.fill(0);
    throw Error('CURRENT_SOURCE_PACKED_FILES_REVIEW_REQUIRED');
  }
}
