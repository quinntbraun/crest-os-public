// Held service lifecycle. The existing scheduler owns durable slot claims and
// leases. This loop never removes a claim, retries a slot, or asserts success.
import {setTimeout as delay} from 'node:timers/promises';
import {latestRecoveryBackupSlot,nextRecoveryBackupSlot} from './recovery-protection-policy.ts';
type Observation=Readonly<{profile:'crest.backup-service-observation.v1';slot:string;state:'candidate_review_required'|'review_required';completeBackup:false}>;
type ScheduledResult=Readonly<{slot:string;pointId:string;state:string;completeBackup:boolean}>;
type Ports=Readonly<{
 dispatch:(args:readonly string[],signal:AbortSignal)=>Promise<ScheduledResult>;
 observe:(result:Observation)=>Promise<void>;
 now?:()=>string;
 wait?:(milliseconds:number,signal:AbortSignal)=>Promise<void>;
}>;
export class RecoverySchedulerServiceError extends Error{constructor(){super('RECOVERY_SCHEDULER_SERVICE_REVIEW_REQUIRED');this.name='RecoverySchedulerServiceError';}}
export function createRecoverySchedulerService(ports:Ports){
 const now=ports.now??(()=>new Date().toISOString());
 const wait=ports.wait??(async(milliseconds:number,signal:AbortSignal)=>{await delay(milliseconds,undefined,{signal});});
 let entered=false;
 return async(profileFile:string,signal:AbortSignal)=>{
  if(entered||typeof profileFile!=='string'||!profileFile.length)throw new RecoverySchedulerServiceError();entered=true;
  let highWaterSlot:string|undefined;
  try{
   while(!signal.aborted){
    const observedAt=now(),slot=latestRecoveryBackupSlot(observedAt);
    if(!highWaterSlot||slot>highWaterSlot){
     // Reserve the in-process high-water mark before dispatch. Cross-process
     // durability remains exclusively the existing scheduler's fsynced claim.
     highWaterSlot=slot;let state:Observation['state']='review_required';
     try{
      const result=await ports.dispatch([profileFile],signal);
      if(result.slot!==slot||result.state!=='candidate_review_required'||result.completeBackup!==false||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(result.pointId))throw new RecoverySchedulerServiceError();
      state='candidate_review_required';
     }catch{if(signal.aborted)break;}
     if(signal.aborted)break;
     // A failed observation stops the service. It cannot cause redispatch or a
     // false heartbeat. Logs contain neither a profile path nor provider data.
     await ports.observe(Object.freeze({profile:'crest.backup-service-observation.v1',slot,state,completeBackup:false}));
    }
    if(signal.aborted)break;
    const next=Date.parse(nextRecoveryBackupSlot(highWaterSlot!)),current=now();
    latestRecoveryBackupSlot(current); // Validate the clock before arithmetic.
    await wait(Math.max(1,Math.min(30000,next-Date.parse(current))),signal);
   }
  }catch{if(!signal.aborted)throw new RecoverySchedulerServiceError();}
  return Object.freeze({profile:'crest.backup-service-stopped.v1' as const,lastAttemptedSlot:highWaterSlot??null,completeBackup:false as const});
 };
}
