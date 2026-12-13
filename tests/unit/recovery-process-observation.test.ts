import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {spawnSync} from 'node:child_process';
import {expect,it} from 'vitest';
import {observeRecoveryProcess,recoveryProcessDescriptor} from '../support/recovery-process-observation.mjs';

it('selects only the fixed tool and phase without retaining private arguments',()=>{
 expect(recoveryProcessDescriptor('docker',['run','--env','PGPASSWORD=PRIVATE_SENTINEL','pinned-image','pg_dump','--version'])).toEqual({tool:'pg_dump',phase:'version'});
 expect(recoveryProcessDescriptor('docker',['exec','--env','PGPASSWORD=PRIVATE_SENTINEL','PRIVATE_CONTAINER','pg_dump','--version'])).toEqual({tool:'pg_dump',phase:'version'});
 expect(recoveryProcessDescriptor('C:\\private\\age.exe',['--encrypt','--recipient','PRIVATE_SENTINEL'])).toEqual({tool:'age',phase:'encrypt'});
 expect(recoveryProcessDescriptor('docker',['run','pinned-image','auth','serve'])).toBeNull();
 expect(recoveryProcessDescriptor('node',['pg_dump','--version'])).toBeNull();
 expect(recoveryProcessDescriptor('docker',null)).toBeNull();
});
it('reports closed process counts without changing stream bytes or exposing causes',()=>{
 const child=Object.assign(new EventEmitter(),{stdout:new PassThrough(),stderr:new PassThrough()}),events:unknown[]=[],seen:string[]=[];
 observeRecoveryProcess(child,{tool:'pg_dump',phase:'version'},(event:unknown)=>events.push(event));
 child.stdout.on('data',chunk=>seen.push(chunk.toString()));child.stderr.on('data',chunk=>seen.push(chunk.toString()));
 child.stdout.write('PRIVATE_OUTPUT_SENTINEL');child.stderr.write('PRIVATE_ERROR_SENTINEL');child.emit('error',Object.assign(Error('PRIVATE_CAUSE_SENTINEL'),{code:'ENOENT'}));child.emit('close',1,null);
 expect(seen).toEqual(['PRIVATE_OUTPUT_SENTINEL','PRIVATE_ERROR_SENTINEL']);expect(events).toHaveLength(1);
 expect(events[0]).toMatchObject({tool:'pg_dump',phase:'version',state:'closed',stdoutBytes:23,stderrBytes:22,exitCode:1,signal:null,errorCode:'ENOENT'});
 expect(JSON.stringify(events)).not.toContain('PRIVATE');expect(Object.isFrozen(events[0])).toBe(true);
});
it('preserves success, killed-process and unknown-code distinctions with closed fields',()=>{
 for(const [code,signal,errorCode,expected]of [[0,null,null,{exitCode:0,signal:null,errorCode:null}],[null,'SIGTERM','PRIVATE_CODE',{exitCode:null,signal:'SIGTERM',errorCode:'OTHER'}],[999,'PRIVATE_SIGNAL',null,{exitCode:null,signal:'OTHER',errorCode:null}]]as const){
  const child=new EventEmitter(),events:unknown[]=[];observeRecoveryProcess(child,{tool:'age',phase:'version'},(event:unknown)=>events.push(event));if(errorCode)child.emit('error',{code:errorCode,message:'PRIVATE'});child.emit('close',code,signal);expect(events[0]).toMatchObject(expected);expect(JSON.stringify(events)).not.toContain('PRIVATE');
 }
});
it('observes the real pinned age process through named ESM imports without changing its result',()=>{
 const code=`import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';const path=fileURLToPath(new URL('./.local/tools/recovery/age/age'+(process.platform==='win32'?'.exe':''),import.meta.url));const child=spawn(path,['--version'],{stdio:['pipe','pipe','pipe']});let output='';child.stdout.on('data',chunk=>output+=chunk);child.stdin.end();const status=await new Promise(resolve=>child.on('close',resolve));assert.equal(status,0);assert(['1.3.2','v1.3.2'].includes(output.trim()));console.log('REAL_PINNED_TOOL_RESULT_PRESERVED');`;
 const env:NodeJS.ProcessEnv={NODE_ENV:'test',CREST_ENV:'test',CREST_CAPTURE_PROCESS_TRACE:'1'};for(const key of ['PATH','SystemRoot','WINDIR'])if(process.env[key])env[key]=process.env[key]!;
 const result=spawnSync(process.execPath,['--import','./scripts/diagnose-recovery-processes.mjs','--input-type=module','-e',code],{env,encoding:'utf8',windowsHide:true,timeout:10000});
 expect(result.status).toBe(0);expect(result.stdout).toContain('REAL_PINNED_TOOL_RESULT_PRESERVED');
 const event=JSON.parse(result.stderr.trim());expect(event).toMatchObject({profile:'crest.synthetic-recovery-process.v1',tool:'age',phase:'version',state:'closed',exitCode:0,signal:null,errorCode:null,stderrBytes:0});expect(result.stderr).not.toContain(process.cwd());
});
