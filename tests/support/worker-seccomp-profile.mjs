import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {workerSeccompProfileText} from '../../src/files/worker-seccomp-profile.ts';
const file=new URL('../../release/third-party/crest-worker-seccomp-v1.json',import.meta.url);
assert.equal(JSON.stringify(JSON.parse(readFileSync(file,'utf8'))),workerSeccompProfileText);
export const workerSeccompArgument='seccomp='+fileURLToPath(file);
