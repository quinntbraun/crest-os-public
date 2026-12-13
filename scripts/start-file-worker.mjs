import {createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {lstat,readFile,realpath} from 'node:fs/promises';

const workers=new Set(['receipt','supplier','photo','opening-document']);
try{
 const [kind,profile,...extra]=process.argv.slice(2);
 if(process.platform!=='linux'||process.arch!=='x64'||extra.length||!workers.has(kind)||typeof profile!=='string'||!/^\/run\/crest\/profiles\/[a-z0-9][a-z0-9-]{0,79}\.json$/.test(profile))throw Error();
 const config=await lstat(profile);
 if(!config.isFile()||config.isSymbolicLink()||(config.mode&0o077)!==0||config.size<1||config.size>65536||await realpath(profile)!==profile)throw Error();
 const pin=JSON.parse(await readFile('/opt/crest-file-worker/runtime.json','utf8'));
 const binary=await lstat('/usr/bin/docker');
 if(!binary.isFile()||binary.isSymbolicLink()||binary.uid!==0||(binary.mode&0o022)!==0||createHash('sha256').update(await readFile('/usr/bin/docker')).digest('hex')!==pin.executableSha256)throw Error();
 if(execFileSync('/usr/bin/docker',['--version'],{encoding:'utf8',timeout:5000,env:{PATH:'/usr/bin:/bin'},stdio:['ignore','pipe','ignore']}).trim()!==pin.executableVersion)throw Error();
 // The worker profile owns its listening address/port, not the inherited web image.
 const env={...process.env,NODE_ENV:'production'};delete env.PORT;delete env.CREST_BIND_ADDRESS;
 const child=spawn(process.execPath,[`/app/server/${kind}-worker.mjs`,`--production-${kind}-worker`,profile],{env,stdio:'inherit'});
 for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>child.kill(signal));
 child.once('error',()=>{console.error('FILE_WORKER_START_FAILED');process.exitCode=1;});
 child.once('exit',code=>{process.exitCode=code??1;});
}catch{console.error('FILE_WORKER_START_FAILED');process.exitCode=1;}
