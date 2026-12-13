import assert from 'node:assert/strict';
assert.equal(process.env.CREST_ENV,'test');
assert.equal(process.env.CREST_TEST_HOSTED_INSTALL176,undefined);
process.env.CREST_TEST_HOSTED_INSTALL176='1';
await import('./hosted-install-custody.test.mjs');
