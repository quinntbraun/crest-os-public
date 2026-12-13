import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {recoveryCaptureProfileFixture} from '../support/recovery-capture-profile-fixture.mjs';

assert.equal(process.platform,'linux');assert.equal(process.env.CREST_ENV,'test');
const service=new URL('../../src/tooling/recovery-scheduler-service.ts',import.meta.url).href;
const scheduler=new URL('../../src/tooling/recovery-scheduled-capture.ts',import.meta.url).href;
const childCode=`
 import {createRecoverySchedulerService} from ${JSON.stringify(service)};
 import {createRecoveryScheduledCapture} from ${JSON.stringify(scheduler)};
 import {open} from 'node:fs/promises';
 const [profile,mode,clock,marker]=process.argv.slice(1),stop=new AbortController();
 const dispatch=createRecoveryScheduledCapture(async args=>{
  const file=await open(marker,'wx',0o600);try{await file.writeFile(args[1]);await file.sync();}finally{await file.close();}
  if(mode==='interrupt'){process.stdout.write('capture-entered\\n');setInterval(()=>{},1000);await new Promise(()=>{});}
  return{pointId:args[1],state:'candidate_review_required',completeBackup:false};
 },()=>clock);
 await createRecoverySchedulerService({now:()=>clock,dispatch,observe:async row=>{process.stdout.write(JSON.stringify(row)+'\\n');stop.abort();}})(profile,stop.signal);
`;
function launch(file,mode,clock,marker){
 const child=spawn(process.execPath,['--conditions=react-server','--input-type=module','-e',childCode,file,mode,clock,marker],{stdio:['ignore','pipe','pipe']});
 let output='',error='',resolveLine,rejectLine;
 const line=new Promise((resolve,reject)=>{resolveLine=resolve;rejectLine=reject;});
 child.stdout.on('data',chunk=>{output+=chunk;if(output.length>8192){child.kill('SIGKILL');rejectLine(Error('EXCESS_CHILD_OUTPUT'));}else if(output.includes('\n'))resolveLine(output.split('\n')[0]);});
 child.stderr.on('data',chunk=>{error+=chunk;if(error.length>8192)child.kill('SIGKILL');});
 const closed=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>{if(!output.includes('\n'))rejectLine(Error('CHILD_EXIT_BEFORE_OBSERVATION'));resolve({code,signal,error});});});
 const timeout=setTimeout(()=>{child.kill('SIGKILL');rejectLine(Error('CHILD_DEADLINE'));},10000);closed.finally(()=>clearTimeout(timeout));
 return {child,line,closed};
}

test('SIGKILL after durable claim never permits a fresh scheduler process to replay that slot',{timeout:40000},async()=>{
 assert.notEqual(process.getuid(),0);
 const root=await mkdtemp(join(tmpdir(),'crest-process-loss-')),profile=recoveryCaptureProfileFixture(root),children=[];
 try{
  await mkdir(profile.stateDirectory,{mode:0o700});const file=join(root,'profile.json');await writeFile(file,JSON.stringify(profile),{flag:'wx',mode:0o600});
  const clock='2026-12-02T00:20:00.000Z',originalMarker=join(root,'original-capture'),replayMarker=join(root,'replayed-capture');
  const interrupted=launch(file,'interrupt',clock,originalMarker);children.push(interrupted);
  assert.equal(await interrupted.line,'capture-entered');
  const claimPath=join(profile.stateDirectory,'scheduled-20261202002000000.claimed.json'),claim=await readFile(claimPath,'utf8');
  const originalPoint=JSON.parse(claim).pointId;assert.equal(await readFile(originalMarker,'utf8'),originalPoint);
  assert(interrupted.child.kill('SIGKILL'));assert.deepEqual(await interrupted.closed,{code:null,signal:'SIGKILL',error:''});
  await assert.rejects(access(join(profile.stateDirectory,'scheduled-20261202002000000.finished.json')),{code:'ENOENT'});
  const restarted=launch(file,'restart',clock,replayMarker);children.push(restarted);
  const observation=JSON.parse(await restarted.line);assert.equal(observation.state,'review_required');assert.equal(observation.completeBackup,false);
  assert.deepEqual(await restarted.closed,{code:0,signal:null,error:''});
  assert.equal(await readFile(claimPath,'utf8'),claim);await assert.rejects(access(replayMarker),{code:'ENOENT'});
  const nextMarker=join(root,'next-capture'),next=launch(file,'next','2026-12-02T06:20:00.000Z',nextMarker);children.push(next);
  const nextObservation=JSON.parse(await next.line);assert.equal(nextObservation.state,'candidate_review_required');assert.equal(nextObservation.completeBackup,false);
  assert.deepEqual(await next.closed,{code:0,signal:null,error:''});
  const nextClaim=JSON.parse(await readFile(join(profile.stateDirectory,'scheduled-20261202062000000.claimed.json'),'utf8'));
  assert.notEqual(nextClaim.pointId,originalPoint);assert.equal(await readFile(nextMarker,'utf8'),nextClaim.pointId);assert.equal(await readFile(claimPath,'utf8'),claim);
 }finally{
  for(const child of children){if(child.child.exitCode===null&&child.child.signalCode===null)child.child.kill('SIGKILL');await child.closed;}
  await rm(root,{recursive:true,force:true});
 }
});
