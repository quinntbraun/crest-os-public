import {runHostedInstall176BaselineCommand} from '../src/tooling/hosted-install176-baseline-command.ts';
const controller=new AbortController(),stop=()=>controller.abort();
process.once('SIGINT',stop);process.once('SIGTERM',stop);
try{process.stdout.write(JSON.stringify(await runHostedInstall176BaselineCommand(process.argv.slice(2),controller.signal))+'\n');}
catch{process.stderr.write('HOSTED_INSTALL176_BASELINE_REVIEW_REQUIRED\n');process.exitCode=1;}
finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
