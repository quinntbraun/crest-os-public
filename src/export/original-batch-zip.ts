// Original bundles are stored without compression. Read only the exact ZIP
// layout the exporter produces. Local headers, offsets, CRCs, end markers
// and the central directory must agree before any original can be accepted.
// SHA-256 checks against the separate inventory are still required by callers.
export const originalBatchMaximum = 33_554_432;
const attachment = /^attachments\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|pdf|heic)$/;
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let value = i;
  for (let n = 0; n < 8; n++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value >>> 0;
});
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]!) & 0xff]!;
  return ~crc >>> 0;
}
function check(value: unknown): asserts value {
  if (!value) throw Error('ORIGINAL_BATCH_FORMAT_REQUIRED');
}

// No names are passed to the operating system. Returned views alias the
// caller's bounded buffer, so one wipe disposes of every member.
export function readOriginalBatch(bytes: Uint8Array) {
  check(bytes.byteLength >= 22 && bytes.byteLength <= originalBatchMaximum);
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (at: number) => data.getUint16(at, true);
  const u32 = (at: number) => data.getUint32(at, true);
  const end = bytes.byteLength - 22;
  check(u32(end) === 0x06054b50 && u32(end + 4) === 0 && u16(end + 20) === 0);
  const count = u16(end + 8),
    start = u32(end + 16);
  check(count >= 2 && count <= 26 && u16(end + 10) === count && start + u32(end + 12) === end);
  const members: Record<string, Uint8Array> = Object.create(null);
  let local = 0,
    directory = start;
  for (let i = 0; i < count; i++) {
    check(local + 30 <= start && directory + 46 <= end);
    check(u32(local) === 0x04034b50 && u16(local + 4) === 20 && u32(local + 6) === 0);
    check(u32(directory) === 0x02014b50 && u16(directory + 4) === 20);
    for (let j = 0; j < 26; j++) check(bytes[local + 4 + j] === bytes[directory + 6 + j]);
    check(
      u16(local + 28) === 0 &&
        u32(directory + 32) === 0 &&
        u16(directory + 36) === 0 &&
        u32(directory + 38) === 0 &&
        u32(directory + 42) === local,
    );
    const length = u16(local + 26),
      size = u32(local + 18);
    const from = local + 30 + length,
      to = from + size,
      next = directory + 46 + length;
    check(length > 0 && length <= 128 && size > 0 && size === u32(local + 22) && next <= end && to <= start);
    let name = '';
    for (let j = 0; j < length; j++) {
      const byte = bytes[local + 30 + j]!;
      check(byte < 128 && byte === bytes[directory + 46 + j]);
      name += String.fromCharCode(byte);
    }
    check(
      i === 0 ? name === 'original_batch.json' && size < 131072 : attachment.test(name) && size <= 26_214_400,
    );
    check(!Object.hasOwn(members, name));
    const content = bytes.subarray(from, to);
    check(crc32(content) === u32(local + 14));
    members[name] = content;
    local = to;
    directory = next;
  }
  check(local === start && directory === end);
  return members;
}
