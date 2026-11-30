import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,writeFile,chmod,symlink,rm,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {readConfigurationFile} from '../../src/server/production-configuration.ts';

async function fixture(work){
 const parent=resolve(tmpdir()),directory=await mkdtemp(join(parent,'crest-production-files-'));
 try{return await work(directory);}finally{assert.equal(dirname(directory),parent);assert.match(directory.slice(parent.length+1),/^crest-production-files-[A-Za-z0-9]+$/);assert.equal((await lstat(directory)).isSymbolicLink(),false);await rm(directory,{recursive:true,force:true});}
}
const refused=work=>assert.rejects(work,{name:'ProductionConfigurationError',message:'PRODUCTION_CONFIGURATION_REQUIRED'});

test('startup reader preserves exact bounded private binary files',()=>fixture(async directory=>{
 const path=join(directory,'private.key'),expected=Buffer.from([0,255,1,10,13,128]);await writeFile(path,expected,{mode:0o600});
 const actual=await readConfigurationFile(path,expected.length,true);assert.deepEqual(actual,expected);actual.fill(0);
}));
test('startup reader refuses empty, oversized, missing and nonregular files with a fixed error',()=>fixture(async directory=>{
 const path=join(directory,'profile.json');await writeFile(path,'',{mode:0o600});await refused(()=>readConfigurationFile(path,64,true));await writeFile(path,'x'.repeat(65));await refused(()=>readConfigurationFile(path,64,true));
 await refused(()=>readConfigurationFile(join(directory,'missing-private-name'),64,true));await refused(()=>readConfigurationFile(directory,64,true));
 for(const limit of [0,-1,1.5,NaN,65537])await refused(()=>readConfigurationFile(path,limit,true));
}));
test('startup reader refuses linked private files and public certificate files',{skip:process.platform==='win32'},()=>fixture(async directory=>{
 const path=join(directory,'private.key'),link=join(directory,'linked.key');await writeFile(path,'synthetic private bytes',{mode:0o600});await symlink(path,link);
 await refused(()=>readConfigurationFile(link,64,true));await refused(()=>readConfigurationFile(link,64,false));
}));
test('startup reader enforces private permissions while accepting public certificate material',{skip:process.platform==='win32'},()=>fixture(async directory=>{
 const path=join(directory,'material.pem');await writeFile(path,'synthetic certificate bytes',{mode:0o600});await chmod(path,0o644);await refused(()=>readConfigurationFile(path,64,true));assert.equal((await readConfigurationFile(path,64,false)).toString(),'synthetic certificate bytes');
}));
test('startup reader refuses a FIFO without waiting for a writer',{skip:process.platform==='win32',timeout:3000},()=>fixture(async directory=>{
 const path=join(directory,'pipe');execFileSync('mkfifo',[path]);await refused(()=>readConfigurationFile(path,64,true));
}));
