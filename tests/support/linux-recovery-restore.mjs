import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,writeFile,mkdtemp} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {copyLinuxRecoveryObservation} from './linux-recovery-observation-copy.mjs';
const activeRestores=new Map();

async function execute(args,input,onOutput){
 const child=spawn('docker',args,{stdio:['pipe','pipe','pipe'],windowsHide:true}),timer=setTimeout(()=>child.kill('SIGKILL'),180000);timer.unref();let output='',diagnostic='',observing=false,observation=Promise.resolve(),observationError;
 child.stdout.on('data',chunk=>{output+=chunk;if(output.length>4194304)child.kill('SIGKILL');else if(onOutput&&!observing&&output.endsWith('\n')){observing=true;observation=Promise.resolve().then(()=>onOutput(output)).catch(error=>{observationError=error;child.kill('SIGKILL');});}});
 child.stderr.on('data',chunk=>{diagnostic+=chunk;if(diagnostic.length>32768)child.kill('SIGKILL');});child.stdin.on('error',()=>{});child.stdin.end(input);
 try{const status=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});await observation;if(observationError)throw observationError;return{status,output,diagnostic};}finally{clearTimeout(timer);}
}

export async function runLinuxRecoveryRestore(profilePath){
 assert.equal(process.env.CREST_ENV,'test');assert.equal(process.platform,'win32');const image=process.env.CREST_TEST_LINUX_RESTORE_IMAGE;assert.match(image,/^sha256:[a-f0-9]{64}$/);
 const input=JSON.parse(await readFile(profilePath,'utf8'));assert.equal(input.expected.sourceSchemaVersion,146);assert.equal(input.expectedCountRecords,3);assert.equal(input.actualImage,false);const ageIdentity=await readFile(input.identityFile,'utf8');
 assert.match(input.expected.pointId,/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);assert(!activeRestores.has(input.expected.pointId));const name='crest-linux-restore-'+randomUUID();let owned=false;
 try{
  const created=await execute(['create','--name',name,'--interactive','--read-only','--user','node','--cap-drop','ALL','--security-opt','no-new-privileges','--pids-limit','96','--memory','1g','--tmpfs','/tmp:rw,nosuid,nodev,noexec,size=512m','--mount','type=bind,source='+process.cwd()+',target=/source,readonly','--workdir','/source','--env','CREST_ENV=test','--env','CREST_TEST_NATIVE_RESTORE_TOOLS=1','--entrypoint','node',image,'--conditions=react-server','tests/support/linux-recovery-restore-child.mjs']);assert.equal(created.status,0,'LINUX_RECOVERY_CONTAINER_CREATE_REFUSED');assert.match(created.output.trim(),/^[a-f0-9]{64}$/);owned=true;
  const copied=await mkdtemp(join(input.workspace,'linux-observation-'));let observed;
  activeRestores.set(input.expected.pointId,name);const executed=await execute(['start','--attach','--interactive',name],JSON.stringify({input,ageIdentity})+'\n',async text=>{
   observed=JSON.parse(text);assert.equal(observed.linuxExecution.actualDurableFenceJournal,true);assert.equal(observed.linuxExecution.dockerSocketExposed,false);
   // Copy while the completed child keeps its tmpfs mounted. Only then let it
   // exit; a stopped container cannot retain the contents of an ephemeral mount.
   const copy=await copyLinuxRecoveryObservation(name,copied);assert(copy.files>0);
   const ack=await execute(['exec','--interactive',name,'node','tests/support/linux-recovery-observation-ack.mjs'],observed.result.fenceJournal.commitSha256+'\n');assert.equal(ack.status,0,'LINUX_RECOVERY_OBSERVATION_ACK_REFUSED');
  });assert.equal(executed.status,0,executed.diagnostic);assert(observed);
  function paths(value){if(typeof value==='string'&&(value==='/tmp/crest-linux-restore/recovered'||value.startsWith('/tmp/crest-linux-restore/recovered/')))return join(copied,value.slice('/tmp/crest-linux-restore/recovered'.length));if(Array.isArray(value))return value.map(paths);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,paths(item)]));return value;}
  const result=paths(observed.result);await writeFile(input.output,JSON.stringify({...result,linuxExecution:{...observed.linuxExecution,recoveryImage:image}})+'\n',{flag:'wx',mode:0o600});return{status:0,diagnostic:''};
 }finally{activeRestores.delete(input.expected.pointId);if(owned){const removed=await execute(['rm','--force','--volumes',name]);assert.equal(removed.status,0,'OWNED_LINUX_RECOVERY_CLEANUP_REFUSED');}}
}

export async function inspectLinuxObjectReservation(pointId,expected){
 assert.equal(process.env.CREST_ENV,'test');const name=activeRestores.get(pointId);assert(name,'OWNED_LINUX_RECOVERY_REQUIRED');
 const observed=await execute(['exec','--interactive',name,'node','tests/support/linux-object-reservation-inspect.mjs'],JSON.stringify({...expected,pointId})+'\n');assert.equal(observed.status,0,'LINUX_RESERVATION_OBSERVATION_REFUSED');return JSON.parse(observed.output).reservationRetainedBeforePut===true;
}
