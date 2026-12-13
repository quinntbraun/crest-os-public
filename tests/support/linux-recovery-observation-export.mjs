// Test-only file observation, not a recovery archive format or custody claim.
import assert from 'node:assert/strict';
import {readdir,lstat,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {zipSync} from 'fflate';
import {createHash} from 'node:crypto';
try{
 assert.equal(process.env.CREST_ENV,'test');assert.equal(process.platform,'linux');const root='/tmp/crest-linux-restore/recovered',files=Object.create(null);let count=0,total=0;
 async function visit(relative){for(const entry of await readdir(join(root,relative),{withFileTypes:true})){const name=relative?relative+'/'+entry.name:entry.name;assert(name.length<=1024&&name.split('/').every(part=>/^[a-zA-Z0-9._-]+$/.test(part)&&part!=='.'&&part!=='..'));const path=join(root,name),before=await lstat(path);assert(before.uid===process.getuid()&&(before.mode&0o077)===0&&!before.isSymbolicLink());if(before.isDirectory()){await visit(name);continue;}assert(before.isFile()&&before.nlink===1&&++count<=10000&&before.size<=268435456);total+=before.size;assert(total<=268435456);const bytes=await readFile(path),after=await lstat(path);assert.equal(before.size,bytes.length);assert.equal(before.size,after.size);assert.equal(before.mtimeMs,after.mtimeMs);assert.equal(before.ctimeMs,after.ctimeMs);files[name]=bytes;}}
 await visit('');assert(count<10000&&!Object.hasOwn(files,'linux-observation-manifest.json'));const manifest=Buffer.from(JSON.stringify({profile:'crest.synthetic-linux-observation.v1',files:Object.keys(files).sort().map(name=>({name,byteSize:files[name].length,sha256:createHash('sha256').update(files[name]).digest('hex')}))})+'\n');assert(total+manifest.length<=268435456);files['linux-observation-manifest.json']=manifest;const archive=zipSync(files,{level:0});assert(archive.length<=285212672);await new Promise((resolve,reject)=>process.stdout.write(archive,error=>error?reject(error):resolve()));
}catch{console.error('LINUX_RECOVERY_OBSERVATION_EXPORT_REFUSED');process.exitCode=1;}
