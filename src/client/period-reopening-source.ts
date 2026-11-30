import {parsePeriodReopeningResultWire} from '../bookkeeping/period-reopening-contract.ts';
import type {PeriodReopeningReference} from '../bookkeeping/period-reopening-contract.ts';
import {postgresJsonb} from '../bookkeeping/postgres-jsonb.ts';
export async function parsePeriodReopeningBrowserResult(value:unknown,businessId:string,reference:PeriodReopeningReference){
 const sealed=structuredClone(value),result=parsePeriodReopeningResultWire(sealed,businessId,reference);
 if(result.state==='committed'){
  const bytes=new TextEncoder().encode(postgresJsonb(result.receipt.priorLock));
  try{const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');if(digest!==result.receipt.priorLockSha256)throw Error('PERIOD_REOPEN_REVIEW_REQUIRED');}finally{bytes.fill(0);}
 }
 return result;
}
