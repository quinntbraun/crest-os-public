import {exactCustomerObject as exact} from '../customer/customer-contract';
import {parseClearingAttempt,type ClearingAttempt} from '../bookkeeping/clearing-attempt';

export const clearingPendingKey='crest.clearing.pending-reference.v1';
export type ClearingPending=Readonly<{binding:string;attempt:ClearingAttempt}>;
type BrowserStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;

function pending(value:unknown):ClearingPending {
  if(!exact(value,['binding','attempt'])||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))
    throw Error('CLEARING_PENDING_REVIEW_REQUIRED');
  return Object.freeze({binding:value.binding,attempt:parseClearingAttempt(value.attempt)});
}

// Only opaque references. Exact byte comparisons reject duplicate keys,
// replacements by another workspace and malformed browser storage.
export function clearingPending(storage:BrowserStorage) {
  const refuse=()=>{throw Error('CLEARING_PENDING_REVIEW_REQUIRED');};
  function read(){
    try{
      const raw=storage.getItem(clearingPendingKey);
      if(raw===null)return null;
      if(raw.length>2048)return refuse();
      const entry=pending(JSON.parse(raw));
      if(JSON.stringify(entry)!==raw)return refuse();
      return entry;
    }catch{return refuse();}
  }
  function requireSame(entry:ClearingPending) {
    if(JSON.stringify(read())!==JSON.stringify(pending(entry)))refuse();
  }
  return {
    read,requireSame,
    write(entry:ClearingPending){
      const checked=pending(entry);
      if(read()!==null)refuse();
      storage.setItem(clearingPendingKey,JSON.stringify(checked));
      requireSame(checked);
      return checked;
    },
    clear(entry:ClearingPending){
      requireSame(entry);
      storage.removeItem(clearingPendingKey);
      if(read()!==null)refuse();
    },
  };
}
