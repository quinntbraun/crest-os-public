import assert from 'node:assert/strict';
assert.equal(process.env.CREST_ENV,'test');
assert.equal(process.env.CREST_TEST_BANK_RETURN176_HTTP,undefined);
assert.equal(process.env.CREST_TEST_RESOLUTION176_HTTP,undefined);
process.env.CREST_TEST_BANK_RETURN176_HTTP='1';
process.env.CREST_TEST_RESOLUTION176_HTTP='1';
await import('./unclassified174-http-auth.test.mjs');
