import { volumeMemberPattern } from './volume-manifest.ts';
import { createHash } from 'node:crypto';
import { crc32, deflateRaw, deflateRawSync, inflateRawSync } from 'node:zlib';
import { promisify } from 'node:util';

const compress = promisify(deflateRaw);
const maximumVolume = 8_388_608;
const maximumUnpacked = 67_108_864;
const maximumEntries = 1536;
const maximumEntry = 33_554_432;

export const fileDigest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

export type VolumeMember = Readonly<{ name: string; bytes: number; sha256: string }>;
export type PortableVolume = Readonly<{
  fileName: string;
  bytes: number;
  sha256: string;
  members: readonly VolumeMember[];
}>;
function check(value: unknown): asserts value {
  if (!value) throw Error('PORTABLE_VOLUME_INVALID');
}

// A fixed ZIP32 subset. No paths, extra fields, comments, descriptors, symlinks
// or external compression programs. Native deflate runs off the event loop.
type Entry = { member: VolumeMember; data: Buffer; crc: number };
function header(entry: Entry, central: boolean, offset: number) {
  const start = central ? 46 : 30;
  const bytes = Buffer.alloc(start + entry.member.name.length);
  bytes.writeUInt32LE(central ? 0x02014b50 : 0x04034b50);
  if (central) {
    bytes.writeUInt16LE(20, 4);
    bytes.writeUInt32LE(offset, 42);
  }
  const at = central ? 6 : 4;
  bytes.writeUInt16LE(20, at);
  bytes.writeUInt16LE(8, at + 4);
  bytes.writeUInt16LE(33, at + 8); // 1980-01-01, no local environment metadata
  bytes.writeUInt32LE(entry.crc, at + 10);
  bytes.writeUInt32LE(entry.data.length, at + 14);
  bytes.writeUInt32LE(entry.member.bytes, at + 18);
  bytes.writeUInt16LE(entry.member.name.length, at + 22);
  bytes.write(entry.member.name, start, 'ascii');
  return bytes;
}

function assemble(entries: readonly Entry[], size: number) {
  const contents: Buffer[] = [],
    directory: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const local = header(entry, false, offset);
    contents.push(local, entry.data);
    directory.push(header(entry, true, offset));
    offset += local.length + entry.data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(size - offset - 22, 12);
  end.writeUInt32LE(offset, 16);
  const archive = Buffer.concat([...contents, ...directory, end]);
  check(archive.length === size && archive.length <= maximumVolume);
  return archive;
}

export function createVolumeWriter(
  save: (volume: PortableVolume, data: Buffer) => Promise<void>,
  signal: AbortSignal,
) {
  const seen = new Set<string>();
  const volumes: PortableVolume[] = [];
  let entries: Entry[] = [],
    size = 22,
    unpacked = 0;
  async function flush() {
    signal.throwIfAborted();
    if (!entries.length) return;
    check(volumes.length < 1023);
    const data = assemble(entries, size);
    const volume = Object.freeze({
      fileName: 'crest_' + String(volumes.length + 1).padStart(4, '0') + '.zip',
      bytes: data.length,
      sha256: fileDigest(data),
      members: Object.freeze(entries.map((entry) => entry.member)),
    });
    try {
      await save(volume, data);
      signal.throwIfAborted();
      volumes.push(volume);
    } finally {
      data.fill(0);
      for (const entry of entries) entry.data.fill(0);
      size = 22;
      unpacked = 0;
      entries = [];
    }
  }
  async function add(name: string, bytes: Uint8Array) {
    signal.throwIfAborted();
    check(
      volumeMemberPattern.test(name) &&
        !seen.has(name) &&
        seen.size < 30000 &&
        bytes.length > 0 &&
        bytes.length <= maximumEntry,
    );
    const member = Object.freeze({ name, bytes: bytes.length, sha256: fileDigest(bytes) });
    const data =
      bytes.length < 4096 ? deflateRawSync(bytes, { level: 3 }) : await compress(bytes, { level: 3 });
    const cost = data.length + 76 + 2 * name.length;
    check(cost + 22 <= maximumVolume);
    if (
      size + cost > maximumVolume ||
      unpacked + bytes.length > maximumUnpacked ||
      entries.length === maximumEntries
    )
      await flush();
    signal.throwIfAborted();
    seen.add(name);
    entries.push({ member, data, crc: crc32(bytes) });
    size += cost;
    unpacked += bytes.length;
    return member;
  }
  return Object.freeze({
    add,
    flush,
    async finish() {
      await flush();
      check(volumes.length);
      return Object.freeze([...volumes]);
    },
  });
}

// Only the exact public ZIP dialect above is accepted by the offline verifier.
// The independent central directory check rejects aliases and hidden members.
// Cap deflate output before allocating even if supplied a forged input length.
export function* readVolume(
  archive: Buffer,
  expected: PortableVolume,
): Generator<{ name: string; bytes: Buffer }> {
  check(
    archive.length === expected.bytes &&
      archive.length <= maximumVolume &&
      archive.length >= 22 &&
      fileDigest(archive) === expected.sha256,
  );
  const end = archive.subarray(-22);
  check(end.readUInt32LE() === 0x06054b50 && end.readUInt32LE(4) === 0 && end.readUInt16LE(20) === 0);
  check(
    expected.members.length > 0 &&
      expected.members.length <= maximumEntries &&
      end.readUInt16LE(8) === expected.members.length &&
      end.readUInt16LE(10) === expected.members.length,
  );
  const start = end.readUInt32LE(16);
  check(start + end.readUInt32LE(12) === archive.length - 22);
  let offset = 0,
    directory = start,
    unpacked = 0;
  const seen = new Set<string>();
  for (const member of expected.members) {
    check(
      volumeMemberPattern.test(member.name) &&
        !seen.has(member.name) &&
        Number.isSafeInteger(member.bytes) &&
        member.bytes > 0 &&
        member.bytes <= maximumEntry,
    );
    seen.add(member.name);
    unpacked += member.bytes;
    check(unpacked <= maximumUnpacked && offset + 30 <= start);
    const from = offset + 30 + member.name.length,
      to = from + archive.readUInt32LE(offset + 18);
    check(to <= start && from < to);
    const entry = { member, data: archive.subarray(from, to), crc: archive.readUInt32LE(offset + 14) };
    check(archive.subarray(offset, from).equals(header(entry, false, offset)));
    const next = directory + 46 + member.name.length;
    check(archive.subarray(directory, next).equals(header(entry, true, offset)));
    // zlib accepts bytes following the end of a deflate stream. The archive
    // profile doesn't. Node's info result reports the consumed input length.
    const result = inflateRawSync(entry.data, { maxOutputLength: member.bytes, info: true }) as unknown as {
      buffer: Buffer;
      engine: { bytesWritten: number };
    };
    const data = result.buffer;
    try {
      check(
        result.engine.bytesWritten === entry.data.length &&
          data.length === member.bytes &&
          crc32(data) === entry.crc &&
          fileDigest(data) === member.sha256,
      );
    } catch (error) {
      data.fill(0);
      throw error;
    }
    yield { name: member.name, bytes: data };
    directory = next;
    offset = to;
  }
  check(directory === archive.length - 22 && offset === start);
}
