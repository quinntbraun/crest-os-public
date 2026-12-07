import 'server-only';
import pg from 'pg';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {withRecoveryBackupLease} from './recovery-backup-lease.ts';
import {createPrivateClosingExport} from './period-closing-export-files.ts';
import {captureAndCompletePeriodClosingExport} from './period-closing-export-capture.ts';

type Input=Readonly<{client:pg.Client;businessId:string;appReleaseId:string;outputParent:string}>;
// A dedicated, already-connected/authorized source session is transferred to
// this private Linux operator entry point. It is always closed before return.
// Candidate source grants and release admission remain the caller's preflight;
// this operation neither creates them nor accepts an observed catalog as a pin.
export async function capturePrivatePeriodClosingExport(input:Input,external:AbortSignal){
 const ownedClient=input?.client;
 try{
  if(process.platform!=='linux'||!exact(input,['client','businessId','appReleaseId','outputParent'])||!(input.client instanceof pg.Client)||!customerUuid(input.businessId)||typeof input.appReleaseId!=='string'||!/^[a-f0-9]{40}$/.test(input.appReleaseId)||typeof input.outputParent!=='string')throw Error('PERIOD_CLOSING_PRIVATE_EXPORT_REQUIRED');
  const request=Object.freeze({...input});external.throwIfAborted();
  const result=await withRecoveryBackupLease(request.client,request.businessId,external,async lease=>{
   const stage=await createPrivateClosingExport(request.outputParent,{businessId:request.businessId,appReleaseId:request.appReleaseId},lease.signal);
   return await captureAndCompletePeriodClosingExport(lease,request.businessId,request.appReleaseId,stage);
  });
  return Object.freeze({forOperator:()=>result,toJSON():never{throw Error('PERIOD_CLOSING_PRIVATE_EXPORT_PRIVATE');}});
 }catch{throw Error('PERIOD_CLOSING_PRIVATE_EXPORT_REQUIRED');}
 finally{if(ownedClient instanceof pg.Client)await ownedClient.end().catch(()=>{});}
}
