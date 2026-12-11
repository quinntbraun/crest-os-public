import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {join,dirname,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {createRecoverySchedulerService} from '../../src/tooling/recovery-scheduler-service.ts';
import {createRecoveryScheduledCapture} from '../../src/tooling/recovery-scheduled-capture.ts';
import {recoveryCaptureProfileFixture} from '../support/recovery-capture-profile-fixture.mjs';
assert.equal(process.platform,'linux');assert.equal(process.env.CREST_ENV,'test');
const roots=[];after(async()=>{for(const root of roots){assert.equal(dirname(root),tmpdir());assert(basename(root).startsWith('crest-service-'));await rm(root,{recursive:true,force:true});}});
async function fixture(){
 const root=await mkdtemp(join(tmpdir(),'crest-service-'));roots.push(root);
 const profile=recoveryCaptureProfileFixture(root);await mkdir(profile.stateDirectory,{mode:0o700});
 const file=join(root,'profile.json');await writeFile(file,JSON.stringify(profile),{flag:'wx',mode:0o600});
 let clock='2026-12-02T00:20:00.000Z',captures=0;const now=()=>clock;
 const dispatch=createRecoveryScheduledCapture(async args=>{captures++;return {pointId:args[1],state:'candidate_review_required',completeBackup:false};},now);
 return {file,profile,now,dispatch,setClock:value=>{clock=value;},captures:()=>captures};
}
test('a restarted service preserves the real durable claim and captures only the next slot',async()=>{
 const f=await fixture(),firstStop=new AbortController();
 await createRecoverySchedulerService({now:f.now,dispatch:f.dispatch,observe:async row=>{assert.equal(row.state,'candidate_review_required');firstStop.abort();}})(f.file,firstStop.signal);
 const claimPath=join(f.profile.stateDirectory,'scheduled-20261202002000000.claimed.json'),claim=await readFile(claimPath,'utf8');assert.equal(f.captures(),1);
 const restartedStop=new AbortController(),rows=[];
 await createRecoverySchedulerService({now:f.now,dispatch:f.dispatch,observe:async row=>{rows.push(row);if(rows.length===2)restartedStop.abort();},wait:async()=>{f.setClock('2026-12-02T06:20:00.000Z');}})(f.file,restartedStop.signal);
 assert.equal(f.captures(),2);assert.deepEqual(rows.map(x=>x.state),['review_required','candidate_review_required']);assert.equal(await readFile(claimPath,'utf8'),claim);
 const next=JSON.parse(await readFile(join(f.profile.stateDirectory,'scheduled-20261202062000000.claimed.json'),'utf8'));assert.notEqual(next.pointId,JSON.parse(claim).pointId);
});
test('a torn claim survives service restart without becoming permission to dispatch',async()=>{
 const f=await fixture(),claimPath=join(f.profile.stateDirectory,'scheduled-20261202002000000.claimed.json');await writeFile(claimPath,'{',{flag:'wx',mode:0o600});
 for(let attempt=0;attempt<2;attempt++){
  const stop=new AbortController();await createRecoverySchedulerService({now:f.now,dispatch:f.dispatch,observe:async row=>{assert.equal(row.state,'review_required');stop.abort();}})(f.file,stop.signal);
 }
 assert.equal(f.captures(),0);assert.equal(await readFile(claimPath,'utf8'),'{');
});
test('the actual service executable refuses missing profile arguments without opening a provider',()=>{
 const child=spawnSync(process.execPath,['--conditions=react-server',new URL('../../scripts/recovery-scheduler-service.mjs',import.meta.url).pathname],{encoding:'utf8',timeout:15000});
 assert.equal(child.status,1);assert.equal(child.stdout,'');assert.equal(child.stderr,'RECOVERY_SCHEDULER_SERVICE_REVIEW_REQUIRED\n');
});
