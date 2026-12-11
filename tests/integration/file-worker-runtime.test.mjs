import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';

const image=process.env.CREST_FILE_WORKER_IMAGE_ID,decoder=process.env.CREST_IMAGE_ID;
const docker=process.env.CREST_TEST_DOCKER_EXECUTABLE??'docker';
const run=args=>execFileSync(docker,args,{encoding:'utf8',timeout:90000,maxBuffer:65536,stdio:['ignore','pipe','pipe'],windowsHide:true});
const container=(options,code)=>{
 assert.match(image??'',/^sha256:[a-f0-9]{64}$/);
 const name=`crest-file-worker-check-${randomUUID()}`;
 try{return run(['run','--rm','--name',name,'--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--pids-limit','128','--memory','512m','--tmpfs','/tmp:rw,noexec,nosuid,nodev,size=64m',...options,'--entrypoint','node',image,'--conditions=react-server','--input-type=module','-e',code]);}
 catch{throw Error('FILE_WORKER_CONTAINER_CHECK_FAILED');}
 finally{try{run(['rm','--force',name]);}catch{/* --rm already removed this exact owned container. */}}
};

test('current launcher source preserves child exit codes and refuses unhandled signal termination',()=>{
 // Source-only supervisor regression. The compiled child is deliberately a
 // lifecycle fixture, not a production entry point or release-acceptance proof.
 const result=JSON.parse(container(['--tmpfs','/app/server:rw,noexec,nosuid,nodev,size=1m,mode=1777','--tmpfs','/run/crest/profiles:rw,noexec,nosuid,nodev,size=1m,mode=1777','--mount',`type=bind,source=${resolve('scripts/start-file-worker.mjs')},target=/opt/crest-file-worker/start-file-worker.mjs,readonly`],`
 import {writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';
 writeFileSync('/run/crest/profiles/check.json','{}',{mode:0o600});
 const fixture="const mode=process.env.CREST_TEST_CHILD_EXIT;if(mode==='success')process.exit(0);else if(mode==='failure')process.exit(7);else if(mode==='graceful'){const timer=setInterval(()=>{},1000);process.once('SIGTERM',()=>{clearInterval(timer);process.stdout.write('GRACEFUL_STOP');process.exitCode=0;});setTimeout(()=>process.kill(process.pid,'SIGTERM'),10);}else process.kill(process.pid,mode);";
 writeFileSync('/app/server/receipt-worker.mjs',fixture,{mode:0o600});
 const results=[];for(const mode of ['success','failure','SIGTERM','SIGINT','SIGKILL','graceful']){const child=spawnSync(process.execPath,['/opt/crest-file-worker/start-file-worker.mjs','receipt','/run/crest/profiles/check.json'],{encoding:'utf8',timeout:10000,env:{...process.env,CREST_TEST_CHILD_EXIT:mode}});results.push({mode,status:child.status,signal:child.signal,gracefulMarker:child.stdout==='GRACEFUL_STOP',stderrEmpty:child.stderr===''});}console.log(JSON.stringify(results));
 `));
 assert.deepEqual(result.map(row=>[row.mode,row.status,row.signal]),[['success',0,null],['failure',7,null],['SIGTERM',1,null],['SIGINT',1,null],['SIGKILL',1,null],['graceful',0,null]]);
 assert.equal(result.find(row=>row.mode==='graceful').gracefulMarker,true);assert(result.every(row=>row.stderrEmpty));
});

