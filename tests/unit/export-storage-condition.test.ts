import {expect,it} from 'vitest';
import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
import {S3Client} from '@aws-sdk/client-s3';
import {verifyExportStorageCondition} from '../../src/tooling/verify-export-storage-condition';

async function fixture(mode:'correct'|'overwrite'|'service_error'|'changed_read'|'oversized_read',run:(client:S3Client,requests:string[])=>Promise<void>,maxAttempts=1){
 const requests:string[]=[];let saved:Buffer|undefined;
 const server=createServer(async(req,res)=>{
  requests.push(req.method!);
  if(req.method==='PUT'){
   const chunks:Buffer[]=[];for await(const chunk of req)chunks.push(Buffer.from(chunk));
   expect(req.headers['if-none-match']).toBe('*');
   if(saved&&mode!=='overwrite'){
    res.writeHead(mode==='service_error'?503:412,{'content-type':'application/xml'});res.end('<Error><Code>'+(mode==='service_error'?'ServiceUnavailable':'PreconditionFailed')+'</Code></Error>');return;
   }
   saved=Buffer.concat(chunks);res.writeHead(200,{'etag':'"synthetic"'});res.end();return;
  }
  if(req.method==='GET'&&saved){
   const bytes=mode==='changed_read'?Buffer.alloc(saved.length,88):mode==='oversized_read'?Buffer.alloc(saved.length+1,88):saved;
   res.writeHead(200,{'content-type':'text/plain','content-length':bytes.length});res.end(bytes);return;
  }
  res.writeHead(404);res.end();
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const client=new S3Client({region:'us-east-2',endpoint:'http://127.0.0.1:'+(server.address() as AddressInfo).port,forcePathStyle:true,maxAttempts,credentials:{accessKeyId:'synthetic-access',secretAccessKey:'synthetic-secret'},requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});
 try{await run(client,requests);}finally{client.destroy();server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
}
const bucket='crest-storage-probe-fixture',signal=()=>new AbortController().signal;
it('proves conditional refusal and unchanged readback over the actual S3 HTTP protocol',async()=>{
 await fixture('correct',async(client,requests)=>{
  const proof=await verifyExportStorageCondition(client,bucket,signal());
  expect(proof).toMatchObject({conditionalOverwriteRefused:true,originalBytesPreserved:true,customerDataUsed:false,credentialsScopeVerified:false,quotaBehaviorVerified:false,productionReady:false});
  expect(requests).toEqual(['PUT','GET','PUT','GET']);
 });
});
it.each(['overwrite','service_error','changed_read','oversized_read'] as const)('refuses %s without certifying the provider',async mode=>{
 await fixture(mode,async(client,requests)=>{
  await expect(verifyExportStorageCondition(client,bucket,signal())).rejects.toThrow('EXPORT_STORAGE_CONDITION_REVIEW_REQUIRED');
  expect(requests.filter(method=>method==='PUT').length).toBeLessThanOrEqual(2);
 });
});
it.each(['crest-os-private-exports','originals','crest-storage-probe-','crest-storage-probe-a-','crest-storage-probe-../customer'])('never writes into an application or malformed bucket %s',async name=>{
 await fixture('correct',async(client,requests)=>{
  await expect(verifyExportStorageCondition(client,name,signal())).rejects.toThrow('EXPORT_STORAGE_CONDITION_REVIEW_REQUIRED');expect(requests).toEqual([]);
 });
});
it('rejects automatic SDK retries before any request',async()=>{
 await fixture('correct',async(client,requests)=>{
  await expect(verifyExportStorageCondition(client,bucket,signal())).rejects.toThrow('EXPORT_STORAGE_CONDITION_REVIEW_REQUIRED');expect(requests).toEqual([]);
 },2);
});
it('does no provider IO for a cancelled probe',async()=>{
 await fixture('correct',async(client,requests)=>{
  const aborted=new AbortController();aborted.abort();
  await expect(verifyExportStorageCondition(client,bucket,aborted.signal)).rejects.toThrow('EXPORT_STORAGE_CONDITION_REVIEW_REQUIRED');expect(requests).toEqual([]);
 });
});
