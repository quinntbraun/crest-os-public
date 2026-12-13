import 'server-only';
import {exportPartObjectKey,maximumExportPartBytes,maximumEncryptedExportPartBytes} from '../security/export-part-crypto.ts';
import type {ExportPartBinding} from '../security/export-part-crypto.ts';

export type ExportPartIntent=Readonly<{
 formatVersion:1;objectKey:string;keyId:string;plaintextBytes:number;plaintextSha256:string;ciphertextBytes:number;ciphertextSha256:string;
}>;
type Failure='EXPORT_OBJECT_REVIEW_REQUIRED'|'EXPORT_OBJECT_WRITE_UNCERTAIN'|'EXPORT_OBJECT_EXISTS';
export class ExportObjectError extends Error{readonly code:Failure;constructor(code:Failure='EXPORT_OBJECT_REVIEW_REQUIRED'){super(code);this.name='ExportObjectError';this.code=code;}}
function require(value:unknown):asserts value{if(!value)throw new ExportObjectError();}
const hash=/^[a-f0-9]{64}$/;
const fields=['formatVersion','objectKey','keyId','plaintextBytes','plaintextSha256','ciphertextBytes','ciphertextSha256'];
function exact(value:unknown):value is Record<string,unknown>{return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===fields.length&&fields.every(k=>Object.hasOwn(value,k));}
export function parseExportPartIntent(value:unknown,binding:ExportPartBinding):ExportPartIntent{
 require(exact(value)&&value.formatVersion===1&&value.objectKey===exportPartObjectKey(binding)&&typeof value.keyId==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(value.keyId)
  &&typeof value.plaintextBytes==='number'&&Number.isSafeInteger(value.plaintextBytes)&&value.plaintextBytes>=1&&value.plaintextBytes<=maximumExportPartBytes
  &&typeof value.ciphertextBytes==='number'&&Number.isSafeInteger(value.ciphertextBytes)&&value.ciphertextBytes>=1&&value.ciphertextBytes<=maximumEncryptedExportPartBytes
  &&typeof value.plaintextSha256==='string'&&hash.test(value.plaintextSha256)&&typeof value.ciphertextSha256==='string'&&hash.test(value.ciphertextSha256));
 return Object.freeze({...value}) as ExportPartIntent;
}
