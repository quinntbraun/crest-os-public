import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {writePeriodClosingSourceVolumes} from '../bookkeeping/period-closing-export-stream.ts';
import type {RecoveryBackupLease} from './recovery-backup-lease.ts';
import type {createPrivateClosingExport} from './period-closing-export-files.ts';

type Stage=Pick<Awaited<ReturnType<typeof createPrivateClosingExport>>,'writeVolume'|'finishCommittedSnapshot'>;
// Private operator composition: the caller supplies an already-authorized,
// dedicated export session and a private stage. No grants or activation here.
// The lease holds the business lock until storage finalization finishes.
export async function captureAndCompletePeriodClosingExport(lease:RecoveryBackupLease,businessId:string,appReleaseId:string,stage:Stage){
 function check(){lease.signal.throwIfAborted();}
 try{
  if(!customerUuid(businessId)||businessId!==lease.businessId||!/^[a-f0-9]{40}$/.test(appReleaseId))throw Error('PERIOD_CLOSING_EXPORT_CAPTURE_REQUIRED');
  check();const captured=await lease.captureCommitted(async(snapshot,signal)=>{
   if(snapshot.databaseRole!=='crest_export')throw Error('PERIOD_CLOSING_EXPORT_CAPTURE_REQUIRED');
   return await writePeriodClosingSourceVolumes(businessId,async(sql,args)=>(await snapshot.query(sql,args)).rows,()=>signal.throwIfAborted(),appReleaseId,async(name,volume)=>stage.writeVolume(name,volume));
  });
  check();if(captured.transactionCommitted!==true)throw Error('PERIOD_CLOSING_EXPORT_CAPTURE_REQUIRED');await lease.assertHeld();check();
  const completed=await stage.finishCommittedSnapshot(captured.value.manifest);check();
  return Object.freeze({completed,proof:captured.value.proof,normalRecoveryAdmission:false as const,completeBackup:false as const});
 }catch{throw Error('PERIOD_CLOSING_EXPORT_CAPTURE_REQUIRED');}
}
