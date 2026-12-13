import { isPackedSource } from './source-export-profile.ts';
import 'server-only';
import { createHash } from 'node:crypto';
import { formatCurrentSourceLogicalFiles } from './current-source-logical-files.ts';
import { readCurrentSourceLogicalFiles } from '../client/current-source-logical-files.ts';
import type { CurrentLogicalBinding } from '../client/current-source-logical-files.ts';
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
export async function formatPackedCurrentSourceLogicalFiles(
  inputs: Parameters<typeof formatCurrentSourceLogicalFiles>[0],
  binding: CurrentLogicalBinding,
  observedAt: string,
  signal: AbortSignal,
) {
  if (!isPackedSource(binding.sourceSchemaVersion))
    throw Error('CURRENT_SOURCE_PACKED_FILES_REVIEW_REQUIRED');
  const original = await formatCurrentSourceLogicalFiles(inputs, binding, observedAt, signal),
    root = JSON.parse(original.manifest),
    locations = new Map<string, { physicalName: string; physicalOffsetBytes: number }>(),
    parts: {
      name: string;
      contentType: 'text/plain; charset=utf-8';
      content: string;
      bytes: number;
      sha256: string;
    }[] = [];
  let group: Buffer[] = [],
    size = 0;
  function flush() {
    if (!group.length) return;
    const bytes = Buffer.concat(group, size),
      name = 'current_file_0000_part_' + String(parts.length + 1).padStart(4, '0') + '.txt';
    parts.push({
      name,
      contentType: 'text/plain; charset=utf-8',
      content: bytes.toString('utf8'),
      bytes: size,
      sha256: sha(bytes),
    });
    bytes.fill(0);
    for (const chunk of group) chunk.fill(0);
    group = [];
    size = 0;
  }
  try {
    for (const part of original.parts) {
      signal.throwIfAborted();
      if (size + part.bytes > 4194304) flush();
      const name = 'current_file_0000_part_' + String(parts.length + 1).padStart(4, '0') + '.txt';
      locations.set(part.name, { physicalName: name, physicalOffsetBytes: size });
      group.push(Buffer.from(part.content));
      size += part.bytes;
    }
    flush();
    const files = root.files.map((file: { parts: { name: string }[] }) => ({
      ...file,
      parts: file.parts.map((piece) => ({ ...piece, ...locations.get(piece.name) })),
    }));
    const manifest =
      JSON.stringify({
        ...root,
        formatVersion: 2,
        profile: 'crest.current-source-logical-files.v2',
        files,
        physicalParts: parts.map(({ name, bytes, sha256 }) => ({ name, bytes, sha256 })),
      }) + '\n';
    const verified = await readCurrentSourceLogicalFiles(
      manifest,
      parts.map((part) => ({ name: part.name, bytes: Buffer.from(part.content) })),
      binding,
      signal,
    );
    try {
      if (
        verified.length !== inputs.length ||
        verified.some(
          (file, index) =>
            file.name !== inputs[index]!.name || !Buffer.from(file.bytes).equals(inputs[index]!.bytes),
        )
      )
        throw Error();
    } finally {
      for (const file of verified) file.bytes.fill(0);
    }
    return Object.freeze({ manifest, parts: Object.freeze(parts.map((part) => Object.freeze(part))) });
  } catch {
    throw Error('CURRENT_SOURCE_PACKED_FILES_REVIEW_REQUIRED');
  } finally {
    for (const chunk of group) chunk.fill(0);
  }
}
