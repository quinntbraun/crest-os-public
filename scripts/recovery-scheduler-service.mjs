// Held Linux worker executable. It stages candidates only; see README.md.
import {runRecoveryScheduledCapture} from '../src/tooling/recovery-scheduled-capture.ts';
import {createRecoverySchedulerService} from '../src/tooling/recovery-scheduler-service.ts';
const controller=new AbortController(),stop=()=>controller.abort();
process.once('SIGINT',stop);process.once('SIGTERM',stop);
const output=value=>new Promise((resolve,reject)=>{process.stdout.write(JSON.stringify(value)+'\n',error=>error?reject(error):resolve());});
try{
 if(process.platform!=='linux'||process.versions.node!=='24.22.0'||process.argv.length!==3)throw Error('REVIEW_REQUIRED');
 const run=createRecoverySchedulerService({dispatch:runRecoveryScheduledCapture,observe:output});
 await output(await run(process.argv[2],controller.signal));
}catch{process.stderr.write('RECOVERY_SCHEDULER_SERVICE_REVIEW_REQUIRED\n');process.exitCode=1;}
finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
