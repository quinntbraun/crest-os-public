import {parseTransferTransitControlWire,transferTransitControlHashInput} from '../bookkeeping/transfer-transit-contract';
export async function parseTransferTransitControlBrowser(raw:unknown,business:string,throughOn:string){
 const result=parseTransferTransitControlWire(raw,business,throughOn),content=new TextEncoder().encode(transferTransitControlHashInput(raw));
 const digest=await crypto.subtle.digest('SHA-256',content),sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
 if(sha256!==result.sourceSha256)throw Error('TRANSFER_TRANSIT_CONTROL_REVIEW_REQUIRED');return result;
}
