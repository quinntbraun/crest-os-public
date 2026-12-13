import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { mkdtemp, open, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileDigest, readVolume } from '../export/portability-zip.ts';
import type { PortableVolume } from '../export/portability-zip.ts';

function check(value: unknown): asserts value {
  if (!value) throw Error('SOURCE_EXPORT_SPOOL_REQUIRED');
}

// One ephemeral key per generation. No customer names or keys in paths.
// A new ordinal is never reused, even if writing a file fails mid-operation.
export async function createSourceVolumeSpool() {
  const directory = await mkdtemp(join(tmpdir(), 'crest-volumes-'));
  const secret = randomBytes(32);
  const prefix = randomBytes(8);
  const records = new Map<string, { volume: PortableVolume; nonce: Buffer; tag: Buffer }>();
  let sequence = 0,
    closed = false;
  const path = (volume: PortableVolume) => join(directory, volume.fileName + '.sealed');
  function binding(volume: PortableVolume) {
    return Buffer.from(JSON.stringify([volume.fileName, volume.bytes, volume.sha256]));
  }
  async function load(volume: PortableVolume, signal: AbortSignal) {
    signal.throwIfAborted();
    const known = records.get(volume.fileName);
    check(!closed && known && known.volume === volume);
    const file = await open(path(volume), 'r');
    try {
      const info = await file.stat();
      check(info.isFile() && info.size === volume.bytes);
      const ciphertext = Buffer.alloc(info.size);
      let offset = 0;
      while (offset < ciphertext.length) {
        signal.throwIfAborted();
        const { bytesRead } = await file.read(ciphertext, offset, ciphertext.length - offset, offset);
        check(bytesRead > 0);
        offset += bytesRead;
      }
      const decoder = createDecipheriv('aes-256-gcm', secret, known.nonce);
      decoder.setAAD(binding(volume));
      decoder.setAuthTag(known.tag);
      const bytes = decoder.update(ciphertext);
      try {
        check(
          !closed &&
            decoder.final().length === 0 &&
            bytes.length === volume.bytes &&
            fileDigest(bytes) === volume.sha256,
        );
        signal.throwIfAborted();
        return bytes;
      } catch (e) {
        bytes.fill(0);
        throw e;
      }
    } finally {
      await file.close();
    }
  }
  return Object.freeze({
    async write(volume: PortableVolume, bytes: Buffer, signal: AbortSignal) {
      signal.throwIfAborted();
      check(
        !closed &&
          ++sequence <= 1023 &&
          volume.fileName === 'crest_' + String(sequence).padStart(4, '0') + '.zip',
      );
      check(bytes.length <= 8388608 && bytes.length === volume.bytes && fileDigest(bytes) === volume.sha256);
      const nonce = Buffer.alloc(12);
      prefix.copy(nonce);
      nonce.writeUInt32BE(sequence, 8);
      const encoder = createCipheriv('aes-256-gcm', secret, nonce);
      encoder.setAAD(binding(volume));
      const ciphertext = encoder.update(bytes);
      check(encoder.final().length === 0);
      const file = await open(path(volume), 'wx', 0o600);
      try {
        await file.writeFile(ciphertext, { signal });
      } finally {
        await file.close();
      }
      records.set(volume.fileName, { volume, nonce, tag: encoder.getAuthTag() });
      // Verify the encrypted spool and every member before the plan can be
      // committed. Publication decrypts the sealed bytes again one at a time.
      const saved = await load(volume, signal);
      try {
        for (const member of readVolume(saved, volume)) {
          member.bytes.fill(0);
          signal.throwIfAborted();
        }
      } finally {
        saved.fill(0);
      }
    },
    load,
    async dispose() {
      closed = true;
      secret.fill(0);
      records.clear();
      await rm(directory, { recursive: true, force: true, maxRetries: 3 });
    },
    toJSON(): never {
      throw Error('PRIVATE_EXPORT_SPOOL');
    },
  });
}
export type SourceVolumeSpool = Awaited<ReturnType<typeof createSourceVolumeSpool>>;
