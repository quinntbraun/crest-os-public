import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,lstat,chmod,symlink,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {withStagedRuntimeProfile} from '../../src/tooling/runtime-profile-staging.ts';
import {readPrivateToolText} from '../../src/tooling/private-tool-files.ts';
assert.equal(process.platform,'linux');assert.equal(process.env.CREST_ENV,'test');assert.notEqual(process.getuid(),0);
const roots=[],signal=()=>new AbortController().signal;
after(async()=>{for(const root of roots)await rm(root,{recursive:true,force:true});});
async function fixture(text='{"fictional":"synthetic-secret-only"}'){
 const root=await mkdtemp(join(tmpdir(),'crest-stage-test-'));roots.push(root);const source=join(root,'provider-secret.json');await writeFile(source,text,{flag:'wx',mode:0o600});return {root,source,text};
}
test('a provider-readable profile is copied byte for byte into owned private files accepted by the unchanged reader',async()=>{
 const f=await fixture();await chmod(f.source,0o444);let staged;
 await assert.rejects(readPrivateToolText(f.source,65536,signal()),/PRIVATE_TOOL_FILE_REVIEW_REQUIRED/);
 assert.equal(await withStagedRuntimeProfile(f.source,async(path,abort)=>{
  staged=path;assert.notEqual(path,f.source);assert.equal(abort.aborted,false);
  const file=await lstat(path),directory=await lstat(dirname(path));assert.equal(file.uid,process.getuid());assert.equal(file.mode&0o777,0o600);assert.equal(directory.mode&0o777,0o700);
  assert.equal(await readPrivateToolText(path,65536,abort),f.text);return 'runtime-finished';
 },signal()),'runtime-finished');
 await assert.rejects(access(staged),{code:'ENOENT'});await assert.rejects(access(dirname(staged)),{code:'ENOENT'});assert.equal(await readFile(f.source,'utf8'),f.text);
});
test('a runtime failure removes only its owned copy and never exposes private error data',async()=>{
 const f=await fixture();let staged;
 await assert.rejects(withStagedRuntimeProfile(f.source,async path=>{staged=path;throw Error('private contents '+f.text+' '+path);},signal()),error=>error.message==='RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED'&&!String(error).includes(f.text));
 await assert.rejects(access(staged),{code:'ENOENT'});assert.equal(await readFile(f.source,'utf8'),f.text);
});
test('a root-owned readable mount can be staged without changing its owner, permissions or bytes',async()=>{
 // This harmless Docker-provided file exercises genuine root ownership while
 // keeping all real account credentials outside this test environment.
 const source='/etc/hostname',before=await lstat(source),text=await readFile(source,'utf8');assert.equal(before.uid,0);
 await withStagedRuntimeProfile(source,async(path,abort)=>{assert.equal((await lstat(path)).uid,process.getuid());assert.equal(await readPrivateToolText(path,65536,abort),text);},signal());
 const after=await lstat(source);assert.equal(after.uid,before.uid);assert.equal(after.mode,before.mode);assert.equal(await readFile(source,'utf8'),text);
});
test('an aborted request never calls the runtime or touches the provider source',async()=>{
 const f=await fixture(),controller=new AbortController();controller.abort();let calls=0;
 await assert.rejects(withStagedRuntimeProfile(f.source,async()=>{calls++;},controller.signal),/RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED/);assert.equal(calls,0);assert.equal(await readFile(f.source,'utf8'),f.text);
});
test('symlinks, directories, missing, empty, oversized and invalid UTF-8 input cannot reach runtime',async()=>{
 const f=await fixture(),link=join(f.root,'link');await symlink(f.source,link);let calls=0;
 for(const source of [link,f.root,join(f.root,'missing')])await assert.rejects(withStagedRuntimeProfile(source,async()=>{calls++;},signal()),/RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED/);
 for(const bytes of [Buffer.alloc(0),Buffer.alloc(65537,65),Buffer.from([255])]){const invalid=await fixture(bytes);await assert.rejects(withStagedRuntimeProfile(invalid.source,async()=>{calls++;},signal()),/RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED/);}
 assert.equal(calls,0);
});
test('parallel invocations receive distinct private copies and cleanup waits for each runtime',async()=>{
 const f=await fixture(),paths=[];let release;
 const gate=new Promise(resolve=>{release=resolve;});
 const first=withStagedRuntimeProfile(f.source,async path=>{paths.push(path);await gate;assert.equal(await readFile(path,'utf8'),f.text);},signal());
 for(let attempt=0;attempt<1000&&paths.length===0;attempt++)await new Promise(resolve=>setTimeout(resolve,1));assert.equal(paths.length,1);
 await withStagedRuntimeProfile(f.source,async path=>{paths.push(path);assert.notEqual(path,paths[0]);await access(paths[0]);},signal());
 await access(paths[0]);await assert.rejects(access(paths[1]),{code:'ENOENT'});release();await first;await assert.rejects(access(paths[0]),{code:'ENOENT'});
});
