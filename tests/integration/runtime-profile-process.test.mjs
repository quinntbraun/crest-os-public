import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,access,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {runStagedRuntimeProcess} from '../../src/tooling/runtime-profile-process.ts';
assert.equal(process.platform,'linux');assert.equal(process.env.CREST_ENV,'test');assert.notEqual(process.getuid(),0);
const roots=[],signal=()=>new AbortController().signal;
after(async()=>{for(const root of roots)await rm(root,{recursive:true,force:true});});
async function fixture(mode,entry='main.mjs'){
 const root=await mkdtemp(join(tmpdir(),'crest-process-stage-'));roots.push(root);
 const source=join(root,'provider.json'),ready=join(root,'ready'),finished=join(root,'finished'),target=join(root,entry);
 await writeFile(source,JSON.stringify({mode,ready,finished}),{flag:'wx',mode:0o444});
 const code=`import {readFile,writeFile,lstat} from 'node:fs/promises';import assert from 'node:assert/strict';
 const [flag,path]=process.argv.slice(2);assert.equal(flag,${JSON.stringify(entry==='main.mjs'?'--production-config':'--production-contact-import-worker')});
 const value=JSON.parse(await readFile(path,'utf8'));assert.equal((await lstat(path)).mode&0o777,0o600);
 if(value.mode==='wait'){const timer=setInterval(()=>{},1000);process.once('SIGTERM',()=>{setTimeout(async()=>{assert(await readFile(path,'utf8'));await writeFile(value.finished,'closed',{flag:'wx',mode:0o600});clearInterval(timer);},25);});}
 if(value.mode==='ignore'){setInterval(()=>{},1000);process.on('SIGTERM',()=>{});}
 await writeFile(value.ready,path,{flag:'wx',mode:0o600});if(value.mode==='fail')process.exitCode=7;
 `;
 await writeFile(target,code,{flag:'wx',mode:0o600});return {source,target,ready,finished};
}
async function waitForFile(path){for(let i=0;i<2000;i++){try{return await readFile(path,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}await new Promise(resolve=>setTimeout(resolve,2));}throw Error('CHILD_READY_DEADLINE');}
test('the real child receives only the owned profile path and cleanup follows its successful exit',{timeout:10000},async()=>{
 const f=await fixture('exit','contact-import-worker.mjs');assert.deepEqual(await runStagedRuntimeProcess(f.source,f.target,signal()),{profile:'crest.runtime-process-exit.v1',exitCode:0});
 const staged=await readFile(f.ready,'utf8');await assert.rejects(access(staged),{code:'ENOENT'});await access(f.source);
});
test('nonzero child exit fails without replacing or deleting the provider source',{timeout:10000},async()=>{
 const f=await fixture('fail');await assert.rejects(runStagedRuntimeProcess(f.source,f.target,signal()),/RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED/);
 const staged=await readFile(f.ready,'utf8');await assert.rejects(access(staged),{code:'ENOENT'});await access(f.source);
});
test('cancellation reaches the real child and leaves its private profile present throughout graceful shutdown',{timeout:10000},async()=>{
 const f=await fixture('wait'),stop=new AbortController();
 const done=runStagedRuntimeProcess(f.source,f.target,stop.signal).then(()=>({passed:true}),error=>({error}));
 const staged=await waitForFile(f.ready);await access(staged);stop.abort();
 const result=await done;assert.match(result.error?.message??'',/RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED/);assert.equal(await readFile(f.finished,'utf8'),'closed');
 await assert.rejects(access(staged),{code:'ENOENT'});await access(f.source);
});
test('unknown entries and pre-cancellation cannot launch a child',{timeout:10000},async()=>{
 const f=await fixture('exit'),stop=new AbortController();stop.abort();
 await assert.rejects(runStagedRuntimeProcess(f.source,f.target,stop.signal),/RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED/);
 await assert.rejects(runStagedRuntimeProcess(f.source,join(tmpdir(),'arbitrary-shell.mjs'),signal()),/RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED/);
 await assert.rejects(access(f.ready),{code:'ENOENT'});
});
test('a real child that ignores graceful shutdown is terminated after the bounded grace period',{timeout:30000},async()=>{
 const f=await fixture('ignore'),stop=new AbortController();
 const done=runStagedRuntimeProcess(f.source,f.target,stop.signal).then(()=>({passed:true}),error=>({error}));
 const staged=await waitForFile(f.ready),started=performance.now();stop.abort();
 const result=await done;assert.match(result.error?.message??'',/RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED/);assert(performance.now()-started>=14500);
 await assert.rejects(access(staged),{code:'ENOENT'});await access(f.source);
});
test('both actual Render startup modes refuse the bundled blocked release before reading its secret mounts',{timeout:15000},()=>{
 for(const mode of ['web','contact-import']){
  const child=spawnSync(process.execPath,['--conditions=react-server','src/server/render-runtime-main.ts',mode],{encoding:'utf8',env:{...process.env,RENDER:'true'},timeout:6000});
  assert.equal(child.status,1);assert.equal(child.stdout,'');assert.equal(child.stderr,'PRODUCTION_RELEASE_NOT_ACCEPTED\n');
 }
});
