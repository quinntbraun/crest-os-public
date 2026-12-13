import assert from 'node:assert/strict';
assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_SHARED_SOFTWARE_RUN,undefined);process.env.CREST_TEST_SHARED_SOFTWARE_RUN='1';
// Reuse every existing actual image/worker, financial, original-file, session
// fence and fresh-process restore assertion through the software-only reference.
await import('./current-business-export170-application-recovery.test.mjs');
