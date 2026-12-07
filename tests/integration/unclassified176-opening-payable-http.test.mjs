import assert from 'node:assert/strict';
assert.equal(process.env.CREST_ENV,'test');
for(const name of ['CREST_TEST_OPENING_PAYABLE176_HTTP','CREST_TEST_PAYABLE176_HTTP','CREST_TEST_PAYABLE_CORRECTION176_HTTP','CREST_TEST_RESOLUTION176_HTTP']){assert.equal(process.env[name],undefined);process.env[name]='1';}
await import('./unclassified174-http-auth.test.mjs');
