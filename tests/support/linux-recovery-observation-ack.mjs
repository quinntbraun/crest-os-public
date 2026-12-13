import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
assert.equal(process.env.CREST_ENV,'test');assert.equal(process.platform,'linux');
let sha='';for await(const chunk of process.stdin){sha+=chunk;assert(sha.length<=65);}assert.match(sha,/^[a-f0-9]{64}\n$/);
await writeFile('/tmp/crest-linux-restore/observation-copied',sha,{flag:'wx',mode:0o600});
