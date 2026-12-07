import {X509Certificate,createPrivateKey} from 'node:crypto';
import {isIP} from 'node:net';

// Local certificate preflight only. Peer trust, CA verification and certificate
// pins remain enforced by the actual TLS connection; this grants no authority.
export function validateOwnTlsCertificate(input:Readonly<{key:Uint8Array;cert:Uint8Array;hostname?:string}>,at=Date.now()){
 try{
  if(!Number.isFinite(at)||input.key.byteLength===0||input.key.byteLength>65536||input.cert.byteLength===0||input.cert.byteLength>65536)throw Error();
  const certificate=new X509Certificate(Buffer.from(input.cert)),privateKey=createPrivateKey(Buffer.from(input.key)),from=Date.parse(certificate.validFrom),until=Date.parse(certificate.validTo);
  if(!Number.isFinite(from)||!Number.isFinite(until)||from>at||until<=at||!certificate.checkPrivateKey(privateKey))throw Error();
  if(input.hostname!==undefined){const host=input.hostname.replace(/^\[|\]$/g,'');if(!host||!(isIP(host)?certificate.checkIP(host):certificate.checkHost(host,{subject:'never'})))throw Error();}
 }catch{throw Error('TLS_CERTIFICATE_REVIEW_REQUIRED');}
}
