// Windows host orchestrates only parent-owned synthetic services. The Linux
// operator receives encrypted files/key privately, never the Docker socket.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {recoveryCluster,run} from './recovery-drill.mjs';

export async function exerciseLinuxClosingExclusion168({requestPath,workspace,sourceRuntime}){
 assert.equal(process.env.CREST_ENV,'test');assert.equal(process.platform,'win32');const image=process.env.CREST_CLOSING_LINUX_TOOL_IMAGE;assert.match(image,/^sha256:[a-f0-9]{64}$/);assert.equal(resolve(dirname(requestPath)),resolve(workspace));
 const cluster=await recoveryCluster(),name='crest-closing-exclusion-'+randomUUID(),actual=process.env.CREST_CLOSING_ACTUAL_RUNTIME_PACKAGES==='1',stageOwner=randomUUID(),stageVolume='crest-closing-stage-'+stageOwner;let child,volumeCreated=false;
 try{
  if(actual){
   await run('docker',['volume','create','--label','crest.test.closing-stage='+stageOwner,stageVolume]);assert.equal((await run('docker',['volume','inspect','--format','{{index .Labels "crest.test.closing-stage"}}',stageVolume])).toString().trim(),stageOwner);volumeCreated=true;
   // Initialize only this fresh labelled staging volume. The subsequent operator
   // is nonroot, has no capabilities/socket, and sees root-private owned storage.
   await run('docker',['run','--rm','--pull=never','--network','none','--read-only','--user','0:0','--cap-drop','ALL','--cap-add','CHOWN','--security-opt','no-new-privileges','--pids-limit','32','--memory','128m','--mount','type=volume,source='+stageVolume+',target=/stage,volume-nocopy','--entrypoint','node',image,'-e',"const fs=require('node:fs');const s=fs.lstatSync('/stage');if(!s.isDirectory()||s.isSymbolicLink())throw Error('STAGE_REQUIRED');fs.chmodSync('/stage',0o700);fs.chownSync('/stage',1000,1000);"]);
  }
  const destination=await cluster.database(),args=['run','--rm','--pull=never','--name',name,'--interactive','--read-only','--user','node','--cap-drop','ALL','--security-opt','no-new-privileges','--pids-limit','96','--memory',actual?'2g':'1g','--tmpfs','/tmp:rw,noexec,nosuid,nodev,size=512m',...actual?['--mount','type=volume,source='+stageVolume+',target=/stage,volume-nocopy','--env','TMPDIR=/stage']:[],'--mount','type=bind,source='+process.cwd()+',target=/source,readonly','--mount','type=bind,source='+workspace+',target=/captured,readonly','--workdir','/source','--env','CREST_ENV=test','--env','CREST_TEST_NATIVE_RESTORE_TOOLS=1','--entrypoint','node',image,'--conditions=react-server','tests/support/closing-linux-exclusion-child168.mjs'];
  child=spawn(process.env.CREST_TEST_DOCKER_EXECUTABLE??'docker',args,{stdio:['pipe','pipe','pipe'],windowsHide:true});let output='',diagnostic='';child.stdout.on('data',chunk=>{output+=chunk;if(output.length>65536)child.kill('SIGKILL');});child.stderr.on('data',chunk=>{diagnostic+=chunk;if(diagnostic.length>16384)child.kill('SIGKILL');});child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify({destination,sourceRuntime})+'\n');const timer=setTimeout(()=>child.kill('SIGKILL'),actual?240000:120000);timer.unref();let status;try{status=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});}finally{clearTimeout(timer);}
  // Raw stderr/assertions may carry private database rows or credentials.
  if(status!==0){let safe;try{safe=JSON.parse(output.trim());}catch{/* Discard malformed diagnostic text. */}if(safe?.linuxExclusion===false)console.log(JSON.stringify({linuxExclusion:false,stage:safe.stage,leaseStage:safe.leaseStage,leaseCheck:safe.leaseCheck,sourceFrames:safe.sourceFrames}));throw Error('CLOSING_LINUX_EXCLUSION_REQUIRED');}
  const result=JSON.parse(output.trim());assert.equal(result.sourceAndTargetExclusionJoined,true);assert.equal(result.dockerSocketExposed,false);assert.equal(result.applicationStarted,false);assert.equal(result.actualReleaseArchivesAuthenticated,actual);assert.equal(result.privateDiskStaging,actual);return result;
 }finally{if(child&&child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');await run('docker',['rm','--force','--volumes',name]).catch(()=>{});try{await cluster.close();}finally{if(volumeCreated){assert.equal((await run('docker',['volume','inspect','--format','{{index .Labels "crest.test.closing-stage"}}',stageVolume])).toString().trim(),stageOwner);await run('docker',['volume','rm',stageVolume]);}}}
}
