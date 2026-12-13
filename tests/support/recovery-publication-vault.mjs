// Loopback S3-compatible protocol for the exact AWS SDK requests used by the
// isolated recovery service. No external credentials or storage are consulted.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { S3Client } from '@aws-sdk/client-s3';
import { createCatalogReader, createMetadataWriter } from '../../src/tooling/recovery-publication-vault.ts';
import { createRecoveryVault } from '../../src/tooling/recovery-vault.ts';
const bucket = 'crest-test-vault';
const xml = (res, text) => {
  res.writeHead(200, { 'content-type': 'application/xml' });
  res.end(text);
};
const ns = ' xmlns="http://s3.amazonaws.com/doc/2006-03-01/"';
const stamp = () => new Date().toISOString();

export function versionedProtocol(retained, options = {}) {
  return async (req, res, url, key) => {
    if (req.method === 'GET' && url.searchParams.has('versions')) {
      const all = [...retained.keys()].sort();
      const marker = url.searchParams.get('key-marker');
      if (marker) assert.equal(url.searchParams.get('version-id-marker'), retained.get(marker)?.version);
      const start = marker ? all.indexOf(marker) + 1 : 0;
      const part = all.slice(start, start + (options.limit ?? 1000));
      const more = start + part.length < all.length;
      const tail = part.at(-1);
      xml(
        res,
        '<ListVersionsResult' +
          ns +
          '><Name>' +
          bucket +
          '</Name><IsTruncated>' +
          more +
          '</IsTruncated>' +
          (more
            ? '<NextKeyMarker>' +
              tail +
              '</NextKeyMarker><NextVersionIdMarker>' +
              retained.get(tail).version +
              '</NextVersionIdMarker>'
            : '') +
          part
            .map((name) => {
              const item = retained.get(name);
              return (
                '<Version><Key>' +
                name +
                '</Key><VersionId>' +
                item.version +
                '</VersionId><IsLatest>true</IsLatest><Size>' +
                item.body.length +
                '</Size></Version>'
              );
            })
            .join('') +
          (options.hidden ? '<DeleteMarker><Key>hidden</Key></DeleteMarker>' : '') +
          '</ListVersionsResult>',
      );
      return;
    }
    const item = retained.get(key);
    if (req.method === 'PUT' && !url.searchParams.has('retention')) {
      assert(!item);
      const chunks = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      const body = Buffer.concat(chunks);
      assert.equal(req.headers['content-md5'], createHash('md5').update(body).digest('base64'));
      assert.equal(req.headers['x-amz-object-lock-mode'], 'COMPLIANCE');
      const retainUntil = new Date(req.headers['x-amz-object-lock-retain-until-date']).toISOString();
      assert(retainUntil > stamp());
      const version = randomUUID();
      retained.set(key, { version, retainUntil, body, contentType: req.headers['content-type'] });
      if (options.lose === key) {
        res.destroy();
        return;
      }
      res.writeHead(200, { 'x-amz-version-id': version });
      res.end();
      return;
    }
    assert(item);
    assert.equal(url.searchParams.get('versionId'), item.version);
    if (url.searchParams.has('retention')) {
      if (req.method === 'PUT') {
        const chunks = [];
        for await (const chunk of req) chunks.push(Buffer.from(chunk));
        const source = Buffer.concat(chunks).toString();
        assert.match(source, /<Mode>COMPLIANCE<\/Mode>/);
        const until = new Date(/<RetainUntilDate>([^<]+)</.exec(source)[1]).toISOString();
        assert(until > item.retainUntil);
        item.retainUntil = until;
        res.writeHead(200);
        res.end();
        return;
      }
      xml(
        res,
        '<Retention' +
          ns +
          '><Mode>' +
          (options.governance ? 'GOVERNANCE' : 'COMPLIANCE') +
          '</Mode><RetainUntilDate>' +
          item.retainUntil +
          '</RetainUntilDate></Retention>',
      );
      return;
    }
    assert(['HEAD', 'GET'].includes(req.method));
    res.writeHead(200, {
      'content-type': item.contentType ?? 'application/octet-stream',
      'content-length': item.body.length,
      'x-amz-version-id': item.version,
    });
    res.end(req.method === 'HEAD' ? undefined : item.body);
  };
}
export async function localRecoveryVault() {
  assert.equal(process.env.CREST_ENV, 'test');
  const retained = new Map(),
    options = { limit: 3 },
    errors = [],
    calls = [];
  const handler = versionedProtocol(retained, options);
  const service = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1'),
        path = decodeURIComponent(url.pathname);
      assert(path === '/' + bucket || path.startsWith('/' + bucket + '/'));
      const expected = req.method === 'PUT' ? 'loopbackwriter' : 'loopbackreader';
      assert(req.headers.authorization?.includes('Credential=' + expected + '/'));
      calls.push(req.method);
      await handler(req, res, url, path.slice(bucket.length + 2));
    } catch (error) {
      errors.push(error);
      res.destroy();
    }
  });
  service.listen(0, '127.0.0.1');
  await once(service, 'listening');
  const sdk = (name) =>
    new S3Client({
      endpoint: 'http://127.0.0.1:' + service.address().port,
      region: 'auto',
      forcePathStyle: true,
      maxAttempts: 1,
      credentials: { accessKeyId: 'loopback' + name, secretAccessKey: 'fictional-' + randomUUID() },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  const verify = sdk('reader'),
    put = sdk('writer');
  const reader = createCatalogReader(verify, bucket),
    write = createMetadataWriter(put, bucket, reader);
  return {
    reader,
    write,
    verifyNew: createRecoveryVault(verify, bucket).verify,
    retained,
    calls,
    options,
    async close() {
      verify.destroy();
      put.destroy();
      service.close();
      service.closeAllConnections();
      await once(service, 'close');
      if (errors.length) throw errors[0];
    },
  };
}
