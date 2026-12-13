import 'server-only';
import {createHash} from 'node:crypto';
import {readEncryptedClosingExport} from './period-closing-export-delivery.ts';
import {parseEncryptedClosingIndex} from './period-closing-export-delivery-manifest.ts';
import {parseClosingExportRoot,parseClosingExportVolume} from './period-closing-export-manifest.ts';
import {restorePrivateClosingExport} from './period-closing-export-files.ts';
import {readClosingExportZip} from './period-closing-export-zip.ts';
import type {createRecoveryExportDecryption} from './recovery-database-capture.ts';
type Decrypt=ReturnType<typeof createRecoveryExportDecryption>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_EXPORT_RECOVERY_REQUIRED');}
function text(bytes:Uint8Array){const value=Buffer.from(bytes).toString('utf8');require(Buffer.from(value).equals(bytes));return value;}
// Recover portable business-data files only. Never execute neutral SQL, import
// financial rows, activate an application or grant normal recovery admission.
export async function recoverEncryptedClosingExport(input:Readonly<{directory:string;completionSha256:string;outputParent:string;workspace:string;identityFile:string}>,decrypt:Decrypt,signal:AbortSignal){
 const request=Object.freeze({...input});let controls:Record<string,Uint8Array>|undefined,stage='delivery';
 try{
  const delivery=await readEncryptedClosingExport(request.directory,request.completionSha256,signal),manifest=delivery.forDecryption();
  async function openZip(part:typeof manifest.metadata){
   stage='ciphertext';signal.throwIfAborted();const ciphertext=await delivery.readCiphertext(part.ciphertext.file);
   try{stage='decryption';const result=(await decrypt({workspace:request.workspace,identityFile:request.identityFile,ciphertext,expectedCiphertext:part.ciphertext,expectedPlaintext:part.plaintext},signal)).forRecoveryTools();require(result.authenticated===true&&result.bytes.byteLength===part.plaintext.byteSize&&createHash('sha256').update(result.bytes).digest('hex')===part.plaintext.sha256);return result.bytes;}finally{ciphertext.fill(0);}
  }
  const metadata=await openZip(manifest.metadata);
  try{stage='metadata_zip';controls=readClosingExportZip(metadata,{'staging.json':{maximum:4096},'manifest.json':{maximum:33554432},'complete.json':{maximum:4096},'encrypted-volumes.json':{maximum:33554432}});}finally{metadata.fill(0);}
  stage='index';const root=parseClosingExportRoot(text(controls['manifest.json']!)),parts=parseEncryptedClosingIndex(text(controls['encrypted-volumes.json']!),manifest,root);
  async function* volumes(){
   for(const [i,part] of parts.entries()){
    const bytes=await openZip(part);let files:Record<string,Uint8Array>|undefined,first:Record<string,Uint8Array>|undefined;
    try{
     stage='volume_manifest';first=readClosingExportZip(bytes,null);const original=first['manifest.json']!,volumeText=text(original),v=parseClosingExportVolume(volumeText,part.name);
     stage='volume_files';files=readClosingExportZip(bytes,{'manifest.json':{maximum:1048576,bytes:original.byteLength,sha256:root.volumes[i]!.manifestSha256},...Object.fromEntries(v.files.map(f=>[f.name,{maximum:67108864,bytes:f.bytes,sha256:f.sha256}]))});
     const volumeFiles=Object.fromEntries(v.files.map(f=>[f.name,files![f.name]!]));stage='writing_volume';yield Object.freeze({name:part.name,manifest:volumeText,files:volumeFiles});
    }finally{bytes.fill(0);if(first)for(const value of Object.values(first))value.fill(0);if(files)for(const value of Object.values(files))value.fill(0);}
   }
  }
  const recovered=await restorePrivateClosingExport(request.outputParent,{'staging.json':controls['staging.json']!,'manifest.json':controls['manifest.json']!,'complete.json':controls['complete.json']!},volumes(),signal),result=recovered.forOperator();
  return Object.freeze({forOperator:()=>Object.freeze({directory:result.directory,volumeCount:result.volumeCount,sourceCompletionSha256:request.completionSha256,plaintextAuthenticated:true as const,sourceFileIntegrityVerified:true as const,normalRecoveryAdmission:false as const,completeBackup:false as const}),toJSON():never{throw Error('PERIOD_CLOSING_EXPORT_RECOVERY_PRIVATE');}});
 }catch(error){const sourceFrames=[...String(error instanceof Error?error.stack:'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.ts:(\d+):/g)].map(m=>({module:m[1],line:Number(m[2])}));throw Object.assign(Error('PERIOD_CLOSING_EXPORT_RECOVERY_REQUIRED',{cause:{sourceFrames}}),{stage});}
 finally{if(controls)for(const value of Object.values(controls))value.fill(0);}
}
