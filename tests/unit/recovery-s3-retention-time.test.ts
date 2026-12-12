import {it,expect} from 'vitest';
import {S3Client,PutObjectCommand} from '@aws-sdk/client-s3';
import {recoveryS3RetentionTime} from '../support/recovery-s3-retention-time.mjs';

async function serializedRetention(value:string){
 let retained:string|undefined;
 const client=new S3Client({region:'us-east-1',credentials:{accessKeyId:'synthetic-access-key',secretAccessKey:'synthetic-secret-key'},maxAttempts:1,requestChecksumCalculation:'WHEN_REQUIRED',requestHandler:{async handle(request:{headers:Record<string,string>}){
  retained=request.headers['x-amz-object-lock-retain-until-date'];
  return {response:{statusCode:200,headers:{'x-amz-version-id':'synthetic-version'},body:undefined}};
 }}});
 try{await client.send(new PutObjectCommand({Bucket:'crest-synthetic-vault',Key:'synthetic.age',Body:'synthetic encrypted fixture',ObjectLockMode:'COMPLIANCE',ObjectLockRetainUntilDate:new Date(value)}));return retained;}finally{client.destroy();}
}

it.each(['000','001','120','123'])('retains the exact UTC instant when the pinned SDK serializes %s milliseconds',async milliseconds=>{
 const expected='2026-12-11T15:20:16.'+milliseconds+'Z',wire=await serializedRetention(expected);
 if(milliseconds==='000')expect(wire).toBe('2026-12-11T15:20:16Z');
 expect(recoveryS3RetentionTime(wire)).toBe(expected);
});
it('does not equate a shorter retention instant with the expected timestamp',()=>{
 expect(recoveryS3RetentionTime('2026-12-11T15:20:15Z')).not.toBe('2026-12-11T15:20:16.000Z');
});
it.each([null,undefined,0,'','invalid','2026-12-11','2026-02-31T15:20:16Z','2026-12-11T15:20:16+00:00','2026-12-11T15:20:16.1Z'])('refuses malformed or unsupported SDK timestamp: %j',value=>{
 expect(()=>recoveryS3RetentionTime(value)).toThrow();
});
