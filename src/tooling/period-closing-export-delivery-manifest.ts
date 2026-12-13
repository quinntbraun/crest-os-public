import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseEncryptedClosingDeliveryJson,parseEncryptedClosingIndexJson} from './recovery-json.ts';
import type {parseClosingExportRoot} from './period-closing-export-manifest.ts';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_DELIVERY_REQUIRED');}
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function amount(v:unknown,max:number):v is number{return Number.isSafeInteger(v)&&typeof v==='number'&&v>0&&v<=max;}
function ciphertext(v:unknown){
 require(exact(v,['file','byteSize','sha256'])&&typeof v.file==='string'&&/^release-[a-f0-9-]{36}\.age$/.test(v.file)&&customerUuid(v.file.slice(8,-4))&&amount(v.byteSize,135266304)&&hash(v.sha256));
 return Object.freeze({file:v.file,byteSize:v.byteSize,sha256:v.sha256});
}
export function parseEncryptedClosingDelivery(text:string){
 const v=parseEncryptedClosingDeliveryJson(text);
 require(exact(v,['schemaVersion','profile','metadata','ciphertexts','normalRecoveryAdmission','completeBackup'])&&v.schemaVersion===1&&v.profile==='crest.encrypted-closing-export-delivery.v1'&&v.normalRecoveryAdmission===false&&v.completeBackup===false&&Array.isArray(v.ciphertexts)&&v.ciphertexts.length>=2&&v.ciphertexts.length<=104097&&exact(v.metadata,['plaintext','ciphertext'])&&exact(v.metadata.plaintext,['byteSize','sha256'])&&amount(v.metadata.plaintext.byteSize,134217728)&&hash(v.metadata.plaintext.sha256));
 const files=v.ciphertexts.map(ciphertext),seen=new Set(files.map(f=>f.file)),metadata=ciphertext(v.metadata.ciphertext),last=files.at(-1)!;
 require(seen.size===files.length&&last.file===metadata.file&&last.byteSize===metadata.byteSize&&last.sha256===metadata.sha256);
 return Object.freeze({metadata:Object.freeze({plaintext:Object.freeze({byteSize:v.metadata.plaintext.byteSize,sha256:v.metadata.plaintext.sha256}),ciphertext:metadata}),ciphertexts:Object.freeze(files),encryptedVolumeCount:files.length-1,normalRecoveryAdmission:false as const,completeBackup:false as const});
}
export function parseEncryptedClosingIndex(text:string,delivery:ReturnType<typeof parseEncryptedClosingDelivery>,root:ReturnType<typeof parseClosingExportRoot>){
 const v=parseEncryptedClosingIndexJson(text);require(exact(v,['schemaVersion','profile','volumes','normalRecoveryAdmission','completeBackup'])&&v.schemaVersion===1&&v.profile==='crest.encrypted-closing-export-index.v1'&&v.normalRecoveryAdmission===false&&v.completeBackup===false&&Array.isArray(v.volumes)&&v.volumes.length===root.volumes.length&&v.volumes.length===delivery.encryptedVolumeCount);
 return Object.freeze(v.volumes.map((part,i)=>{require(exact(part,['name','plaintext','ciphertext'])&&part.name===root.volumes[i]!.name&&exact(part.plaintext,['byteSize','sha256'])&&amount(part.plaintext.byteSize,134217728)&&hash(part.plaintext.sha256));const file=ciphertext(part.ciphertext),expected=delivery.ciphertexts[i]!;require(file.file===expected.file&&file.byteSize===expected.byteSize&&file.sha256===expected.sha256);return Object.freeze({name:part.name as string,plaintext:Object.freeze({byteSize:part.plaintext.byteSize,sha256:part.plaintext.sha256}),ciphertext:file});}));
}
