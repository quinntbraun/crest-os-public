// Diagnostic-only preload. Original source, assertions and error propagation
// remain intact. Node24's inspector runs on a worker; no TCP listener is opened.
// https://github.com/nodejs/node/blob/v24.22.0/doc/api/inspector.md
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {readFileSync,statfsSync} from 'node:fs';
import {recoveryTraceFiles,recoveryTraceFrames} from '../tests/support/recovery-capture-trace-record.mjs';

if(process.env.CREST_ENV!=='test'||process.env.CREST_CAPTURE_TRACE!=='1'||process.versions.node!=='24.22.0')throw Error('SYNTHETIC_CAPTURE_TRACE_REQUIRED');

if(isMainThread){
 const {url}=await import('node:inspector');if(url()!==undefined)throw Error('CAPTURE_TRACE_TCP_INSPECTOR_REFUSED');
 const worker=new Worker(new URL(import.meta.url),{workerData:{profile:'crest.synthetic-capture-trace.v1'},execArgv:[]});
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{void worker.terminate();reject(Error('CAPTURE_TRACE_START_FAILED'));},10000);
  worker.once('error',()=>{clearTimeout(timer);reject(Error('CAPTURE_TRACE_START_FAILED'));});
  worker.once('exit',code=>{if(code!==0){clearTimeout(timer);reject(Error('CAPTURE_TRACE_START_FAILED'));}});
  worker.once('message',message=>{clearTimeout(timer);if(message?.ready===true)resolve();else reject(Error('CAPTURE_TRACE_START_FAILED'));});
 });
 worker.on('error',()=>{console.error(JSON.stringify({profile:'crest.synthetic-capture-trace.v1',state:'observer_failed'}));process.exitCode=1;});
 process.once('beforeExit',()=>{worker.ref();worker.postMessage({stop:true});});
 worker.unref();
}else{
 if(workerData?.profile!=='crest.synthetic-capture-trace.v1')throw Error('CAPTURE_TRACE_WORKER_REQUIRED');
 const {Session}=await import('node:inspector');
 const session=new Session();session.connectToMainThread();
 parentPort.on('message',message=>{if(message?.stop===true){session.disconnect();parentPort.close();}});
 const post=(method,params={})=>new Promise((resolve,reject)=>session.post(method,params,(error,value)=>error?reject(Error('CAPTURE_TRACE_PROTOCOL_REQUIRED')):resolve(value)));
 const urls=new Map(recoveryTraceFiles.map(file=>[new URL('../src/tooling/'+file,import.meta.url).href,file])),scripts=new Map();
 let active=false,armed,emitted=0,last='';
 session.on('Debugger.scriptParsed',({params})=>{const file=urls.get(params.url);if(file){scripts.set(params.scriptId,file);if(file==='recovery-run.ts')console.error(JSON.stringify({profile:'crest.synthetic-capture-trace.v1',state:'source_observed',file:'src/tooling/recovery-run.ts'}));}});
 session.on('Debugger.breakpointResolved',({params})=>{const file=scripts.get(params.location?.scriptId);if(file==='recovery-run.ts')console.error(JSON.stringify({profile:'crest.synthetic-capture-trace.v1',state:'boundary_resolved',file:'src/tooling/recovery-run.ts',line:params.location.lineNumber+1}));});
 session.on('Debugger.paused',({params})=>{
  void(async()=>{
   try{
    if(!active&&params.hitBreakpoints?.includes(armed)){
     active=true;await post('Debugger.removeBreakpoint',{breakpointId:armed});await post('Debugger.setPauseOnExceptions',{state:'all'});
     console.error(JSON.stringify({profile:'crest.synthetic-capture-trace.v1',state:'capture_started'}));
    }else if(active&&emitted<128&&(params.reason==='exception'||params.reason==='promiseRejection')){
     const frames=recoveryTraceFrames(params.callFrames,scripts),key=JSON.stringify(frames);
     if(frames.length&&key!==last){
      last=key;emitted++;let diskAvailableBytes=null;
      try{const fs=statfsSync(process.cwd()),available=fs.bavail*fs.bsize;if(Number.isSafeInteger(available)&&available>=0)diskAvailableBytes=available;}catch{/* observation only */}
      console.error(JSON.stringify({profile:'crest.synthetic-capture-trace.v1',state:'exception_location',sequence:emitted,frames,rssBytes:process.memoryUsage().rss,diskAvailableBytes}));
     }
    }
   }catch{console.error(JSON.stringify({profile:'crest.synthetic-capture-trace.v1',state:'observer_failed'}));}
   finally{await post('Debugger.resume').catch(()=>{});}
  })();
 });
 await post('Debugger.enable');
 const source=readFileSync(new URL('../src/tooling/recovery-run.ts',import.meta.url),'utf8');
 const starts=[...source.matchAll(/signal\.throwIfAborted\(\);\s*const\s+manifest\s*=\s*readRecoveryReleaseManifest\(/g)];
 if(starts.length!==1)throw Error('CAPTURE_TRACE_BOUNDARY_REQUIRED');
 const lineNumber=source.slice(0,starts[0].index).split('\n').length-1;
 const breakpoint=await post('Debugger.setBreakpointByUrl',{url:new URL('../src/tooling/recovery-run.ts',import.meta.url).href,lineNumber});armed=breakpoint.breakpointId;
 parentPort.postMessage({ready:true});
}
