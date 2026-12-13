import {it,expect} from 'vitest';
import {recoveryTraceFrames} from '../support/recovery-capture-trace-record.mjs';
import {spawnSync} from 'node:child_process';

it('returns only approved relative locations, never exception contents or private paths',()=>{
 const frames=[{location:{scriptId:'1',lineNumber:12,columnNumber:3},url:'file:///private/password',functionName:'private customer',data:{description:'secret',value:'credential'}}];
 const result=recoveryTraceFrames(frames,new Map([['1','recovery-run.ts']]));
 expect(result).toEqual([{file:'src/tooling/recovery-run.ts',line:13,column:4}]);expect(JSON.stringify(result)).not.toMatch(/private|secret|credential/);expect(Object.isFrozen(result[0])).toBe(true);
});
it('rejects unapproved files, malformed coordinates and unknown script IDs',()=>{
 const scripts=new Map([['1','private-credentials.json'],['2','recovery-run.ts']]);
 expect(recoveryTraceFrames([{location:{scriptId:'1',lineNumber:0,columnNumber:0}},{location:{scriptId:'2',lineNumber:-1,columnNumber:0}},{location:{scriptId:'2',lineNumber:0,columnNumber:Infinity}},{location:{scriptId:'3',lineNumber:0,columnNumber:0}}],scripts)).toEqual([]);
 expect(recoveryTraceFrames(null,scripts)).toEqual([]);expect(recoveryTraceFrames([],null)).toEqual([]);
});
it('bounds and deduplicates output',()=>{
 const scripts=new Map([['1','recovery-run.ts']]),frames=Array.from({length:1000},(_,lineNumber)=>({location:{scriptId:'1',lineNumber,columnNumber:0}}));
 expect(recoveryTraceFrames(frames,scripts)).toHaveLength(8);expect(recoveryTraceFrames([frames[0],frames[0]],scripts)).toHaveLength(1);
});
it('observes an original failure without disclosing its message, opening TCP or changing the error',{timeout:15000},()=>{
 const code=`import assert from 'node:assert/strict';import {url} from 'node:inspector';const {createRecoveryRun}=await import('./src/tooling/recovery-run.ts');await new Promise(resolve=>setTimeout(resolve,500));assert.equal(url(),undefined);const input={get distribution(){throw Error('PRIVATE_TRACE_SENTINEL');}};await assert.rejects(createRecoveryRun(()=>{throw Error('UNEXPECTED_TOOL');})(input,{},new AbortController().signal),{message:'RECOVERY_RUN_REVIEW_REQUIRED'});assert.equal(url(),undefined);console.log('ORIGINAL_FAILURE_VERIFIED');`;
 const environment:NodeJS.ProcessEnv={NODE_ENV:'test',CREST_ENV:'test',CREST_CAPTURE_TRACE:'1'};for(const key of ['PATH','SystemRoot','WINDIR'])if(process.env[key])environment[key]=process.env[key]!;
 const child=spawnSync(process.execPath,['--conditions=react-server','--import','./scripts/diagnose-recovery-capture.mjs','--input-type=module','-e',code],{cwd:process.cwd(),env:environment,encoding:'utf8',windowsHide:true,timeout:10000});
 expect(child.status).toBe(0);expect(child.stdout).toContain('ORIGINAL_FAILURE_VERIFIED');expect(child.stderr).toContain('"state":"capture_started"');expect(child.stderr).toContain('"state":"exception_location"');expect(child.stderr).not.toContain('PRIVATE_TRACE_SENTINEL');expect(child.stderr).not.toContain(process.cwd());
});

it('observes rejected I/O without exposing private rejection values',{timeout:15000},()=>{
 const code=`import assert from 'node:assert/strict';import pg from 'pg';import {createRecoveryRun} from './src/tooling/recovery-run.ts';import {withRecoveryBackupLease} from './src/tooling/recovery-backup-lease.ts';await assert.rejects(createRecoveryRun(()=>{})({get distribution(){throw Error('PRIVATE_SYNC_TRACE_SENTINEL');}}, {},new AbortController().signal));const client=new pg.Client();client.query=()=>Promise.reject(Error('PRIVATE_ASYNC_TRACE_SENTINEL'));await assert.rejects(withRecoveryBackupLease(client,'11111111-1111-4111-8111-111111111111',new AbortController().signal,()=>{}));console.log('ORIGINAL_ASYNC_REFUSAL_VERIFIED');`;
 const environment:NodeJS.ProcessEnv={NODE_ENV:'test',CREST_ENV:'test',CREST_CAPTURE_TRACE:'1'};for(const key of ['PATH','SystemRoot','WINDIR'])if(process.env[key])environment[key]=process.env[key]!;
 const child=spawnSync(process.execPath,['--conditions=react-server','--import','./scripts/diagnose-recovery-capture.mjs','--input-type=module','-e',code],{cwd:process.cwd(),env:environment,encoding:'utf8',windowsHide:true,timeout:10000});
 expect(child.status).toBe(0);expect(child.stdout).toContain('ORIGINAL_ASYNC_REFUSAL_VERIFIED');expect(child.stderr).toContain('"file":"src/tooling/recovery-backup-lease.ts"');expect(child.stderr).not.toContain('TRACE_SENTINEL');expect(child.stderr).not.toContain(process.cwd());
});
it('reports restricted-reader preflight locations without private fields',()=>{
 const frames=[{location:{scriptId:'reader',lineNumber:10,columnNumber:4},data:{description:'private credential'}}];
 expect(recoveryTraceFrames(frames,new Map([['reader','recovery-backup-reader.ts']]))).toEqual([{file:'src/tooling/recovery-backup-reader.ts',line:11,column:5}]);
});