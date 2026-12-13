import { createHash } from 'node:crypto';

// A single ORDER BY over millions of JSON rows can exhaust the first FETCH
// deadline before yielding a single row. Keep only binary digests, read in
// bounded pages and emit the exact same C-collated hexadecimal multiset.
// No row contents or hashes spill to the filesystem.
const width = 32;
const chunkRows = 16384;
const maxRows = 12000000;

function ensure(condition: unknown): asserts condition {
  if (!condition) throw Error('RECOVERY_ROW_FINGERPRINT_REQUIRED');
}

export function recoveryRowFingerprint() {
  const chunks: Buffer[] = [];
  let count = 0;
  let complete = false;
  function chunk(index: number) {
    return chunks[Math.floor(index / chunkRows)]!;
  }
  function offset(index: number) {
    return (index % chunkRows) * width;
  }
  function compare(a: number, b: number) {
    const left = chunk(a),
      right = chunk(b);
    const i = offset(a),
      j = offset(b);
    // The prefix comparison avoids allocating a pair of slices for each
    // comparison. Ties must still be ordered on all remaining bytes.
    const difference = left.readUInt32BE(i) - right.readUInt32BE(j);
    return difference || left.compare(right, j, j + width, i, i + width);
  }
  return {
    append(hash: unknown) {
      ensure(!complete && count < maxRows && Buffer.isBuffer(hash) && hash.length === width);
      if (count % chunkRows === 0) chunks.push(Buffer.allocUnsafe(chunkRows * width));
      hash.copy(chunk(count), offset(count));
      count++;
    },
    finish(signal: AbortSignal) {
      signal.throwIfAborted();
      ensure(!complete);
      complete = true;
      const order = new Uint32Array(count);
      for (let i = 0; i < count; i++) order[i] = i;
      order.sort(compare);
      const digest = createHash('sha256');
      const output = Buffer.allocUnsafe(16384);
      let written = 0;
      for (const index of order) {
        const start = offset(index);
        chunk(index).copy(output, written, start, start + width);
        written += width;
        if (written === output.length) {
          signal.throwIfAborted();
          digest.update(output.toString('hex'));
          written = 0;
        }
      }
      if (written) digest.update(output.toString('hex', 0, written));
      chunks.length = 0;
      return digest.digest('hex');
    },
  };
}
