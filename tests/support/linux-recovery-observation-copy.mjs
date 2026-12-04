import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {open,readFile,mkdir,writeFile,realpath} from 'node:fs/promises';
import {resolve,join,dirname,relative} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {unzipSync} from 'fflate';

export async function copyLinuxRecoveryObservation(name,destination){
 assert.equal(process.env.CREST_ENV,'test');assert.match(name,/^crest-linux-restore-[a-f0-9-]{36}$/);assert.equal(await realpath(destination),resolve(destination));
 const archivePath=join(destination,'observation-'+randomUUID()+'.zip'),archive=await open(archivePath,'wx',0o600),child=spawn('docker',['exec',name,'node','tests/support/linux-recovery-observation-export.mjs'],{stdio:['ignore','pipe','pipe'],windowsHide:true});let length=0,diagnosticLength=0;const timer=setTimeout(()=>child.kill('SIGKILL'),45000);timer.unref();
 child.stderr.on('data',chunk=>{diagnosticLength+=chunk.length;if(diagnosticLength>4096)child.kill('SIGKILL');});
 try{
  const [status]=await Promise.all([new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);}), (async()=>{for await(const chunk of child.stdout){length+=chunk.length;assert(length<=285212672);await archive.writeFile(chunk);}await archive.sync();})()]);assert.equal(status,0,'LINUX_RECOVERY_OBSERVATION_EXPORT_REFUSED');
 }catch(error){child.kill('SIGKILL');throw error;}finally{clearTimeout(timer);await archive.close();}
 let count=0,total=0;const names=new Set(),files=unzipSync(await readFile(archivePath),{filter:file=>{
  assert(file.compression===0&&file.originalSize===file.size&&++count<=10000&&file.originalSize<=268435456);total+=file.originalSize;assert(total<=268435456);
  assert(file.name.length>0&&file.name.length<=1024&&file.name.split('/').every(part=>/^[a-zA-Z0-9._-]+$/.test(part)&&!['.','..','__proto__','constructor','prototype'].includes(part)&&!part.endsWith('.')&&!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)));const key=file.name.toLowerCase();assert(!names.has(key));names.add(key);return true;
 }});
 const manifestBytes=files['linux-observation-manifest.json'];assert(manifestBytes&&manifestBytes.length<=16777216);const manifest=JSON.parse(Buffer.from(manifestBytes).toString('utf8'));assert.deepEqual(Object.keys(manifest).sort(),['files','profile']);assert.equal(manifest.profile,'crest.synthetic-linux-observation.v1');assert(Array.isArray(manifest.files)&&manifest.files.length===Object.keys(files).length-1);const declared=new Set();for(const row of manifest.files){assert.deepEqual(Object.keys(row).sort(),['byteSize','name','sha256']);assert(typeof row.name==='string'&&row.name!=='linux-observation-manifest.json'&&Object.hasOwn(files,row.name)&&!declared.has(row.name));declared.add(row.name);const bytes=files[row.name];assert.equal(row.byteSize,bytes.length);assert.equal(row.sha256,createHash('sha256').update(bytes).digest('hex'));}
 for(const [name,bytes]of Object.entries(files)){const path=resolve(destination,...name.split('/')),inside=relative(destination,path);assert(inside&&!inside.startsWith('..')&&!inside.includes(':'));await mkdir(dirname(path),{recursive:true,mode:0o700});await writeFile(path,bytes,{flag:'wx',mode:0o600});}
 return {files:count,bytes:total};
}
