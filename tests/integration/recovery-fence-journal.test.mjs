import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,chmod,rm,readFile,writeFile,stat,symlink,link,unlink,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createRecoveryFenceJournal,inspectRecoveryFenceJournal} from '../../src/tooling/recovery-fence-journal.ts';
const linux={skip:process.platform!=='linux'},signal=()=>new AbortController().signal,error={message:'RECOVERY_FENCE_JOURNAL_REVIEW_REQUIRED'};
async function fixture(){const directory=await mkdtemp(join(tmpdir(),'crest-fence-journal-'));await chmod(directory,0o700);const identity={incidentId:randomUUID(),operationId:randomUUID(),pointId:randomUUID()},input={...identity,authorizationEvidenceSha256:'a'.repeat(64)},intent={profile:'crest.restored-write-fence.v1',...identity,endpoint:'b'.repeat(64),authorities:[{businessId:randomUUID(),previousEpoch:randomUUID(),newEpoch:randomUUID(),previousVersion:'9007199254740993'}],ownerCount:1,sessionCount:2};return{directory,identity,input,intent,path:suffix=>join(directory,identity.operationId+'.'+suffix+'.json'),async close(){assert(directory.startsWith(join(tmpdir(),'crest-fence-journal-')));await rm(directory,{recursive:true,force:true});}};}

