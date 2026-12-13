import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRecoverySchedulerService} from '../../src/tooling/recovery-scheduler-service.ts';
const pointId='a0000000-0000-4000-8000-000000000001';
const result=slot=>({slot,pointId,state:'candidate_review_required',completeBackup:false});
test('catch-up captures only the newest UTC slot and waits for the next boundary',async()=>{
 const controller=new AbortController(),calls=[],observations=[],waits=[];
 let clock='2026-12-02T05:00:00.000Z';
 const run=createRecoverySchedulerService({now:()=>clock,dispatch:async args=>{calls.push(args);return result(calls.length===1?'2026-12-02T00:20:00.000Z':'2026-12-02T06:20:00.000Z');},observe:async value=>{observations.push(value);if(observations.length===2)controller.abort();},wait:async milliseconds=>{waits.push(milliseconds);clock='2026-12-02T06:20:00.000Z';}});
 const stopped=await run('/private/capture.json',controller.signal);
 assert.equal(calls.length,2);assert.deepEqual(calls[0],['/private/capture.json']);assert.deepEqual(waits,[30000]);
 assert(observations.every(row=>row.completeBackup===false));assert.equal(stopped.completeBackup,false);
 assert(!JSON.stringify(observations).includes('/private'));
});
test('unknown dispatch outcome is observed once and never retried within its slot',async()=>{
 const controller=new AbortController(),observations=[];let clock='2026-12-02T00:20:00.000Z',calls=0,waits=0;
 const run=createRecoverySchedulerService({now:()=>clock,dispatch:async()=>{calls++;throw Error('private provider response');},observe:async row=>{observations.push(row);},wait:async()=>{waits++;if(waits===3)clock='2026-12-02T06:20:00.000Z';if(waits===4)controller.abort();}});
 await run('/private/profile',controller.signal);assert.equal(calls,2);assert.equal(observations.length,2);assert(observations.every(x=>x.state==='review_required'));assert(!JSON.stringify(observations).includes('private'));
});
test('clock rollback cannot repeat a captured slot or historical slots',async()=>{
 const controller=new AbortController();let clock='2026-12-02T12:20:00.000Z',calls=0,waits=0;
 const run=createRecoverySchedulerService({now:()=>clock,dispatch:async()=>{calls++;return result('2026-12-02T12:20:00.000Z');},observe:async()=>{},wait:async ms=>{assert(ms>=1&&ms<=30000);waits++;clock=waits===1?'2026-12-01T00:20:00.000Z':'2026-12-02T12:21:00.000Z';if(waits===3)controller.abort();}});
 await run('/private/profile',controller.signal);assert.equal(calls,1);
});
test('a candidate cannot be promoted through a forged complete result',async()=>{
 const controller=new AbortController(),rows=[];
 const run=createRecoverySchedulerService({now:()=> '2026-12-02T00:20:00.000Z',dispatch:async()=>({...result('2026-12-02T00:20:00.000Z'),completeBackup:true}),observe:async row=>{rows.push(row);controller.abort();}});
 await run('/private/profile',controller.signal);assert.equal(rows[0].state,'review_required');assert.equal(rows[0].completeBackup,false);
});
test('shutdown waits for the active dispatch to settle and never starts another',async()=>{
 const controller=new AbortController();let release,calls=0,observations=0,finished=false;
 const pending=new Promise(resolve=>{release=resolve;});
 const run=createRecoverySchedulerService({now:()=> '2026-12-02T00:20:00.000Z',dispatch:async(args,signal)=>{calls++;assert.equal(signal,controller.signal);await pending;return result('2026-12-02T00:20:00.000Z');},observe:async()=>{observations++;}});
 const running=run('/private/profile',controller.signal).then(()=>{finished=true;});
 await Promise.resolve();controller.abort();await Promise.resolve();assert.equal(finished,false);release();await running;
 assert.equal(calls,1);assert.equal(observations,0);
});
test('one service instance refuses a concurrent second loop',async()=>{
 const controller=new AbortController();let release;
 const run=createRecoverySchedulerService({now:()=> '2026-12-02T00:20:00.000Z',dispatch:async()=>new Promise(resolve=>{release=()=>resolve(result('2026-12-02T00:20:00.000Z'));}),observe:async()=>{}});
 const first=run('/private/profile',controller.signal);
 await assert.rejects(()=>run('/private/profile',controller.signal),/SERVICE_REVIEW_REQUIRED/);controller.abort();release();await first;
});
test('a broken durable observation sink stops rather than silently looping',async()=>{
 let calls=0;const run=createRecoverySchedulerService({now:()=> '2026-12-02T00:20:00.000Z',dispatch:async()=>{calls++;return result('2026-12-02T00:20:00.000Z');},observe:async()=>{throw Error('disk write failed');}});
 await assert.rejects(()=>run('/private/profile',new AbortController().signal),/SERVICE_REVIEW_REQUIRED/);assert.equal(calls,1);
});
test('the actual cancellable timer releases shutdown without waiting for the next poll',{timeout:5000},async()=>{
 const controller=new AbortController();let observations=0;
 const run=createRecoverySchedulerService({now:()=> '2026-12-02T00:20:00.000Z',dispatch:async()=>result('2026-12-02T00:20:00.000Z'),observe:async()=>{observations++;setTimeout(()=>controller.abort(),5);}});
 const stopped=await run('/private/profile',controller.signal);assert.equal(observations,1);assert.equal(stopped.completeBackup,false);
});
