import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
const [sourceSha,...extra]=process.argv.slice(2);
const identity=JSON.parse(await readFile('/app/server/build-identity.json','utf8'));
if(extra.length||!sourceSha||!/^[a-f0-9]{64}$/.test(sourceSha)||identity.sourceContentSha256!==sourceSha)throw Error('FILE_WORKER_APPLICATION_IDENTITY_REQUIRED');
const hashes={};
for(const path of ['/opt/crest-file-worker/runtime.json','/opt/crest-file-worker/start-file-worker.mjs','/usr/bin/docker'])hashes[path]=createHash('sha256').update(await readFile(path)).digest('hex');
await writeFile('/opt/crest-file-worker/build-receipt.json',JSON.stringify({schemaVersion:1,role:'trusted-file-worker',application:identity,hashes,productionActivation:false},null,2)+'\n');
