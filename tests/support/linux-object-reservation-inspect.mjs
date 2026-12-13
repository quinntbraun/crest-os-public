// Read-only test observer invoked by the parent, never a production endpoint.
import assert from 'node:assert/strict';
import {constants} from 'node:fs';
import {readdir,open} from 'node:fs/promises';
import {join} from 'node:path';
try{
 assert.equal(process.env.CREST_ENV,'test');assert.equal(process.platform,'linux');let input='';for await(const chunk of process.stdin){input+=chunk;assert(Buffer.byteLength(input)<=8192);}const expected=JSON.parse(input);assert.match(expected.pointId,/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);assert.match(expected.binding,/^[a-f0-9]{64}$/);assert.match(expected.sha256,/^[a-f0-9]{64}$/);assert.equal(typeof expected.key,'string');assert(expected.key.length<=512&&Number.isSafeInteger(expected.byteSize)&&expected.byteSize>=0&&expected.byteSize<=26214400);
 const root='/tmp/crest-linux-restore/recovered/object-spool-'+expected.pointId,entries=await readdir(root,{recursive:true});assert(entries.length<=100000);let found=false;
 for(const entry of entries.filter(entry=>entry.endsWith('.reserved.json'))){const file=await open(join(root,entry),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);try{const before=await file.stat();assert(before.isFile()&&before.uid===process.getuid()&&(before.mode&0o077)===0&&before.nlink===1&&before.size>0&&before.size<=16384);const text=await file.readFile('utf8'),after=await file.stat();assert.equal(before.size,after.size);assert.equal(before.mtimeMs,after.mtimeMs);assert.equal(before.ctimeMs,after.ctimeMs);const value=JSON.parse(text);if(value.binding===expected.binding&&value.key===expected.key&&value.byteSize===expected.byteSize&&value.sha256===expected.sha256)found=true;}finally{await file.close();}}
 process.stdout.write(JSON.stringify({reservationRetainedBeforePut:found})+'\n');
}catch{console.error('LINUX_RESERVATION_OBSERVATION_REFUSED');process.exitCode=1;}
