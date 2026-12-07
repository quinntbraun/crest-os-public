import assert from 'node:assert/strict';

assert.equal(process.env.CREST_ENV,'test');
assert(process.env.CREST_TEST_UNCLASSIFIED_CURRENT===undefined||process.env.CREST_TEST_UNCLASSIFIED_CURRENT==='173');
process.env.CREST_TEST_UNCLASSIFIED_CURRENT='173';
await import('./unclassified-money-source.test.mjs');
