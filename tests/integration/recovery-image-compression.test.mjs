import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,readFile,writeFile,stat,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {compressRecoveryImage} from '../../scripts/rehearse-recovery-compression.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
async function fixture(run){
 const directory=await mkdtemp(join(tmpdir(),'crest-image-compression-')),input=join(directory,'input.tar'),output=join(directory,'output.tar');
 const bytes=Buffer.alloc(5*1024*1024+17);for(let i=0;i<bytes.length;i++)bytes[i]=i%251;
 await writeFile(input,bytes);const expected={byteSize:bytes.length,sha256:sha(bytes)};
 try{await run({input,output,bytes,expected});}
 finally{await unlink(output).catch(e=>{if(e.code!=='ENOENT')throw e;});await unlink(input);await rmdir(directory);}
}
test('streamed gzip preserves every image byte and original archive while returning the compressed digest',async()=>fixture(async({input,output,bytes,expected})=>{
 const before=await stat(input),result=await compressRecoveryImage(input,output,expected,AbortSignal.timeout(10000)),compressed=await readFile(output);
 assert.deepEqual(gunzipSync(compressed),bytes);assert.deepEqual(await readFile(input),bytes);assert.equal((await stat(input)).mtimeMs,before.mtimeMs);
 assert.equal(result.sha256,sha(compressed));assert.equal(result.byteSize,compressed.length);assert.equal(result.originalByteSize,bytes.length);assert.equal(result.originalSha256,expected.sha256);assert.equal(result.losslessVerified,true);assert.equal(result.codec,'gzip');assert(result.byteSize<expected.byteSize);assert(Object.isFrozen(result));
}));
test('wrong original digests never receive a compression receipt',async()=>fixture(async({input,output,expected})=>{
 await assert.rejects(compressRecoveryImage(input,output,{...expected,sha256:'0'.repeat(64)},AbortSignal.timeout(10000)),{message:'RECOVERY_IMAGE_COMPRESSION_REVIEW_REQUIRED'});
}));
test('an existing destination is never overwritten',async()=>fixture(async({input,output,expected})=>{
 await writeFile(output,'retained archive');await assert.rejects(compressRecoveryImage(input,output,expected,AbortSignal.timeout(10000)));assert.equal(await readFile(output,'utf8'),'retained archive');
}));
test('size mismatches and malformed declarations refuse before creating output',async()=>fixture(async({input,output,expected})=>{
 for(const value of [null,{...expected,byteSize:expected.byteSize-1},{...expected,byteSize:expected.byteSize+1},{...expected,byteSize:0},{...expected,byteSize:8*1024*1024*1024+1},{...expected,sha256:'bad'},{...expected,extra:true}]){
  await assert.rejects(compressRecoveryImage(input,output,value,AbortSignal.timeout(10000)));await assert.rejects(stat(output),{code:'ENOENT'});
 }
}));
test('an aborted request and source/destination alias cannot replace the original',async()=>fixture(async({input,output,expected,bytes})=>{
 const controller=new AbortController();controller.abort();await assert.rejects(compressRecoveryImage(input,output,expected,controller.signal));await assert.rejects(stat(output),{code:'ENOENT'});
 await assert.rejects(compressRecoveryImage(input,input,expected,AbortSignal.timeout(10000)));assert.deepEqual(await readFile(input),bytes);
}));
test('the command refuses production mode before opening any manifest',async()=>fixture(async({input,output})=>{
 const result=spawnSync(process.execPath,['--conditions=react-server',fileURLToPath(new URL('../../scripts/rehearse-recovery-compression.mjs',import.meta.url)),input,output],{env:{...process.env,CREST_ENV:'production'},encoding:'utf8',timeout:15000,windowsHide:true});
 assert.equal(result.status,1);assert.equal(result.stdout,'');assert.equal(result.stderr.trim(),'RECOVERY_COMPRESSION_REHEARSAL_FAILED:input');await assert.rejects(stat(output),{code:'ENOENT'});
}));