test('durable intent precedes mutation and the acknowledged commit survives a fresh inspector',linux,async()=>{
 const f=await fixture();let journal;try{
  journal=await createRecoveryFenceJournal(f.directory,f.input,signal());assert.throws(()=>JSON.stringify(journal));
  const reserved=await inspectRecoveryFenceJournal(f.directory,f.identity,signal());assert.equal(reserved.intent,null);assert.equal(reserved.databaseCommitAcknowledged,false);
  await journal.recordIntent(f.intent,signal());const before=await inspectRecoveryFenceJournal(f.directory,f.identity,signal());assert.deepEqual(before.intent,f.intent);assert.equal(before.outcomeReviewRequired,true);assert.equal(before.databaseCommitAcknowledged,false);
  await journal.recordCommitted(f.identity,signal());await journal.close();journal=undefined;
  const module=new URL('../../src/tooling/recovery-fence-journal.ts',import.meta.url).href;
  const code='const {inspectRecoveryFenceJournal}=await import(process.argv[1]);console.log(JSON.stringify(await inspectRecoveryFenceJournal(process.argv[2],JSON.parse(process.argv[3]),new AbortController().signal)));';
  const after=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',code,module,f.directory,JSON.stringify(f.identity)],{encoding:'utf8',timeout:10000}));assert.equal(after.databaseCommitAcknowledged,true);assert.equal(after.outcomeReviewRequired,false);assert.equal(after.reopenAuthorized,false);assert.equal(after.ownerAuthorizationVerified,false);assert.equal(after.independentCustodyVerified,false);assert.equal(after.intentSha256,before.intentSha256);
  for(const suffix of ['reserved','intent','committed'])assert.equal((await stat(f.path(suffix))).mode&0o077,0);
  await assert.rejects(createRecoveryFenceJournal(f.directory,f.input,signal()),error);
 }finally{await journal?.close();await f.close();}
});
test('foreign identity and commit before intent never create an acknowledgment',linux,async()=>{
 const f=await fixture();let journal;try{journal=await createRecoveryFenceJournal(f.directory,f.input,signal());await assert.rejects(journal.recordCommitted(f.identity,signal()),error);await assert.rejects(journal.recordIntent(f.intent,signal()),error);await assert.rejects(stat(f.path('committed')),{code:'ENOENT'});await assert.rejects(inspectRecoveryFenceJournal(f.directory,{...f.identity,pointId:randomUUID()},signal()),error);}finally{await journal?.close();await f.close();}
});
test('unprivate directory and symlinked directory refuse without reserving an operation',linux,async()=>{
 const f=await fixture(),alias=f.directory+'-alias';try{await chmod(f.directory,0o755);await assert.rejects(createRecoveryFenceJournal(f.directory,f.input,signal()),error);assert.deepEqual(await readdir(f.directory),[]);await chmod(f.directory,0o700);await symlink(f.directory,alias);await assert.rejects(createRecoveryFenceJournal(alias,f.input,signal()),error);assert.deepEqual(await readdir(f.directory),[]);}finally{await unlink(alias).catch(()=>{});await f.close();}
});
test('changed, truncated and unknown-field intent refuses inspection and commit',linux,async()=>{
 for(const damage of ['changed','truncated','unknown']){const f=await fixture();let journal;try{journal=await createRecoveryFenceJournal(f.directory,f.input,signal());await journal.recordIntent(f.intent,signal());const original=await readFile(f.path('intent'),'utf8'),parsed=JSON.parse(original);if(damage==='changed')parsed.intent.endpoint='c'.repeat(64);if(damage==='unknown')parsed.intent.secret='must refuse';await writeFile(f.path('intent'),damage==='truncated'?original.slice(0,-1):JSON.stringify(parsed)+'\n');await assert.rejects(journal.recordCommitted(f.identity,signal()),error);if(damage!=='changed')await assert.rejects(inspectRecoveryFenceJournal(f.directory,f.identity,signal()),error);else assert.equal((await inspectRecoveryFenceJournal(f.directory,f.identity,signal())).databaseCommitAcknowledged,false);}finally{await journal?.close();await f.close();}}
});
test('hardlinked or world-readable records cannot be used as private evidence',linux,async()=>{
 for(const damage of ['permissions','hardlink']){const f=await fixture();let journal;try{journal=await createRecoveryFenceJournal(f.directory,f.input,signal());await journal.recordIntent(f.intent,signal());if(damage==='permissions')await chmod(f.path('intent'),0o644);else await link(f.path('intent'),join(f.directory,'second-link'));await assert.rejects(inspectRecoveryFenceJournal(f.directory,f.identity,signal()),error);await assert.rejects(journal.recordCommitted(f.identity,signal()),error);}finally{await journal?.close();await f.close();}}
});
test('concurrent or duplicate intent cannot overwrite the originally retained epochs',linux,async()=>{
 const f=await fixture();let journal;try{journal=await createRecoveryFenceJournal(f.directory,f.input,signal());const first=journal.recordIntent(f.intent,signal());await assert.rejects(journal.recordIntent({...f.intent,endpoint:'d'.repeat(64)},signal()),error);await first;await assert.rejects(journal.recordIntent(f.intent,signal()),error);const inspected=await inspectRecoveryFenceJournal(f.directory,f.identity,signal());assert.deepEqual(inspected.intent,f.intent);assert.equal(inspected.databaseCommitAcknowledged,false);}finally{await journal?.close();await f.close();}
});
test('process death leaves the original intent inspectable and prevents automatic takeover',{...linux,timeout:20000},async()=>{
 const f=await fixture();let child;try{const module=new URL('../../src/tooling/recovery-fence-journal.ts',import.meta.url).href,code='setInterval(()=>{},1000);const {createRecoveryFenceJournal}=await import(process.argv[1]);const j=await createRecoveryFenceJournal(process.argv[2],JSON.parse(process.argv[3]),new AbortController().signal);await j.recordIntent(JSON.parse(process.argv[4]),new AbortController().signal);process.stdout.write("INTENT_READY\\n");';child=spawn(process.execPath,['--input-type=module','-e',code,module,f.directory,JSON.stringify(f.input),JSON.stringify(f.intent)],{stdio:['ignore','pipe','pipe']});let text='';await new Promise((resolve,reject)=>{child.stdout.on('data',chunk=>{text+=chunk;if(text.includes('INTENT_READY\n'))resolve();});child.once('error',reject);child.once('exit',()=>reject(Error('writer exited before retaining intent')));});const exited=once(child,'exit');child.kill('SIGKILL');await exited;const inspected=await inspectRecoveryFenceJournal(f.directory,f.identity,signal());assert.deepEqual(inspected.intent,f.intent);assert.equal(inspected.databaseCommitAcknowledged,false);assert.equal(inspected.outcomeReviewRequired,true);await assert.rejects(createRecoveryFenceJournal(f.directory,f.input,signal()),error);}finally{if(child?.exitCode===null&&child?.signalCode===null){const exited=once(child,'exit');child.kill('SIGKILL');await exited;}await f.close();}
});
test('pre-cancelled creation writes nothing',linux,async()=>{
 const f=await fixture();try{const controller=new AbortController();controller.abort();await assert.rejects(createRecoveryFenceJournal(f.directory,f.input,controller.signal),error);assert.deepEqual(await readdir(f.directory),[]);}finally{await f.close();}
});
