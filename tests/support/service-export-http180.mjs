import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createSourceExportOriginalHttp } from '../../src/security/source-export-original-http.ts';

// The auth, source, custody and audit path is real. Only the final private
// object read is replaced by the bytes produced by the synthetic camera.
export function fieldOriginalFixture(httpConfig, provider, tokens, photos) {
  let corruption = false,
    calls = 0,
    wrongDomain = false;
  const denied = async () => {
    wrongDomain = true;
    throw Error('WRONG_PHOTO_STORE');
  };
  const handler = createSourceExportOriginalHttp(httpConfig, provider, tokens, {
    expense_receipt: denied,
    supplier_document: denied,
    condition_photo: async (file) => {
      calls++;
      assert.equal(file.key, photos.key);
      assert.equal(file.contentType, 'image/png');
      assert.equal(file.sha256, createHash('sha256').update(photos.bytes).digest('hex'));
      assert.equal(file.byteSize, photos.bytes.length);
      const bytes = Buffer.from(photos.bytes);
      if (corruption) bytes[0] ^= 1;
      return bytes;
    },
  });
  let read;
  return {
    handler,
    async verify(post, exportJobId, generationId) {
      read = (extra = {}, headers = {}) =>
        post(
          'original-file',
          {
            exportJobId,
            generationId,
            kind: 'service_photo',
            attachmentId: photos.archived.photoId,
            ...extra,
          },
          headers,
        );
      assert.equal((await read({}, { 'x-crest-csrf': '' })).status, 400);
      assert.notEqual((await read({ attachmentId: photos.pending.photoId })).status, 200);
      assert.notEqual((await read({ kind: 'condition_photo' })).status, 200);
      assert.equal(calls, 0);
      corruption = true;
      assert.equal((await read()).status, 503);
      assert.equal(calls, 1);
      corruption = false;
      const response = await read();
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'image/png');
      assert.match(response.headers.get('cache-control'), /no-store/);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), photos.bytes);
      assert.equal(calls, 2);
      assert(!wrongDomain);
    },
    async verifyStopped() {
      assert.notEqual((await read()).status, 200);
      assert.equal(calls, 2);
      assert(!wrongDomain);
    },
  };
}