test('packaged nonroot runtime retains exact CLI and application identity without a daemon',()=>{
 assert.match(decoder??'',/^sha256:[a-f0-9]{64}$/);
 const result=JSON.parse(container([],`import {readFileSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';const p=JSON.parse(readFileSync('/opt/crest-file-worker/runtime.json')),r=JSON.parse(readFileSync('/opt/crest-file-worker/build-receipt.json'));if(createHash('sha256').update(readFileSync('/usr/bin/docker')).digest('hex')!==p.executableSha256)throw Error();console.log(JSON.stringify({uid:process.getuid(),version:execFileSync('/usr/bin/docker',['--version'],{encoding:'utf8'}).trim(),expected:p.executableVersion,role:r.role,schema:r.application.sourceSchemaVersion,daemon:existsSync('/usr/bin/dockerd'),socket:existsSync('/var/run/docker.sock'),source:existsSync('/opt/crest-file-worker/docker-cli-source.tar.gz'),license:existsSync('/opt/crest-file-worker/notices/Docker-CLI-LICENSE')}));`));
 assert.notEqual(result.uid,0);assert.equal(result.version,result.expected);assert.equal(result.role,'trusted-file-worker');assert.equal(result.schema,JSON.parse(readFileSync(new URL('../../supabase/migration-checksums.json',import.meta.url),'utf8')).migrations.length);assert.equal(result.daemon,false);assert.equal(result.socket,false);assert.equal(result.source,true);assert.equal(result.license,true);
});

test('all four genuine production worker entry points remain closed; arbitrary commands and unsafe profiles refuse',()=>{
 const result=JSON.parse(container(['--tmpfs','/run/crest/profiles:rw,noexec,nosuid,nodev,size=1m,mode=1777'],`import assert from 'node:assert/strict';import {writeFileSync,symlinkSync} from 'node:fs';import {spawnSync} from 'node:child_process';const start=args=>spawnSync(process.execPath,['/opt/crest-file-worker/start-file-worker.mjs',...args],{encoding:'utf8',env:{...process.env,PORT:'3000'}});const path='/run/crest/profiles/check.json';writeFileSync(path,'{}',{mode:0o600});for(const kind of ['receipt','supplier','photo','opening-document']){const r=start([kind,path]);assert.equal(r.status,1);assert.equal(r.stdout,'');assert.equal(r.stderr.trim(),'PRODUCTION_RELEASE_NOT_ACCEPTED');}writeFileSync('/run/crest/profiles/public.json','{}',{mode:0o644});symlinkSync(path,'/run/crest/profiles/link.json');for(const args of [['main',path],['receipt','/tmp/check.json'],['receipt',path,'extra'],['receipt','/run/crest/profiles/public.json'],['receipt','/run/crest/profiles/link.json']]){const r=start(args);assert.equal(r.status,1);assert.equal(r.stderr.trim(),'FILE_WORKER_START_FAILED');}console.log(JSON.stringify({productionRefusals:4,invalidInputs:5}));`));
 assert.deepEqual(result,{productionRefusals:4,invalidInputs:5});
});

test('new nonroot trusted runtime dispatches and removes a real same-image isolated PNG decoder',()=>{
 assert.match(decoder??'',/^sha256:[a-f0-9]{64}$/);
 const socket=['--mount','type=bind,source=/var/run/docker.sock,target=/var/run/docker.sock'];
 const gid=container(socket,"import {statSync} from 'node:fs';console.log(statSync('/var/run/docker.sock').gid);").trim();assert.match(gid,/^\d+$/);
 const result=JSON.parse(container([...socket,'--group-add',gid,'--mount',`type=bind,source=${resolve('src')},target=/app/src,readonly`],`import assert from 'node:assert/strict';import sharp from 'sharp';import {randomUUID,createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {createLocalSandboxValidator} from '/app/src/files/local-sandbox-validator.ts';const bytes=await sharp({create:{width:16,height:8,channels:3,background:'#224466'}}).png().toBuffer(),id=randomUUID();const r=await createLocalSandboxValidator({imageId:${JSON.stringify(decoder)}}).validate(bytes,'image/png',id);assert.equal(r.source.sha256,createHash('sha256').update(bytes).digest('hex'));const remaining=execFileSync('/usr/bin/docker',['--host','unix:///var/run/docker.sock','ps','--all','--quiet','--filter','label=crest.file.dispatch='+id],{encoding:'utf8'}).trim();assert.equal(remaining,'');console.log(JSON.stringify({uid:process.getuid(),sourceVerified:true,previewBytes:r.preview.byteSize,ownedDecoderRemoved:true}));`));
 assert.notEqual(result.uid,0);assert.equal(result.sourceVerified,true);assert(result.previewBytes>0);assert.equal(result.ownedDecoderRemoved,true);
});
