import 'server-only';
import {allowFileBody} from '../../files/upload-deadlines.ts';
import {createHash} from 'node:crypto';
import {createTrustedTransport} from '../../security/trusted-transport.ts';
import type {IngressConfiguration,transportFromIncomingMessage} from '../../security/trusted-transport.ts';
import {createRequestProtection} from '../../security/request-protection.ts';
import {readBrowserCookies} from '../../security/browser-http.ts';
import {privateJsonResponse,readFlatJsonBody} from '../../security/private-http.ts';
import {boundedFileStream} from '../../files/bounded-file-stream.ts';
import {createPrivateFileCsrfVerifier,createSessionCsrfVerifier} from '../../security/session-request-guard.ts';
import {createSessionRequestAdmission} from '../../security/session-request-admission.ts';
import type {SessionDatabaseConfiguration} from '../../security/session-database.ts';
import {productionCapability} from '../../security/production-capabilities.ts';
import type {ProductionCapabilityConfiguration} from '../../security/production-capabilities.ts';
import {expenseCheck as check,expenseId,expenseRevision} from './expense-contract.ts';
import {createReceiptDirectory} from './receipt-directory.ts';
import {createReceiptDownload} from './receipt-workflow.ts';
import type {createReceiptObjectStore} from './receipt-object-store.ts';
import type {ReceiptRecord} from './receipt-contract.ts';
import {parseReceiptOriginal} from './receipt-contract.ts';
import {fileTypes} from '../../files/validation-contract.ts';
import type {FileType} from '../../files/validation-contract.ts';
const fields={operation:['operationId','recoveryEpoch','receiptId','expenseId','expenseRevision','expectedRevision'],list:['expenseId'],status:['receiptId'],reserve:['recoveryEpoch','operationId','receiptId','expenseId','expenseRevision','declaredType','byteSize'],upload:['receiptId'],publish:['recoveryEpoch','operationId','receiptId','expenseId','expenseRevision'],download:['receiptId','variant']} as const;
type Config=SessionDatabaseConfiguration&ProductionCapabilityConfiguration&{origin:string;ingress:IngressConfiguration;businessId:string};
// This is an operator-supplied isolated dispatcher transport, never browser
// candidate metadata or a Docker socket handed to the ordinary web process.
export type ReceiptDispatch=(credential:string,businessId:string,receiptId:string,operationId:string,signal:AbortSignal)=>Promise<void>;
export const receiptPrefix='/api/business/expense-receipts/';
export function receiptFailure(status=503){return privateJsonResponse({error:'RECEIPT_REQUEST_FAILED'},status);}
export type ExpenseReceiptRuntime=Readonly<{
 objects:ReturnType<typeof createReceiptObjectStore>;dispatch:ReceiptDispatch;stagingOrigin:string;close?:()=>void;
}>;
export type SyntheticExpenseReceiptRuntime=ExpenseReceiptRuntime;
export const receiptView=(record:ReceiptRecord)=>Object.freeze({receiptId:record.reservation.receiptId,expenseId:record.reservation.expenseId,expenseRevision:record.reservation.expenseRevision,receiptVersion:record.receiptVersion,status:record.candidate?'available' as const:'reserved' as const,declaredType:record.reservation.declaredType,byteSize:record.reservation.byteSize,sourceSha256:record.candidate?.source.sha256??null});
// Trusted runtime composition only. Production additionally requires a scoped
// capability, fixed provider origin and a separately supplied isolated dispatcher.
export function createReceiptHttp(config:Config,provider:Parameters<typeof createReceiptDirectory>[1],tokens:Parameters<typeof createReceiptDirectory>[2],objects:ReturnType<typeof createReceiptObjectStore>|undefined,dispatch:ReceiptDispatch|undefined,enabled=false,stagingOrigin?:string){
 check(expenseId(config.businessId)&&typeof enabled==='boolean'&&(!enabled||(config.environment==='test'||productionCapability(config,'expenseReceipts'))&&objects&&dispatch));const resolve=createTrustedTransport(config),protect=createRequestProtection(config),csrf=createSessionCsrfVerifier(config),admit=createSessionRequestAdmission(config),directory=enabled?createReceiptDirectory(config,provider,tokens):undefined,download=enabled?createReceiptDownload(directory!,objects!,true):undefined;
 const storage=stagingOrigin===undefined?undefined:new URL(stagingOrigin);
 if(storage)check(enabled&&storage.origin===stagingOrigin&&(config.environment==='test'
  ?storage.hostname==='127.0.0.1'&&storage.port&&['http:','https:'].includes(storage.protocol)
  :/^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(stagingOrigin!)));
 if(enabled&&config.environment==='production')check(storage);
 const fileCsrf=createPrivateFileCsrfVerifier(config);
 return async(request:Request,peer:ReturnType<typeof transportFromIncomingMessage>)=>{let submitted=false;try{
  resolve(request,peer);const url=new URL(request.url),route=url.pathname.slice(receiptPrefix.length) as keyof typeof fields|'upload-file';
  const relay=route==='upload-file';
  if(!enabled||url.search||url.hash||!url.pathname.startsWith(receiptPrefix)||(relay?!storage:!Object.hasOwn(fields,route)||route==='upload'&&storage))return receiptFailure(404);
  if(request.method!=='POST'){const response=privateJsonResponse({error:'RECEIPT_REQUEST_FAILED'},405);response.headers.set('Allow','POST');return response;}
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(route==='publish'?180000:relay?120000:40000)]);
  if(!relay)protect.requireOrigin(request);
  const bounded=new Request(request,{signal}),credential=readBrowserCookies(bounded.headers).session;
  check(credential);
  const input:Readonly<Record<string,unknown>>=relay?{receiptId:request.headers.get('x-crest-receipt-id')}:await readFlatJsonBody(bounded,fields[route],8192);
  if(route==='list')check(expenseId(input.expenseId));else check(expenseId(input.receiptId));
  if(route==='reserve')check(expenseId(input.recoveryEpoch)&&expenseId(input.operationId)&&expenseId(input.expenseId)&&expenseRevision(input.expenseRevision)&&fileTypes.includes(input.declaredType as FileType)&&Number.isSafeInteger(input.byteSize)&&Number(input.byteSize)>0&&Number(input.byteSize)<=25*1024*1024);
  if(route==='publish')check(expenseId(input.operationId));if(route==='download')check(input.variant==='original'||input.variant==='preview');
  const original=route==='operation'?parseReceiptOriginal(input):route==='publish'?parseReceiptOriginal({...input,expectedRevision:'1'}):undefined;
  const session=await (relay?fileCsrf:csrf)(bounded,credential,signal),binding=createHash('sha256').update('crest.expense.edit.v1\0').update(config.businessId).update('\0').update(session).digest('base64url');check(request.headers.get('x-crest-edit-binding')===binding);
  if(!await admit(credential,'ordinary',signal)){const response=privateJsonResponse({error:'RECEIPT_REQUEST_LIMITED'},429);response.headers.set('Retry-After','60');return response;}
  if(route==='operation'){const result=await directory!.lookup(credential,config.businessId,original!,signal);check(!signal.aborted);return privateJsonResponse(result.state==='absent'?result:{state:'committed',original,receipt:receiptView(result.receipt)});}
  if(route==='list')return privateJsonResponse({receipts:(await directory!.list(credential,config.businessId,input.expenseId as string,signal)).map(receiptView)});
  if(route==='reserve'){submitted=true;return privateJsonResponse({receipt:receiptView(await directory!.reserve(credential,{businessId:config.businessId,recoveryEpoch:input.recoveryEpoch as string,operationId:input.operationId as string,receiptId:input.receiptId as string,expenseId:input.expenseId as string,expenseRevision:input.expenseRevision as string,declaredType:input.declaredType as FileType,byteSize:input.byteSize as number},signal))});}
  const receiptId=input.receiptId as string;
  if(route==='status')return privateJsonResponse({receipt:receiptView(await directory!.read(credential,config.businessId,receiptId,signal))});
  if(route==='download')return await download!(credential,config.businessId,receiptId,input.variant as 'original'|'preview',signal);
  const record=await directory!.read(credential,config.businessId,receiptId,signal);
  if(route==='upload'||relay){
   const {reservation}=record;
   check(record.candidate===null);
   await directory!.writable(credential,reservation,signal);
   const capability=(await objects!.issueReservedUpload(reservation,signal)).forUpload();
   check(!signal.aborted);
   if(!relay)return privateJsonResponse({capability});
   const destination=new URL(capability.url);
   check(destination.origin===storage!.origin&&!destination.username&&!destination.password&&!destination.hash
    &&destination.searchParams.has('X-Amz-Signature')&&bounded.body
    &&bounded.headers.get('content-type')===reservation.declaredType
    &&bounded.headers.get('content-length')===String(reservation.byteSize));
   allowFileBody(request);
    const body=boundedFileStream(bounded.body,reservation.byteSize,signal);
   submitted=true;
   const response=await fetch(destination,{method:'PUT',headers:{...capability.headers,'content-length':String(reservation.byteSize)},
    signal,body,duplex:'half',cache:'no-store',redirect:'error'} as RequestInit);
   void response.body?.cancel().catch(()=>undefined);
   check(response.ok&&!signal.aborted);
   return privateJsonResponse({state:'uploaded',receiptId});
  }
  check(original&&original.recoveryEpoch===record.reservation.recoveryEpoch&&original.expenseId===record.reservation.expenseId&&original.expenseRevision===record.reservation.expenseRevision);submitted=true;if(!record.candidate)await dispatch!(credential,config.businessId,receiptId,input.operationId as string,signal);const confirmed=await directory!.lookup(credential,config.businessId,original,signal);check(!signal.aborted&&confirmed.state==='committed'&&confirmed.receipt.candidate);return privateJsonResponse({receipt:receiptView(confirmed.receipt)});
 }catch{return privateJsonResponse({error:submitted?'RECEIPT_OUTCOME_UNKNOWN':'RECEIPT_REQUEST_FAILED'},submitted?503:400);}};
}
