import assert from 'node:assert/strict';

// Wrap the real encrypted SDK fixture, preserving every original operation.
// The HTTP scenario independently supplies its genuine authorized caller.
export function sessionExportCustody(store,credential,actorId){
 assert.equal(process.env.CREST_ENV,'test');let opened=0,closed=0,downloads=0,stopped=false;
 const active=new Set();
 const directory={
  forSession(current,actor){
   assert(!stopped&&current===credential&&actor===actorId,'Exact current export caller required');opened++;
   let done=false;const close=()=>{if(!done){done=true;closed++;active.delete(close);}};active.add(close);
   const scoped=Object.freeze(Object.fromEntries(['prepare','writeCandidate','verifyCandidate','readVerified'].map(name=>[name,async(...args)=>{assert(!done&&!stopped,'Closed export handle');return store[name](...args);}])));
   return Object.freeze({store:scoped,close,toJSON(){throw Error('PRIVATE_SESSION_EXPORT_FIXTURE');}});
  },
  async readVerifiedForSession(current,actor,...args){downloads++;const handle=directory.forSession(current,actor);try{return await handle.store.readVerified(...args);}finally{handle.close();}},
  close(){stopped=true;for(const close of active)close();},
  verify(){assert(opened>0&&downloads>0);assert.equal(closed,opened);assert.equal(active.size,0);return {sessionScopedWorkerAndDownload:true,opened,closed,downloads};},
  toJSON(){throw Error('PRIVATE_SESSION_EXPORT_FIXTURE');}
 };
 return Object.freeze(directory);
}
