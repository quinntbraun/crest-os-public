// Test-only preload using Node24's documented builtin ESM synchronization.
import childProcess from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
import {recoveryProcessDescriptor,observeRecoveryProcess} from '../tests/support/recovery-process-observation.mjs';
if(process.env.CREST_ENV!=='test'||process.env.CREST_CAPTURE_PROCESS_TRACE!=='1'||process.versions.node!=='24.22.0')throw Error('SYNTHETIC_RECOVERY_PROCESS_TRACE_REQUIRED');
const original=childProcess.spawn;let emitted=0;
childProcess.spawn=function(...args){
 const child=original.apply(this,args),descriptor=recoveryProcessDescriptor(args[0],args[1]);
 if(descriptor)observeRecoveryProcess(child,descriptor,event=>{if(emitted++<128)console.error(JSON.stringify(event));});
 return child;
};
syncBuiltinESMExports();
