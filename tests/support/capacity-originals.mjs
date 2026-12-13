import assert from 'node:assert/strict';
import sharp from 'sharp';

// A deterministic set of large, distinct, camera-sized synthetic receipts.
// Rows are generated in memory one at a time. A retrieval test can regenerate
// a requested item from its purchase ordinal without storing 100 GB in Git.
export const growthOriginals = Object.freeze({ first: 50_001, last: 54_000 });

export async function growthReceipt(ordinal) {
  assert.equal(process.env.CREST_ENV, 'test');
  assert(Number.isInteger(ordinal) && ordinal >= growthOriginals.first && ordinal <= growthOriginals.last);
  const width = 3000,
    height = 2780,
    channels = 3;
  const pixels = Buffer.alloc(width * height * channels, 252);
  function bar(x, y, w, h, shade) {
    for (let i = y; i < y + h; i++) {
      const start = (i * width + x) * channels;
      pixels.fill(shade, start, start + w * channels);
    }
  }
  bar(250, 240, 1150, 128, 44);
  bar(250, 440, 2500, 4, 112);
  for (let y = 630; y <= 1950; y += 120) {
    bar(250, y, 1200 + (y % 280), 28, 136);
    bar(2280, y, 470, 28, 114);
  }
  bar(250, 2140, 2500, 8, 44);
  for (let bit = 0; bit < 16; bit++) bar(1300 + bit * 80, 2280, (ordinal >>> bit) & 1 ? 56 : 16, 180, 48);
  // A level-zero PNG makes file size independent of the compression ratio.
  const original = await sharp(pixels, { raw: { width, height, channels } })
    .png({ compressionLevel: 0 })
    .toBuffer();
  assert(original.byteLength >= 25_000_000 && original.byteLength <= 26_214_400);
  const { validateImage } = await import('../../src/files/image-validation.ts');
  const { source, validationVersion, preview } = await validateImage(original, 'image/png');
  const image = {
    status: 'PrivateValidatedCandidate',
    validationVersion,
    source,
    original: { sha256: source.sha256, byteSize: source.byteSize },
    preview: { byteSize: preview.byteSize, sha256: preview.sha256, contentType: preview.contentType, width: preview.width, height: preview.height },
  };
  return { original, preview: preview.bytes, image };
}

export async function growthBatch(first, last, pilot, onOriginal) {
  if (last < growthOriginals.first || first > growthOriginals.last) return pilot;
  const images = [];
  for (let ordinal = first; ordinal <= last; ordinal++) {
    if (ordinal < growthOriginals.first || ordinal > growthOriginals.last) {
      images.push(pilot);
      continue;
    }
    const receipt = await growthReceipt(ordinal);
    try {
      if (onOriginal) await onOriginal(ordinal, receipt);
      images.push(receipt.image);
    } finally {
      receipt.original.fill(0);
      receipt.preview.fill(0);
    }
  }
  return { images };
}
